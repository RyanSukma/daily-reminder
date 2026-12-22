import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  fetchUserSettings,
  invokeTestReminderEmail,
  upsertUserSettingsRecord,
} from '../lib/storage'
import type { UserSettings, UserSettingsPatch } from '../lib/types'
import { useAuth } from './useAuth'

export function useUserSettings() {
  const { user, isPreview, isAuthenticated } = useAuth()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')

  return useQuery({
    queryKey: ['user_settings', scope],
    queryFn: () => fetchUserSettings(user?.id ?? null, isPreview),
    enabled: isAuthenticated,
  })
}

export function useUpdateUserSettings() {
  const { user, isPreview } = useAuth()
  const queryClient = useQueryClient()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')
  const queryKey = ['user_settings', scope] as const

  return useMutation({
    mutationFn: (patch: UserSettingsPatch) =>
      upsertUserSettingsRecord(patch, user?.id ?? null, isPreview),
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey })
      const previous = queryClient.getQueryData<UserSettings>(queryKey)
      if (previous) {
        queryClient.setQueryData<UserSettings>(queryKey, {
          ...previous,
          ...patch,
        })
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

export function useSendTestReminder() {
  const { isPreview } = useAuth()
  return useMutation({
    mutationFn: () => invokeTestReminderEmail(isPreview),
  })
}
