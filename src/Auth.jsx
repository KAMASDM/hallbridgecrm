import { InstallApp } from './InstallApp'
import React, { useState } from 'react'
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
} from 'firebase/auth'
import { httpsCallable } from 'firebase/functions'
import { auth, fn, mode } from './service'
export function Brand() {
  return (
    <div className="brand">
      <img src="/mark.svg" alt="" />
      <div>
        Hallbridge<small>EDUCATION</small>
      </div>
    </div>
  )
}
export default function Auth({ failure = '', reload }) {
  const [tab, T] = useState(() =>
      new URLSearchParams(location.search).get('action') === 'activate'
        ? 'Activate invitation'
        : 'Sign in',
    ),
    [msg, M] = useState(''),
    [busy, B] = useState(false)
  const [resendAfter, setResendAfter] = useState(() =>
    Number(sessionStorage.getItem('hb-verification-after') || 0),
  )
  const [clock, setClock] = useState(Date.now)
  React.useEffect(() => {
    if (resendAfter <= Date.now()) return
    const timer = setInterval(() => setClock(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [resendAfter])
  const verifying = auth.currentUser && !auth.currentUser.emailVerified
  const notice = msg || failure
  async function sendVerification(user) {
    const next = Date.now() + 60000
    sessionStorage.setItem('hb-verification-after', String(next))
    setClock(Date.now())
    setResendAfter(next)
    if (import.meta.env.VITE_EMULATORS === 'true') await sendEmailVerification(user)
    else await httpsCallable(fn, 'sendMemberVerification')()
    M('Open “Verify your Hallbridge email”, then select Check verification here.')
  }
  async function handleError(err) {
    if (
      ['auth/user-token-expired', 'auth/invalid-user-token', 'auth/requires-recent-login'].includes(
        err.code,
      )
    ) {
      await signOut(auth)
      T('Sign in')
      M('Please sign in again with your current password.')
    } else if (err.code === 'auth/too-many-requests') {
      M(
        'Firebase has temporarily limited requests. Check your inbox and spam folder for an existing email. If you still need to make the request, try again later.',
      )
    } else M(err.message)
  }
  async function submit(e) {
    e.preventDefault()
    if (busy) return
    M('')
    const v = Object.fromEntries(new FormData(e.currentTarget))
    B(true)
    try {
      if (auth.currentUser) {
        if (!auth.currentUser.emailVerified) {
          await auth.currentUser.reload()
          if (!auth.currentUser.emailVerified) {
            return M(
              'Your email is still awaiting verification. Open the latest verification link, then check again.',
            )
          }
          await auth.currentUser.getIdToken(true)
          return reload()
        }
        await auth.currentUser.getIdToken(true)
        return reload()
      }
      if (tab === 'Reset password') {
        await sendPasswordResetEmail(auth, v.email)
        return M('Check your email for password reset instructions.')
      }
      if (tab === 'Activate invitation') {
        const { user } = await createUserWithEmailAndPassword(auth, v.email, v.password)
        await sendVerification(user)
      } else await signInWithEmailAndPassword(auth, v.email, v.password)
    } catch (err) {
      await handleError(err)
    } finally {
      B(false)
    }
  }
  return (
    <main className="auth">
      <div className="authbrand">
        <img
          className="authphoto"
          src="/images/graduation.jpg"
          alt="Graduates throwing their caps into the sky"
          fetchPriority="high"
        />
        <Brand />
        <h1>
          A world of
          <br />
          <i>possibility.</i>
        </h1>
      </div>
      <section>
        <div className="authform">
          <div className="eyebrow">Admissions workspace</div>
          <h2>
            {auth.currentUser
              ? verifying
                ? 'Verify your email'
                : 'Continue to Hallbridge'
              : tab === 'Sign in'
                ? 'Welcome back.'
                : tab}
          </h2>
          {!auth.currentUser && tab === 'Sign in' && (
            <p>Sign in to manage your students’ study abroad applications.</p>
          )}
          {verifying && (
            <p>Open the verification link sent to {auth.currentUser.email}, then return here.</p>
          )}
          <form onSubmit={submit}>
            {!auth.currentUser && (
              <>
                <label>
                  Email address
                  <input name="email" type="email" autoComplete="username" required />
                </label>
                {tab !== 'Reset password' && (
                  <label>
                    Password
                    <input
                      name="password"
                      type="password"
                      minLength={6}
                      autoComplete={tab === 'Sign in' ? 'current-password' : 'new-password'}
                      required
                    />
                  </label>
                )}
              </>
            )}
            {notice && (
              <p role="status" className="notice">
                {notice}
              </p>
            )}
            <button disabled={busy} className="primary">
              {busy
                ? 'Working…'
                : auth.currentUser
                  ? verifying
                    ? 'Check verification'
                    : 'Continue'
                  : tab}
            </button>
          </form>
          <div className="authlinks">
            {verifying && (
              <button
                disabled={busy || clock < resendAfter}
                onClick={async () => {
                  B(true)
                  try {
                    await sendVerification(auth.currentUser)
                  } catch (err) {
                    await handleError(err)
                  } finally {
                    B(false)
                  }
                }}
              >
                {clock < resendAfter
                  ? 'Resend available in ' + Math.ceil((resendAfter - clock) / 1000) + 's'
                  : 'Resend verification email'}
              </button>
            )}
            {auth.currentUser ? (
              <button
                onClick={async () => {
                  await signOut(auth)
                  location.reload()
                }}
              >
                Sign out
              </button>
            ) : (
              ['Sign in', 'Activate invitation', 'Reset password']
                .filter((t) => t !== tab)
                .map((t) => (
                  <button
                    key={t}
                    onClick={() => {
                      T(t)
                      M('')
                    }}
                  >
                    {t}
                  </button>
                ))
            )}
          </div>
          <button className="secondary" onClick={() => mode(true)}>
            Explore sample workspace
          </button>
          <InstallApp />
        </div>
      </section>
    </main>
  )
}
