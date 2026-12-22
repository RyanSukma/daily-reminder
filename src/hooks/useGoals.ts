import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createGoalRecord,
  deleteGoalRecord,
  fetchGoals,
  updateGoalRecord,
} from '../lib/storage'
import type { GoalInput, GoalPatch } from '../lib/types'
import { useAuth } from './useAuth'

export function useGoals() {
  const { user, isPreview, isAuthenticated } = useAuth()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')

  return useQuery({
    queryKey: ['goals', scope],
    queryFn: () => fetchGoals(isPreview),
    enabled: isAuthenticated,
  })
}

export function useCreateGoal() {
  const { user, isPreview } = useAuth()
  const queryClient = useQueryClient()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')

  return useMutation({
    mutationFn: (input: GoalInput) => createGoalRecord(input, isPreview),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['goals', scope] })
    },
  })
}

export function useUpdateGoal() {
  const { user, isPreview } = useAuth()
  const queryClient = useQueryClient()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')

  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: GoalPatch }) =>
      updateGoalRecord(id, patch, isPreview),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['goals', scope] })
    },
  })
}

export function useDeleteGoal() {
  const { user, isPreview } = useAuth()
  const queryClient = useQueryClient()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')

  return useMutation({
    mutationFn: (id: string) => deleteGoalRecord(id, isPreview),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['goals', scope] })
      void queryClient.invalidateQueries({ queryKey: ['tasks', scope] })
    },
  })
}
