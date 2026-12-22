import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createTaskRecord,
  deleteTaskRecord,
  fetchTasks,
  updateTaskRecord,
} from '../lib/storage'
import type { Task, TaskInput, TaskPatch } from '../lib/types'
import { useAuth } from './useAuth'

export function useTasks() {
  const { user, isPreview, isAuthenticated } = useAuth()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')

  return useQuery({
    queryKey: ['tasks', scope],
    queryFn: () => fetchTasks(isPreview),
    enabled: isAuthenticated,
  })
}

export function useCreateTask() {
  const { user, isPreview } = useAuth()
  const queryClient = useQueryClient()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')

  return useMutation({
    mutationFn: (input: TaskInput) => createTaskRecord(input, isPreview),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tasks', scope] })
    },
  })
}

export function useUpdateTask() {
  const { user, isPreview } = useAuth()
  const queryClient = useQueryClient()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')
  const queryKey = ['tasks', scope] as const

  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: TaskPatch }) =>
      updateTaskRecord(id, patch, isPreview),
    onMutate: async ({ id, patch }) => {
      await queryClient.cancelQueries({ queryKey })
      const previous = queryClient.getQueryData<Task[]>(queryKey)
      if (previous) {
        const now = new Date().toISOString()
        queryClient.setQueryData<Task[]>(
          queryKey,
          previous.map((task) => {
            if (task.id !== id) return task
            const nextStatus = patch.status ?? task.status
            let completedAt = task.completed_at
            if (nextStatus === 'done' && task.status !== 'done') {
              completedAt = now
            } else if (nextStatus !== 'done') {
              completedAt = null
            }
            return {
              ...task,
              ...patch,
              status: nextStatus,
              completed_at: completedAt,
              updated_at: now,
            }
          }),
        )
      }
      return { previous }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous)
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey })
    },
  })
}

export function useDeleteTask() {
  const { user, isPreview } = useAuth()
  const queryClient = useQueryClient()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')

  return useMutation({
    mutationFn: (id: string) => deleteTaskRecord(id, isPreview),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tasks', scope] })
    },
  })
}
