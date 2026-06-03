import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { loginUser } from '../api'
import styles from './Login.module.css'

const ROLE_REDIRECT = {
  main_admin:   '/admin',
  admin:        '/admin',
  moderator:    '/moderator',
  company_rep:  '/rep',
  company_user: '/app',
}

export default function Login() {
  const { login }    = useAuth()
  const navigate     = useNavigate()
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { access_token, user } = await loginUser(email, password)
      login(user, access_token)
      navigate(ROLE_REDIRECT[user.role] || '/app', { replace: true })
    } catch (err) {
      setError(err.message || 'Login failed')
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

        <h1 className={styles.title}>Sign in</h1>
        <p className={styles.subtitle}>Multi-Agent Real Estate Marketing Platform</p>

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

          <div className={styles.field}>
            <label className={styles.label}>Password</label>
            <input
              className={styles.input}
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />
          </div>

          {error && <div className={styles.error}>{error}</div>}

          <button className={styles.btn} type="submit" disabled={loading}>
            {loading ? 'Signing in…' : 'Sign In →'}
          </button>

          <div style={{ textAlign: 'right', marginTop: 8 }}>
            <Link to="/forgot-password" style={{ fontSize: 12, color: 'var(--accent)' }}>
              Forgot password?
            </Link>
          </div>
        </form>

        <div className={styles.hint}>
          <div className={styles.hintTitle}>Demo accounts</div>
          {[
            ['admin@markestate.com', 'Admin123!', 'Main Admin'],
            ['mod@markestate.com',   'Demo123!',  'Moderator'],
            ['rep@misrprop.com',     'Demo123!',  'Company Rep'],
            ['user@misrprop.com',    'Demo123!',  'Company User'],
          ].map(([em, pw, role]) => (
            <div key={em} className={styles.hintRow}>
              <span>{em} / {pw}</span>
              <span className={styles.hintRole}>{role}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
