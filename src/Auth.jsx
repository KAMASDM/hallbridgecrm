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
import {
  ArrowRight,
  AtSign,
  CircleAlert,
  CircleCheck,
  Eye,
  EyeOff,
  LockKeyhole,
} from 'lucide-react'
import { auth, fn, mode } from './service'
import { AccountTutorial } from './Tutorials'
import { fieldAdvice, fieldIssue } from './feedback'

const activatingLink = new URLSearchParams(location.search).get('action') === 'activate'
export const invitationEmail = activatingLink
  ? (new URLSearchParams(location.hash.slice(1)).get('invite') || '').trim().toLowerCase()
  : ''
const emailField = { key: 'email', label: 'Email address', type: 'email', required: true }
const friendly = {
  'auth/invalid-credential':
    'That email and password don’t match. Check them, or reset your password.',
  'auth/wrong-password': 'That email and password don’t match. Check them, or reset your password.',
  'auth/user-not-found': 'That email and password don’t match. Check them, or reset your password.',

  'auth/weak-password': 'Choose a password with at least 6 characters.',
  'auth/network-request-failed': 'You appear to be offline. Reconnect and try again.',
}
export function Brand() {
  return (
    <div className="brand">
      <img src="/images/hallbridge-mark.webp" alt="Hallbridge Education" width="120" height="117" />
    </div>
  )
}
export default function Auth({ failure = '', reload }) {
  const [tab, T] = useState(() => (activatingLink ? 'Activate invitation' : 'Sign in')),
    [msg, M] = useState(''),
    [busy, B] = useState(false)
  const [email, setEmail] = useState(invitationEmail),
    [password, setPassword] = useState(''),
    [left, leave] = useState({}),
    [reveal, setReveal] = useState(false)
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
  const emailIssue = fieldIssue(emailField, email),
    advice = fieldAdvice(emailField, email),
    activating = tab === 'Activate invitation'
  const passwordIssue = !password
    ? 'This is required'
    : password.length < 6
      ? 'Use at least 6 characters' + (activating ? ' · ' + (6 - password.length) + ' to go' : '')
      : ''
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
    } else if (err.code === 'auth/email-already-in-use') {
      T('Sign in')
      setPassword('')
      M(
        'An account already exists for this email. Sign in with your existing password to continue activation, or choose Reset password.',
      )
    } else if (err.code === 'auth/too-many-requests') {
      M(
        'Firebase has temporarily limited requests. Check your inbox and spam folder for an existing email. If you still need to make the request, try again later.',
      )
    } else M(friendly[err.code] || err.message)
  }
  async function submit(e) {
    e.preventDefault()
    if (busy) return
    M('')
    if (!auth.currentUser && (emailIssue || (tab !== 'Reset password' && passwordIssue))) {
      leave({ email: true, password: true })
      e.currentTarget.elements[emailIssue ? 'email' : 'password'].focus()
      return
    }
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
            <p>
              Verify {auth.currentUser.email} to continue. Use the link in your inbox or request a
              new verification email below.
            </p>
          )}
          <form onSubmit={submit} noValidate>
            {!auth.currentUser && (
              <>
                <div
                  className={
                    'field' + (left.email && emailIssue ? ' bad' : !emailIssue ? ' good' : '')
                  }
                >
                  <label htmlFor="auth-email">Email address</label>
                  <div className="control">
                    <AtSign className="lead" size={17} aria-hidden="true" />
                    <input
                      id="auth-email"
                      name="email"
                      type="email"
                      autoComplete="username"
                      readOnly={!!invitationEmail}
                      placeholder="name@example.com"
                      required
                      aria-describedby="auth-email-note"
                      aria-invalid={!!(left.email && emailIssue) || undefined}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onBlur={() => email && leave((old) => ({ ...old, email: true }))}
                    />
                    {!emailIssue && <CircleCheck className="tick" size={17} aria-hidden="true" />}
                  </div>
                  <div
                    id="auth-email-note"
                    className={'fieldnote ' + (left.email && emailIssue ? 'bad' : 'advice')}
                  >
                    {advice && !invitationEmail ? (
                      <button type="button" onClick={() => setEmail(advice.value)}>
                        {advice.text}
                      </button>
                    ) : (
                      left.email &&
                      emailIssue && (
                        <>
                          <CircleAlert size={13} />
                          <span>{emailIssue.text}</span>
                        </>
                      )
                    )}
                  </div>
                </div>
                {tab !== 'Reset password' && (
                  <div
                    className={
                      'field' +
                      (left.password && passwordIssue
                        ? ' bad'
                        : activating && !passwordIssue
                          ? ' good'
                          : '')
                    }
                  >
                    <label htmlFor="auth-password">Password</label>
                    <div className="control">
                      <LockKeyhole className="lead" size={17} aria-hidden="true" />
                      <input
                        id="auth-password"
                        name="password"
                        type={reveal ? 'text' : 'password'}
                        minLength={6}
                        autoComplete={tab === 'Sign in' ? 'current-password' : 'new-password'}
                        required
                        aria-describedby="auth-password-note"
                        aria-invalid={!!(left.password && passwordIssue) || undefined}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        onBlur={() => password && leave((old) => ({ ...old, password: true }))}
                      />
                      <button
                        type="button"
                        className="icon pick"
                        aria-label={reveal ? 'Hide typed characters' : 'Show typed characters'}
                        onClick={() => setReveal(!reveal)}
                      >
                        {reveal ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                    <div
                      id="auth-password-note"
                      className={'fieldnote' + (left.password && passwordIssue ? ' bad' : '')}
                    >
                      {left.password && passwordIssue ? (
                        <>
                          <CircleAlert size={13} />
                          <span>{passwordIssue}</span>
                        </>
                      ) : (
                        activating && <span>{passwordIssue || 'Good to go'}</span>
                      )}
                    </div>
                  </div>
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
              {!busy && <ArrowRight size={17} />}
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
                      leave({})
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
          <AccountTutorial />
          <InstallApp />
        </div>
      </section>
    </main>
  )
}
