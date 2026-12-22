import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  fetchMonthlyReviews,
  fetchWeeklyReviews,
  upsertMonthlyReviewRecord,
  upsertWeeklyReviewRecord,
} from '../lib/storage'
import type { MonthlyReviewInput, WeeklyReviewInput } from '../lib/types'
import { useAuth } from './useAuth'

export function useWeeklyReviews() {
  const { user, isPreview, isAuthenticated } = useAuth()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')

  return useQuery({
    queryKey: ['weekly_reviews', scope],
    queryFn: () => fetchWeeklyReviews(isPreview),
    enabled: isAuthenticated,
  })
}

export function useSaveWeeklyReview() {
  const { user, isPreview } = useAuth()
  const queryClient = useQueryClient()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')

  return useMutation({
    mutationFn: (input: WeeklyReviewInput) =>
      upsertWeeklyReviewRecord(input, user?.id ?? null, isPreview),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['weekly_reviews', scope] })
    },
  })
}

export function useMonthlyReviews() {
  const { user, isPreview, isAuthenticated } = useAuth()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')

  return useQuery({
    queryKey: ['monthly_reviews', scope],
    queryFn: () => fetchMonthlyReviews(isPreview),
    enabled: isAuthenticated,
  })
}

export function useSaveMonthlyReview() {
  const { user, isPreview } = useAuth()
  const queryClient = useQueryClient()
  const scope = isPreview ? 'preview' : (user?.id ?? 'anon')

  return useMutation({
    mutationFn: (input: MonthlyReviewInput) =>
      upsertMonthlyReviewRecord(input, user?.id ?? null, isPreview),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['monthly_reviews', scope] })
    },
  })
}
