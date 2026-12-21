import { useQuery } from '@tanstack/react-query'
import { fetchAreas } from '../lib/storage'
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
