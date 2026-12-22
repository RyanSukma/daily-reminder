// Supabase Edge Function (Deno runtime): pengiriman email pengingat harian pukul 07.00 WIB.
// Secrets yang dibutuhkan di Supabase:
// - RESEND_API_KEY      : API key dari https://resend.com
// - RESEND_FROM_EMAIL   : alamat pengirim terverifikasi, misalnya "Progres <pengingat@domainkamu.com>" (atau "Progres <onboarding@resend.dev>" untuk akun uji Resend)
// - APP_URL             : URL aplikasi Vercel, misalnya "https://progres-kamu.vercel.app"
// - CRON_SECRET         : string acak rahasia yang cocok dengan header `x-cron-secret` dari pg_cron
// (SUPABASE_URL, SUPABASE_ANON_KEY, dan SUPABASE_SERVICE_ROLE_KEY otomatis disediakan Supabase)

import { createClient } from 'jsr:@supabase/supabase-js@2'

interface TaskRow {
  id: string
  title: string
  status: 'todo' | 'in_progress' | 'done'
  priority: 'low' | 'medium' | 'high'
  due_date: string | null
}

interface DailyTaskRow {
  id: string
  title: string
  days_of_week: number[]
}

interface DailyTaskLogRow {
  daily_task_id: string
  completed_on: string
}

interface UserSettingRow {
  user_id: string
  email_reminder: boolean
  timezone: string
  last_reminder_sent_on: string | null
}

const PRIORITY_LABEL: Record<TaskRow['priority'], string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-cron-secret',
}

function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function todayInZone(timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date())
  } catch {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date())
  }
}

function addDaysIso(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

function isoDayOfWeek(date: string): number {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay()
  return day === 0 ? 7 : day
}

function formatDateId(date: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`))
}

function composeDigest(
  tasks: TaskRow[],
  dailyTasksToday: DailyTaskRow[],
  today: string,
  appUrl: string,
  isTest: boolean,
): { totalCount: number; subject: string; html: string; text: string } {
  const tomorrow = addDaysIso(today, 1)
  const overdue: TaskRow[] = []
  const dueToday: TaskRow[] = []
  const dueTomorrow: TaskRow[] = []

  for (const task of tasks) {
    if (task.status === 'done' || !task.due_date) continue
    if (task.due_date < today) overdue.push(task)
    else if (task.due_date === today) dueToday.push(task)
    else if (task.due_date === tomorrow) dueTomorrow.push(task)
  }

  const totalCount =
    overdue.length + dueToday.length + dueTomorrow.length + dailyTasksToday.length
  const dateLabel = formatDateId(today)
  const cleanUrl = appUrl.replace(/\/+$/, '')
  const prefix = isTest ? '[Uji Coba] ' : ''

  const subject =
    overdue.length > 0
      ? `${prefix}Progres ${dateLabel}: ${overdue.length} task terlambat, ${dueToday.length} tenggat hari ini`
      : dueToday.length > 0 || dueTomorrow.length > 0
        ? `${prefix}Progres ${dateLabel}: ${dueToday.length} hari ini, ${dueTomorrow.length} besok`
        : dailyTasksToday.length > 0
          ? `${prefix}Progres ${dateLabel}: ${dailyTasksToday.length} task harian tetap hari ini`
          : `${prefix}Progres ${dateLabel}: tidak ada tenggat mendesak`

  const sectionHtml = (heading: string, items: TaskRow[]) => {
    if (items.length === 0) return ''
    const rows = items
      .map(
        (item) =>
          `<li style="margin:0 0 8px 0;padding:8px 12px;border:1px solid #d6c7c7;border-radius:8px;background:#ffffff;">` +
          `<strong>${escapeHtml(item.title)}</strong> ` +
          `<span style="font-family:monospace;font-size:12px;color:#4b5563;">` +
          `[${PRIORITY_LABEL[item.priority]}${item.due_date ? ` · ${formatDateId(item.due_date)}` : ''}]` +
          `</span></li>`,
      )
      .join('')
    return (
      `<h2 style="font-size:15px;margin:20px 0 10px 0;color:#111827;">${escapeHtml(heading)} (${items.length})</h2>` +
      `<ul style="list-style:none;padding:0;margin:0;">${rows}</ul>`
    )
  }

  const dailySectionHtml = (items: DailyTaskRow[]) => {
    if (items.length === 0) return ''
    const rows = items
      .map(
        (item) =>
          `<li style="margin:0 0 8px 0;padding:8px 12px;border:1px solid #d6c7c7;border-radius:8px;background:#ffffff;">` +
          `<strong>${escapeHtml(item.title)}</strong> ` +
          `<span style="font-family:monospace;font-size:12px;color:#4b5563;">[Rutinitas hari ini]</span></li>`,
      )
      .join('')
    return (
      `<h2 style="font-size:15px;margin:20px 0 10px 0;color:#111827;">Task harian tetap hari ini (${items.length})</h2>` +
      `<ul style="list-style:none;padding:0;margin:0;">${rows}</ul>`
    )
  }

  const bodyHtml =
    totalCount === 0
      ? `<p style="font-size:14px;line-height:1.6;color:#4b5563;">Tidak ada task terbuka yang terlambat, jatuh tempo hari ini/besok, atau rutinitas harian yang belum dicentang.</p>`
      : sectionHtml('Melewati tenggat', overdue) +
        sectionHtml('Jatuh tempo hari ini', dueToday) +
        dailySectionHtml(dailyTasksToday) +
        sectionHtml('Jatuh tempo besok', dueTomorrow)

  const html = `<!doctype html>
<html lang="id">
  <body style="margin:0;padding:24px;background:#faf6f6;font-family:Inter,system-ui,-apple-system,sans-serif;color:#111827;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #7a6565;border-radius:16px;overflow:hidden;">
      <div style="background:#3a1d1d;color:#ffffff;padding:20px 24px;">
        <div style="font-family:monospace;font-size:11px;color:#ff8a8a;font-weight:600;">PROGRES · PENGINGAT PAGI 07.00 WIB</div>
        <h1 style="margin:6px 0 0 0;font-size:20px;font-weight:600;">Ringkasan tenggat ${escapeHtml(dateLabel)}</h1>
      </div>
      <div style="padding:20px 24px;">
        ${bodyHtml}
        <div style="margin-top:24px;padding-top:16px;border-top:1px solid #e5e7eb;">
          <a href="${escapeHtml(cleanUrl)}" style="display:inline-block;padding:10px 18px;background:#ff8a8a;color:#1f0e0e;text-decoration:none;font-weight:600;font-size:14px;border-radius:8px;">Buka Progres</a>
        </div>
      </div>
    </div>
  </body>
</html>`

  const sectionText = (heading: string, items: TaskRow[]) => {
    if (items.length === 0) return ''
    return (
      `${heading} (${items.length}):\n` +
      items
        .map(
          (item) =>
            `- ${item.title} (${PRIORITY_LABEL[item.priority]}${item.due_date ? `, tenggat ${formatDateId(item.due_date)}` : ''})`,
        )
        .join('\n') +
      '\n\n'
    )
  }

  const dailySectionText = (items: DailyTaskRow[]) => {
    if (items.length === 0) return ''
    return (
      `Task harian tetap hari ini (${items.length}):\n` +
      items.map((item) => `- [ ] ${item.title}`).join('\n') +
      '\n\n'
    )
  }

  const text =
    `Progres - Ringkasan tenggat ${dateLabel}\n\n` +
    (totalCount === 0
      ? 'Tidak ada task terbuka yang terlambat, jatuh tempo hari ini/besok, atau rutinitas harian yang belum dicentang.\n\n'
      : sectionText('Melewati tenggat', overdue) +
        sectionText('Jatuh tempo hari ini', dueToday) +
        dailySectionText(dailyTasksToday) +
        sectionText('Jatuh tempo besok', dueTomorrow)) +
    `Buka aplikasi: ${cleanUrl}\n`

  return { totalCount, subject, html, text }
}

async function fetchUncompletedDailyTasksForToday(
  admin: ReturnType<typeof createClient>,
  userId: string,
  today: string,
): Promise<DailyTaskRow[]> {
  // Gracefully return [] if migration 0004_daily_tasks.sql has not been applied yet.
  const { data: dailyData, error: dailyErr } = await admin
    .from('daily_tasks')
    .select('id, title, days_of_week')
    .eq('user_id', userId)

  if (dailyErr || !dailyData || dailyData.length === 0) return []

  const { data: logsData } = await admin
    .from('daily_task_logs')
    .select('daily_task_id, completed_on')
    .eq('user_id', userId)
    .eq('completed_on', today)

  const doneIds = new Set(
    ((logsData ?? []) as DailyTaskLogRow[]).map((l) => l.daily_task_id),
  )
  const dow = isoDayOfWeek(today)

  return (dailyData as DailyTaskRow[]).filter(
    (dt) => Array.isArray(dt.days_of_week) && dt.days_of_week.includes(dow) && !doneIds.has(dt.id),
  )
}

async function sendViaResend(
  apiKey: string,
  from: string,
  to: string,
  subject: string,
  html: string,
  text: string,
): Promise<void> {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from, to: [to], subject, html, text }),
  })

  if (!response.ok) {
    const errBody = await response.text()
    throw new Error(`Resend API gagal (${response.status}): ${errBody}`)
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const resendApiKey = Deno.env.get('RESEND_API_KEY')
  const fromEmail = Deno.env.get('RESEND_FROM_EMAIL') ?? 'Progres <onboarding@resend.dev>'
  const appUrl = Deno.env.get('APP_URL') ?? 'http://localhost:5173'
  const cronSecret = Deno.env.get('CRON_SECRET')

  if (!supabaseUrl || !serviceRoleKey) {
    return Response.json(
      { error: 'Variabel SUPABASE_URL atau SUPABASE_SERVICE_ROLE_KEY tidak tersedia.' },
      { status: 500, headers: CORS_HEADERS },
    )
  }

  if (!resendApiKey) {
    return Response.json(
      {
        error:
          'Secret RESEND_API_KEY belum diatur di Supabase Edge Functions. Tambahkan lewat Dashboard -> Edge Functions -> Secrets.',
      },
      { status: 500, headers: CORS_HEADERS },
    )
  }

  const admin = createClient(supabaseUrl, serviceRoleKey)
  const providedCronSecret = req.headers.get('x-cron-secret')
  const isCronCall = Boolean(cronSecret && providedCronSecret && providedCronSecret === cronSecret)

  // Mode 1: Uji coba mandiri oleh pengguna yang sedang login dari halaman Pengaturan.
  if (!isCronCall) {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader || !anonKey) {
      return Response.json(
        { error: 'Tidak memiliki izin akses.' },
        { status: 401, headers: CORS_HEADERS },
      )
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: authData, error: authErr } = await userClient.auth.getUser()
    if (authErr || !authData.user?.email) {
      return Response.json(
        { error: 'Sesi pengguna tidak valid atau email tidak tersedia.' },
        { status: 401, headers: CORS_HEADERS },
      )
    }

    const targetUser = authData.user
    const { data: settingRow } = await admin
      .from('user_settings')
      .select('timezone')
      .eq('user_id', targetUser.id)
      .maybeSingle()

    const tz = (settingRow as { timezone?: string } | null)?.timezone ?? 'Asia/Jakarta'
    const today = todayInZone(tz)

    const { data: tasksData, error: tasksErr } = await admin
      .from('tasks')
      .select('id, title, status, priority, due_date')
      .eq('user_id', targetUser.id)
      .neq('status', 'done')

    if (tasksErr) {
      return Response.json(
        { error: tasksErr.message },
        { status: 500, headers: CORS_HEADERS },
      )
    }

    const dailyToday = await fetchUncompletedDailyTasksForToday(admin, targetUser.id, today)
    const digest = composeDigest((tasksData ?? []) as TaskRow[], dailyToday, today, appUrl, true)
    try {
      await sendViaResend(
        resendApiKey,
        fromEmail,
        targetUser.email!,
        digest.subject,
        digest.html,
        digest.text,
      )
      return Response.json(
        { sent: 1, recipient: targetUser.email, totalTasksInDigest: digest.totalCount },
        { headers: CORS_HEADERS },
      )
    } catch (err) {
      return Response.json(
        { error: err instanceof Error ? err.message : 'Gagal mengirim email uji.' },
        { status: 502, headers: CORS_HEADERS },
      )
    }
  }

  // Mode 2: Pengiriman terjadwal harian oleh pg_cron pukul 07.00 WIB.
  const { data: settingsRows, error: settingsErr } = await admin
    .from('user_settings')
    .select('user_id, email_reminder, timezone, last_reminder_sent_on')
    .eq('email_reminder', true)

  if (settingsErr) {
    return Response.json(
      { error: settingsErr.message },
      { status: 500, headers: CORS_HEADERS },
    )
  }

  let sentCount = 0
  let skippedNoTasks = 0
  let skippedAlreadySent = 0
  const failures: { userId: string; reason: string }[] = []

  for (const row of (settingsRows ?? []) as UserSettingRow[]) {
    const today = todayInZone(row.timezone || 'Asia/Jakarta')
    if (row.last_reminder_sent_on && row.last_reminder_sent_on >= today) {
      skippedAlreadySent++
      continue
    }

    const { data: userLookup, error: userErr } = await admin.auth.admin.getUserById(row.user_id)
    const email = userLookup?.user?.email
    if (userErr || !email) {
      failures.push({ userId: row.user_id, reason: userErr?.message ?? 'Email kosong' })
      continue
    }

    const { data: tasksData, error: tasksErr } = await admin
      .from('tasks')
      .select('id, title, status, priority, due_date')
      .eq('user_id', row.user_id)
      .neq('status', 'done')

    if (tasksErr) {
      failures.push({ userId: row.user_id, reason: tasksErr.message })
      continue
    }

    const dailyToday = await fetchUncompletedDailyTasksForToday(admin, row.user_id, today)
    const digest = composeDigest((tasksData ?? []) as TaskRow[], dailyToday, today, appUrl, false)
    if (digest.totalCount === 0) {
      skippedNoTasks++
      continue
    }

    try {
      await sendViaResend(resendApiKey, fromEmail, email, digest.subject, digest.html, digest.text)
      await admin
        .from('user_settings')
        .update({ last_reminder_sent_on: today })
        .eq('user_id', row.user_id)
      sentCount++
    } catch (err) {
      failures.push({
        userId: row.user_id,
        reason: err instanceof Error ? err.message : 'Resend error',
      })
    }
  }

  return Response.json(
    { sentCount, skippedNoTasks, skippedAlreadySent, failures },
    { headers: CORS_HEADERS },
  )
})
