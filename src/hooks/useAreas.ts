import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createAreaRecord,
  deleteAreaRecord,
  fetchAreas,
  reorderAreasRecords,
  updateAreaRecord,
} from '../lib/storage'
import type { AreaInput, AreaPatch } from '../lib/types'
import { useAuth } from './useAuth'

export function useAreas() {
  const { user, isPreview, isAuthenticated } = useAuth()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')

  return useQuery({
    queryKey: ['areas', scope],
    queryFn: () => fetchAreas(isPreview),
    enabled: isAuthenticated,
  })
}

export function useCreateArea() {
  const { user, isPreview } = useAuth()
  const queryClient = useQueryClient()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')

  return useMutation({
    mutationFn: (input: AreaInput) => createAreaRecord(input, isPreview),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['areas', scope] })
    },
  })
}

export function useUpdateArea() {
  const { user, isPreview } = useAuth()
  const queryClient = useQueryClient()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')

  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: AreaPatch }) =>
      updateAreaRecord(id, patch, isPreview),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['areas', scope] })
    },
  })
}

export function useReorderAreas() {
  const { user, isPreview } = useAuth()
  const queryClient = useQueryClient()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')

  return useMutation({
    mutationFn: (orderedIds: string[]) => reorderAreasRecords(orderedIds, isPreview),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['areas', scope] })
    },
  })
}

export function useDeleteArea() {
  const { user, isPreview } = useAuth()
  const queryClient = useQueryClient()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')

  return useMutation({
    mutationFn: (id: string) => deleteAreaRecord(id, isPreview),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['areas', scope] })
      void queryClient.invalidateQueries({ queryKey: ['goals', scope] })
      void queryClient.invalidateQueries({ queryKey: ['tasks', scope] })
      void queryClient.invalidateQueries({ queryKey: ['daily_tasks', scope] })
    },
  })
}
