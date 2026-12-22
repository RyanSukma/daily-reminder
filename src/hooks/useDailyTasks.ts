import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createDailyTaskRecord,
  deleteDailyTaskRecord,
  fetchDailyTaskLogs,
  fetchDailyTasks,
  PREVIEW_USER_ID,
  setDailyTaskCompletionRecord,
  updateDailyTaskRecord,
} from '../lib/storage'
import type {
  DailyTaskInput,
  DailyTaskLog,
  DailyTaskPatch,
  DateString,
} from '../lib/types'
import { useAuth } from './useAuth'

export function useDailyTasks() {
  const { user, isPreview, isAuthenticated } = useAuth()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')

  return useQuery({
    queryKey: ['daily_tasks', scope],
    queryFn: () => fetchDailyTasks(isPreview),
    enabled: isAuthenticated,
  })
}

export function useDailyTaskLogs() {
  const { user, isPreview, isAuthenticated } = useAuth()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')

  return useQuery({
    queryKey: ['daily_task_logs', scope],
    queryFn: () => fetchDailyTaskLogs(isPreview),
    enabled: isAuthenticated,
  })
}

export function useCreateDailyTask() {
  const { user, isPreview } = useAuth()
  const queryClient = useQueryClient()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')

  return useMutation({
    mutationFn: (input: DailyTaskInput) => createDailyTaskRecord(input, isPreview),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['daily_tasks', scope] })
    },
  })
}

export function useUpdateDailyTask() {
  const { user, isPreview } = useAuth()
  const queryClient = useQueryClient()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')

  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: DailyTaskPatch }) =>
      updateDailyTaskRecord(id, patch, isPreview),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['daily_tasks', scope] })
    },
  })
}

export function useDeleteDailyTask() {
  const { user, isPreview } = useAuth()
  const queryClient = useQueryClient()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')

  return useMutation({
    mutationFn: (id: string) => deleteDailyTaskRecord(id, isPreview),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['daily_tasks', scope] })
      void queryClient.invalidateQueries({ queryKey: ['daily_task_logs', scope] })
    },
  })
}

export function useToggleDailyTaskCompletion() {
  const { user, isPreview } = useAuth()
  const queryClient = useQueryClient()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')
  const logsQueryKey = ['daily_task_logs', scope] as const

  return useMutation({
    mutationFn: ({
      dailyTaskId,
      completedOn,
      completed,
    }: {
      dailyTaskId: string
      completedOn: DateString
      completed: boolean
    }) => setDailyTaskCompletionRecord(dailyTaskId, completedOn, completed, user?.id ?? null, isPreview),
    onMutate: async ({ dailyTaskId, completedOn, completed }) => {
      await queryClient.cancelQueries({ queryKey: logsQueryKey })
      const previous = queryClient.getQueryData<DailyTaskLog[]>(logsQueryKey)
      if (previous) {
        const withoutTarget = previous.filter(
          (log) => !(log.daily_task_id === dailyTaskId && log.completed_on === completedOn),
        )
        if (completed) {
          const optimistic: DailyTaskLog = {
            id: `optimistic-${dailyTaskId}-${completedOn}`,
            user_id: isPreview ? PREVIEW_USER_ID : (user?.id ?? 'anon'),
            daily_task_id: dailyTaskId,
            completed_on: completedOn,
            created_at: new Date().toISOString(),
          }
          queryClient.setQueryData<DailyTaskLog[]>(logsQueryKey, [optimistic, ...withoutTarget])
        } else {
          queryClient.setQueryData<DailyTaskLog[]>(logsQueryKey, withoutTarget)
        }
      }
      return { previous }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(logsQueryKey, context.previous)
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: logsQueryKey })
    },
  })
}
