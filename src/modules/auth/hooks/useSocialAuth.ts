import { useState } from 'react'
import { useNavigate } from 'react-router'
import { signOut } from 'firebase/auth'
import { auth } from '../../../config/firebase'
import { firebaseAuthService, type SocialProvider } from '../services/firebaseAuthService'
import { userService } from '../services/userService'
import { getFirebaseAuthErrorMessage, getFirebaseAuthErrorCode } from '../utils/firebaseAuthErrorMessage'
import { postAuthDestination } from '../flow/postAuth'
import { getAxiosErrorMessage } from '../../../utils/errorMessage'

const SILENT_CODES = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request'])

/**
 * Signs in (or registers) with a social provider, then routes like email/password sign-in does.
 * `context` picks the wording of a generic failure message (the flow itself is the same for both pages).
 */
export function useSocialAuth(context: 'signIn' | 'signUp' = 'signUp') {
  const navigate = useNavigate()
  const [pendingProvider, setPendingProvider] = useState<SocialProvider | null>(null)
  const [error, setError] = useState<string | null>(null)

  const start = async (provider: SocialProvider) => {
    if (pendingProvider) return
    setError(null)
    setPendingProvider(provider)
    try {
      const { user } = await firebaseAuthService.signInWithSocial(provider)

      const email = user.email ?? user.providerData.find((p) => p.email)?.email
      if (!email) {
        await signOut(auth)
        setError('We could not get an email address from that account. Please register with your email instead.')
        return
      }
      // Register on every social sign-in: the API returns the existing user for a known email, and every other
      // endpoint (including has-account) refuses an email it has not registered.
      const [firstName = '', ...rest] = (user.displayName ?? '').trim().split(/\s+/)
      await userService.registerUser({
        emailAddress: email,
        firstName: firstName || email.split('@')[0],
        lastName: rest.join(' ') || 'User',
      })

      const destination = await postAuthDestination()
      navigate(destination.path, { state: destination.state })
    } catch (err: unknown) {
      const code = getFirebaseAuthErrorCode(err)
      if (code && SILENT_CODES.has(code)) return
      // Don't leave a Firebase session the API would not accept.
      if (auth.currentUser) await signOut(auth).catch(() => undefined)
      setError(
        code
          ? getFirebaseAuthErrorMessage(err, context)
          : getAxiosErrorMessage(err, context === 'signIn' ? 'Failed to sign in' : 'Failed to sign up'),
      )
    } finally {
      setPendingProvider(null)
    }
  }

  return { start, pendingProvider, error }
}
