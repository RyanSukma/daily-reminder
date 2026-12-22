import { addDays, formatDate } from './dates'
import { isDueOn, isOverdue } from './metrics'
import { PRIORITY_LABEL, type DateString, type Task } from './types'

export interface ReminderDigestBuckets {
  overdue: Task[]
  dueToday: Task[]
  dueTomorrow: Task[]
  totalCount: number
}

export function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export function groupTasksForDigest(tasks: Task[], today: DateString): ReminderDigestBuckets {
  const tomorrow = addDays(today, 1)
  const overdue: Task[] = []
  const dueToday: Task[] = []
  const dueTomorrow: Task[] = []

  for (const task of tasks) {
    if (task.status === 'done') continue
    if (isOverdue(task, today)) overdue.push(task)
    else if (isDueOn(task, today)) dueToday.push(task)
    else if (isDueOn(task, tomorrow)) dueTomorrow.push(task)
  }

  return {
    overdue,
    dueToday,
    dueTomorrow,
    totalCount: overdue.length + dueToday.length + dueTomorrow.length,
  }
}

export interface RenderedReminderEmail {
  subject: string
  html: string
  text: string
}

export function buildReminderEmail(
  buckets: ReminderDigestBuckets,
  today: DateString,
  appUrl: string,
  isTest = false,
): RenderedReminderEmail {
  const dateLabel = formatDate(today)
  const cleanUrl = appUrl.replace(/\/+$/, '') || 'http://localhost:5173'
  const prefix = isTest ? '[Uji Coba] ' : ''

  const subject =
    buckets.overdue.length > 0
      ? `${prefix}Progres ${dateLabel}: ${buckets.overdue.length} task terlambat, ${buckets.dueToday.length} tenggat hari ini`
      : buckets.totalCount > 0
        ? `${prefix}Progres ${dateLabel}: ${buckets.dueToday.length} hari ini, ${buckets.dueTomorrow.length} besok`
        : `${prefix}Progres ${dateLabel}: tidak ada tenggat mendesak`

  const renderSectionHtml = (heading: string, items: Task[]) => {
    if (items.length === 0) return ''
    const rows = items
      .map(
        (item) =>
          `<li style="margin:0 0 8px 0;padding:8px 12px;border:1px solid #d6c7c7;border-radius:8px;background:#ffffff;">` +
          `<strong>${escapeHtml(item.title)}</strong> ` +
          `<span style="font-family:monospace;font-size:12px;color:#4b5563;">` +
          `[${PRIORITY_LABEL[item.priority]}${item.due_date ? ` · ${formatDate(item.due_date)}` : ''}]` +
          `</span>` +
          `</li>`,
      )
      .join('')

    return (
      `<h2 style="font-size:15px;margin:20px 0 10px 0;color:#111827;">${escapeHtml(heading)} (${items.length})</h2>` +
      `<ul style="list-style:none;padding:0;margin:0;">${rows}</ul>`
    )
  }

  const bodyContentHtml =
    buckets.totalCount === 0
      ? `<p style="font-size:14px;line-height:1.6;color:#4b5563;">Tidak ada task terbuka yang terlambat, jatuh tempo hari ini, atau besok.</p>`
      : renderSectionHtml('Melewati tenggat', buckets.overdue) +
        renderSectionHtml('Jatuh tempo hari ini', buckets.dueToday) +
        renderSectionHtml('Jatuh tempo besok', buckets.dueTomorrow)

  const html = `<!doctype html>
<html lang="id">
  <body style="margin:0;padding:24px;background:#faf6f6;font-family:Inter,system-ui,-apple-system,sans-serif;color:#111827;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #7a6565;border-radius:16px;overflow:hidden;">
      <div style="background:#3a1d1d;color:#ffffff;padding:20px 24px;">
        <div style="font-family:monospace;font-size:11px;color:#ff8a8a;font-weight:600;">PROGRES · PENGINGAT PAGI 07.00 WIB</div>
        <h1 style="margin:6px 0 0 0;font-size:20px;font-weight:600;">Ringkasan tenggat ${escapeHtml(dateLabel)}</h1>
      </div>
      <div style="padding:20px 24px;">
        ${bodyContentHtml}
        <div style="margin-top:24px;padding-top:16px;border-top:1px solid #e5e7eb;">
          <a href="${escapeHtml(cleanUrl)}" style="display:inline-block;padding:10px 18px;background:#ff8a8a;color:#1f0e0e;text-decoration:none;font-weight:600;font-size:14px;border-radius:8px;">Buka Progres</a>
        </div>
      </div>
    </div>
  </body>
</html>`

  const renderSectionText = (heading: string, items: Task[]) => {
    if (items.length === 0) return ''
    const lines = items.map(
      (item) =>
        `- ${item.title} (${PRIORITY_LABEL[item.priority]}${item.due_date ? `, tenggat ${formatDate(item.due_date)}` : ''})`,
    )
    return `${heading} (${items.length}):\n${lines.join('\n')}\n\n`
  }

  const text =
    `Progres - Ringkasan tenggat ${dateLabel}\n\n` +
    (buckets.totalCount === 0
      ? 'Tidak ada task terbuka yang terlambat, jatuh tempo hari ini, atau besok.\n\n'
      : renderSectionText('Melewati tenggat', buckets.overdue) +
        renderSectionText('Jatuh tempo hari ini', buckets.dueToday) +
        renderSectionText('Jatuh tempo besok', buckets.dueTomorrow)) +
    `Buka aplikasi: ${cleanUrl}\n`

  return { subject, html, text }
}
