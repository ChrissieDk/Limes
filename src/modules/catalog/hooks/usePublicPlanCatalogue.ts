import { useCallback, useEffect, useState } from 'react'
import { loadPublicPlanCatalogue, type PublicPlanCatalogue } from '../services/publicPlans'

export type PublicPlanCatalogueState =
  | { status: 'loading'; catalogue: null; retry: () => void }
  | { status: 'error'; catalogue: null; retry: () => void }
  | { status: 'ready'; catalogue: PublicPlanCatalogue; retry: () => void }

/** Loads the public plan catalogue for a component, with a retry after a failed load. */
export function usePublicPlanCatalogue(): PublicPlanCatalogueState {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ attempt: number; catalogue: PublicPlanCatalogue | null } | null>(null)
  const [failedAttempt, setFailedAttempt] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    loadPublicPlanCatalogue()
      .then((catalogue) => {
        if (!cancelled) setResult({ attempt, catalogue })
      })
      .catch(() => {
        if (!cancelled) setFailedAttempt(attempt)
      })
    return () => {
      cancelled = true
    }
  }, [attempt])

  const retry = useCallback(() => setAttempt((current) => current + 1), [])

  if (result?.attempt === attempt && result.catalogue) {
    return { status: 'ready', catalogue: result.catalogue, retry }
  }
  if (failedAttempt === attempt) {
    return { status: 'error', catalogue: null, retry }
  }
  return { status: 'loading', catalogue: null, retry }
}
