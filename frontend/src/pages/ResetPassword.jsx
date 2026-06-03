import { useState } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { resetPassword } from '../api'
import styles from './Login.module.css'

export default function ResetPassword() {
  const [params]                    = useSearchParams()
  const token                       = params.get('token') || ''
  const navigate                    = useNavigate()
  const [password,  setPassword]    = useState('')
  const [confirm,   setConfirm]     = useState('')
  const [error,     setError]       = useState('')
  const [success,   setSuccess]     = useState(false)
  const [loading,   setLoading]     = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (password !== confirm) { setError('Passwords do not match'); return }
    if (password.length < 8)  { setError('Password must be at least 8 characters'); return }
    setError(''); setLoading(true)
    try {
      await resetPassword(token, password)
      setSuccess(true)
      setTimeout(() => navigate('/login'), 2500)
    } catch (err) {
      setError(err.message || 'Reset failed')
    } finally {
      setLoading(false)
    }
  }

  if (!token) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <p className={styles.error}>Invalid reset link — no token found.</p>
          <Link to="/login" style={{ color: 'var(--accent)', fontSize: 13 }}>Back to Sign In</Link>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.logo}>
          <div className={styles.logoBox}>M</div>
          <span className={styles.logoName}>MARKESTATE</span>
        </div>

        <h1 className={styles.title}>New Password</h1>
        <p className={styles.subtitle}>Choose a new password for your account.</p>

        {success ? (
          <div className={styles.hint} style={{ marginTop: 16 }}>
            <div className={styles.hintTitle}>Password updated! Redirecting to login…</div>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className={styles.field}>
              <label className={styles.label}>New Password</label>
              <input
                className={styles.input}
                type="password"
                placeholder="Min. 8 characters"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                autoFocus
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>Confirm Password</label>
              <input
                className={styles.input}
                type="password"
                placeholder="Repeat password"
                value={confirm}
                onChange={e => setConfirm(e.target.value)}
                required
              />
            </div>
            {error && <div className={styles.error}>{error}</div>}
            <button className={styles.btn} type="submit" disabled={loading}>
              {loading ? 'Updating…' : 'Set New Password →'}
            </button>
          </form>
        )}

        <div style={{ marginTop: 20, textAlign: 'center', fontSize: 13 }}>
          <Link to="/login" style={{ color: 'var(--accent)' }}>Back to Sign In</Link>
        </div>
      </div>
    </div>
  )
}
