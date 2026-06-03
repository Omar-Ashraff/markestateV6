import { useState } from 'react'
import { Link } from 'react-router-dom'
import { forgotPassword } from '../api'
import styles from './Login.module.css'

export default function ForgotPassword() {
  const [email,   setEmail]   = useState('')
  const [msg,     setMsg]     = useState('')
  const [devLink, setDevLink] = useState('')
  const [error,   setError]   = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(''); setMsg(''); setDevLink('')
    setLoading(true)
    try {
      const res = await forgotPassword(email)
      setMsg(res.message)
      if (res.dev_link) setDevLink(res.dev_link)
    } catch (err) {
      setError(err.message || 'Request failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.logo}>
          <div className={styles.logoBox}>M</div>
          <span className={styles.logoName}>MARKESTATE</span>
        </div>

        <h1 className={styles.title}>Reset Password</h1>
        <p className={styles.subtitle}>Enter your email and we'll send a reset link.</p>

        {!msg ? (
          <form onSubmit={handleSubmit}>
            <div className={styles.field}>
              <label className={styles.label}>Email</label>
              <input
                className={styles.input}
                type="email"
                placeholder="you@company.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                autoFocus
              />
            </div>
            {error && <div className={styles.error}>{error}</div>}
            <button className={styles.btn} type="submit" disabled={loading}>
              {loading ? 'Sending…' : 'Send Reset Link →'}
            </button>
          </form>
        ) : (
          <div>
            <div className={styles.hint} style={{ marginTop: 16 }}>
              <div className={styles.hintTitle}>{msg}</div>
              {devLink && (
                <div className={styles.hintRow} style={{ flexDirection: 'column', gap: 6, marginTop: 8 }}>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Dev mode — no SMTP configured:</span>
                  <a href={devLink} style={{ fontSize: 11, wordBreak: 'break-all' }}>{devLink}</a>
                </div>
              )}
            </div>
          </div>
        )}

        <div style={{ marginTop: 20, textAlign: 'center', fontSize: 13 }}>
          <Link to="/login" style={{ color: 'var(--accent)' }}>Back to Sign In</Link>
        </div>
      </div>
    </div>
  )
}
