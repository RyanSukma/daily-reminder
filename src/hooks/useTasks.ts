import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createTaskRecord,
  deleteTaskRecord,
  fetchTasks,
  updateTaskRecord,
} from '../lib/storage'
import type { TaskInput } from '../lib/types'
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

  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<TaskInput> }) =>
      updateTaskRecord(id, patch, isPreview),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tasks', scope] })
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
