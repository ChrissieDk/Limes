import { auth } from '../../../config/firebase'
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  FacebookAuthProvider,
} from 'firebase/auth'
import type { UserCredential } from 'firebase/auth'

export type SocialProvider = 'google' | 'facebook'

function createSocialProvider(provider: SocialProvider) {
  if (provider === 'google') {
    const p = new GoogleAuthProvider()
    p.setCustomParameters({ prompt: 'select_account' })
    return p
  }
  const p = new FacebookAuthProvider()
  p.addScope('email')
  return p
}

export type EmailPasswordCredentials = { email: string; password: string }

export const firebaseAuthService = {
  async signInWithEmailPassword({ email, password }: EmailPasswordCredentials): Promise<UserCredential> {
    return await signInWithEmailAndPassword(auth, email, password)
  },

  async signUpWithEmailPassword({ email, password }: EmailPasswordCredentials): Promise<UserCredential> {
    return await createUserWithEmailAndPassword(auth, email, password)
  },

  async signInWithSocial(provider: SocialProvider): Promise<UserCredential> {
    return await signInWithPopup(auth, createSocialProvider(provider))
  },
}


