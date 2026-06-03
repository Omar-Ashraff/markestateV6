import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { useDarkMode } from '../../auth/useDarkMode'
import { adminStats, adminUsers, adminCreateUser, adminUpdateUser, adminDeleteUser,
         adminCompanies, adminCreateCompany, adminAssignModerator, adminRemoveAssignment, adminAPIUsage, adminHealth } from '../../api'
import styles from './AdminDashboard.module.css'

const ROLE_BADGE = {
  main_admin:   styles.badgeMainAdmin,
  admin:        styles.badgeAdmin,
  moderator:    styles.badgeModerator,
  company_rep:  styles.badgeRep,
  company_user: styles.badgeUser,
}
const ROLE_LABEL = {
  main_admin: 'Main Admin', admin: 'Admin', moderator: 'Moderator',
  company_rep: 'Rep', company_user: 'User',
}
const TIER_BADGE = { starter: styles.badgeStarter, pro: styles.badgePro, enterprise: styles.badgeEnterprise }

function RoleBadge({ role }) {
  return <span className={`${styles.badge} ${ROLE_BADGE[role] || ''}`}>{ROLE_LABEL[role] || role}</span>
}

function StatusBadge({ active }) {
  return <span className={`${styles.badge} ${active ? styles.badgeActive : styles.badgeInactive}`}>{active ? 'Active' : 'Inactive'}</span>
}

// ── Create/Edit User Modal ─────────────────────────────────────────────────────
function UserModal({ companies, onClose, onSave, editing }) {
  const [form, setForm] = useState(editing ? {
    name: editing.name, email: editing.email, password: '',
    role: editing.role, company_id: editing.company_id || '', is_active: editing.is_active,
  } : { name: '', email: '', password: '', role: 'company_user', company_id: '', is_active: true })
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))

  const save = async () => {
    if (!form.name || !form.email) return setErr('Name and email are required')
    if (!editing && !form.password) return setErr('Password is required for new users')
    setSaving(true)
    setErr('')
    try {
      const payload = { ...form, company_id: form.company_id ? Number(form.company_id) : null }
      if (editing && !payload.password) delete payload.password
      await onSave(payload)
      onClose()
    } catch (e) { setErr(e.message) }
    finally { setSaving(false) }
  }

  return (
    <div className={styles.overlay} onClick={e => e.target === e.currentTarget && onClose()}>
      <div className={styles.modal}>
        <div className={styles.modalTitle}>{editing ? 'Edit User' : 'Create User'}</div>

        {[['Name', 'name', 'text', 'Full name'],
          ['Email', 'email', 'email', 'user@company.com'],
          ['Password', 'password', 'password', editing ? 'Leave blank to keep' : 'Min 6 chars']
        ].map(([label, key, type, ph]) => (
          <div className={styles.formField} key={key}>
            <label className={styles.formLabel}>{label}</label>
            <input className={styles.formInput} type={type} placeholder={ph} value={form[key]} onChange={set(key)} />
          </div>
        ))}

        <div className={styles.formField}>
          <label className={styles.formLabel}>Role</label>
          <select className={styles.formSelect} value={form.role} onChange={set('role')}>
            <option value="main_admin">Main Admin</option>
            <option value="admin">Admin</option>
            <option value="moderator">Moderator</option>
            <option value="company_rep">Company Rep</option>
            <option value="company_user">Company User</option>
          </select>
        </div>

        <div className={styles.formField}>
          <label className={styles.formLabel}>Company</label>
          <select className={styles.formSelect} value={form.company_id} onChange={set('company_id')}>
            <option value="">— None —</option>
            {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>

        {err && <div className={styles.errorMsg}>{err}</div>}
        <div className={styles.modalActions}>
          <button className={`${styles.btn} ${styles.btnOutline}`} onClick={onClose}>Cancel</button>
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={save} disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Create Company Modal ───────────────────────────────────────────────────────
function CompanyModal({ onClose, onSave }) {
  const [form, setForm] = useState({ name: '', subscription_tier: 'starter', billing_email: '', api_calls_limit: 100 })
  const [err, setErr]   = useState('')
  const [saving, setSaving] = useState(false)
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))

  const save = async () => {
    if (!form.name) return setErr('Company name required')
    setSaving(true)
    try {
      await onSave({ ...form, api_calls_limit: Number(form.api_calls_limit) })
      onClose()
    } catch (e) { setErr(e.message) }
    finally { setSaving(false) }
  }

  return (
    <div className={styles.overlay} onClick={e => e.target === e.currentTarget && onClose()}>
      <div className={styles.modal}>
        <div className={styles.modalTitle}>Create Company</div>
        <div className={styles.formField}>
          <label className={styles.formLabel}>Company Name</label>
          <input className={styles.formInput} placeholder="Misr Properties" value={form.name} onChange={set('name')} />
        </div>
        <div className={styles.formField}>
          <label className={styles.formLabel}>Subscription Tier</label>
          <select className={styles.formSelect} value={form.subscription_tier} onChange={set('subscription_tier')}>
            <option value="starter">Starter</option>
            <option value="pro">Pro</option>
            <option value="enterprise">Enterprise</option>
          </select>
        </div>
        <div className={styles.formField}>
          <label className={styles.formLabel}>Billing Email</label>
          <input className={styles.formInput} type="email" placeholder="billing@company.com" value={form.billing_email} onChange={set('billing_email')} />
        </div>
        <div className={styles.formField}>
          <label className={styles.formLabel}>Monthly API Calls Limit</label>
          <input className={styles.formInput} type="number" min="1" value={form.api_calls_limit} onChange={set('api_calls_limit')} />
        </div>
        {err && <div className={styles.errorMsg}>{err}</div>}
        <div className={styles.modalActions}>
          <button className={`${styles.btn} ${styles.btnOutline}`} onClick={onClose}>Cancel</button>
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Create'}</button>
        </div>
      </div>
    </div>
  )
}

// ── Assign Moderator Modal ─────────────────────────────────────────────────────
function AssignModal({ companies, moderators, onClose, onSave }) {
  const [modId, setModId]   = useState('')
  const [coId,  setCoId]    = useState('')
  const [err, setErr]       = useState('')
  const [saving, setSaving] = useState(false)

  const save = async () => {
    if (!modId || !coId) return setErr('Select both moderator and company')
    setSaving(true)
    try {
      await onSave({ moderator_id: Number(modId), company_id: Number(coId) })
      onClose()
    } catch (e) { setErr(e.message) }
    finally { setSaving(false) }
  }

  return (
    <div className={styles.overlay} onClick={e => e.target === e.currentTarget && onClose()}>
      <div className={styles.modal}>
        <div className={styles.modalTitle}>Assign Moderator to Company</div>
        <div className={styles.formField}>
          <label className={styles.formLabel}>Moderator</label>
          <select className={styles.formSelect} value={modId} onChange={e => setModId(e.target.value)}>
            <option value="">— Select moderator —</option>
            {moderators.map(m => <option key={m.id} value={m.id}>{m.name} ({m.email})</option>)}
          </select>
        </div>
        <div className={styles.formField}>
          <label className={styles.formLabel}>Company</label>
          <select className={styles.formSelect} value={coId} onChange={e => setCoId(e.target.value)}>
            <option value="">— Select company —</option>
            {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        {err && <div className={styles.errorMsg}>{err}</div>}
        <div className={styles.modalActions}>
          <button className={`${styles.btn} ${styles.btnOutline}`} onClick={onClose}>Cancel</button>
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Assign'}</button>
        </div>
      </div>
    </div>
  )
}

// ── Main Dashboard ─────────────────────────────────────────────────────────────
export default function AdminDashboard() {
  const { user, logout } = useAuth()
  const navigate         = useNavigate()
  const { dark, toggle: toggleDark } = useDarkMode()
  const [tab, setTab]    = useState('overview')

  const [stats,     setStats]     = useState(null)
  const [users,     setUsers]     = useState([])
  const [companies, setCompanies] = useState([])
  const [usage,     setUsage]     = useState(null)
  const [health,    setHealth]    = useState(null)
  const [loading,   setLoading]   = useState(false)

  const [userFilter, setUserFilter] = useState('')
  const [roleFilter, setRoleFilter] = useState('')

  const [showUserModal, setShowUserModal]     = useState(false)
  const [editingUser, setEditingUser]         = useState(null)
  const [showCompanyModal, setShowCompanyModal] = useState(false)
  const [showAssignModal, setShowAssignModal] = useState(false)

  const load = useCallback(async (section) => {
    setLoading(true)
    try {
      if (section === 'overview' || section === 'users') {
        const [s, u] = await Promise.all([adminStats(), adminUsers()])
        setStats(s)
        setUsers(u)
      }
      if (section === 'companies') setCompanies(await adminCompanies())
      if (section === 'usage')     setUsage(await adminAPIUsage())
      if (section === 'system')    setHealth(await adminHealth())
      if (section === 'moderators') {
        const [u, c] = await Promise.all([adminUsers(), adminCompanies()])
        setUsers(u)
        setCompanies(c)
      }
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }, [])

  useEffect(() => {
    if (tab === 'overview') load('overview')
    if (tab === 'users')    load('users')
    if (tab === 'companies') Promise.all([adminCompanies(), adminStats()]).then(([c, s]) => { setCompanies(c); setStats(s); setLoading(false) })
    if (tab === 'usage')    load('usage')
    if (tab === 'system')   load('system')
    if (tab === 'moderators') load('moderators')
  }, [tab, load])

  const doLogout = () => { logout(); navigate('/login') }

  const filteredUsers = users.filter(u =>
    (!userFilter || u.name.toLowerCase().includes(userFilter.toLowerCase()) || u.email.toLowerCase().includes(userFilter.toLowerCase())) &&
    (!roleFilter || u.role === roleFilter)
  )

  const moderators = users.filter(u => u.role === 'moderator')

  // ── Chart helpers ──
  const maxCalls = usage ? Math.max(...usage.daily_last_7.map(d => d.calls), 1) : 1

  const navItems = [
    { id: 'overview',   icon: '◈', label: 'Overview' },
    { id: 'users',      icon: '👤', label: 'Users' },
    { id: 'companies',  icon: '🏢', label: 'Companies' },
    { id: 'moderators', icon: '🔍', label: 'Moderators' },
    { id: 'usage',      icon: '📊', label: 'API Usage' },
    { id: 'system',     icon: '⚙', label: 'System' },
  ]

  return (
    <div className={styles.shell}>
      {/* Sidebar */}
      <aside className={styles.sidebar}>
        <div className={styles.sidebarLogo}>
          <div className={styles.sidebarLogoBox}>M</div>
          <span className={styles.sidebarBrand}>MARKESTATE</span>
        </div>
        <div className={styles.sidebarRole}>Admin Portal</div>
        <nav className={styles.sidebarNav}>
          {navItems.map(n => (
            <button key={n.id} className={`${styles.navBtn} ${tab === n.id ? styles.active : ''}`}
              onClick={() => setTab(n.id)}>
              <span className={styles.navIcon}>{n.icon}</span>
              {n.label}
            </button>
          ))}
        </nav>
        <div className={styles.sidebarUser}>
          <div className={styles.sidebarUserName}>{user?.name}</div>
          <div className={styles.sidebarUserEmail}>{user?.email}</div>
          <button className={styles.themeToggle} onClick={toggleDark} title="Toggle dark mode">
            {dark ? '○' : '●'}&nbsp;&nbsp;{dark ? 'Light mode' : 'Dark mode'}
          </button>
          <button className={styles.logoutBtn} onClick={doLogout}>Sign Out</button>
        </div>
      </aside>

      {/* Main */}
      <main className={styles.main}>

        {/* OVERVIEW */}
        {tab === 'overview' && (
          <>
            <div className={styles.pageHeader}>
              <h1 className={styles.pageTitle}>Dashboard Overview</h1>
              <p className={styles.pageSubtitle}>Platform-wide summary</p>
            </div>
            <div className={styles.statsGrid}>
              {[
                { label: 'Companies',     value: stats?.companies   ?? '—' },
                { label: 'Total Users',   value: stats?.users       ?? '—' },
                { label: 'Moderators',    value: stats?.moderators  ?? '—' },
                { label: 'Active Users',  value: stats?.active_users ?? '—', accent: true },
              ].map(s => (
                <div className={styles.statCard} key={s.label}>
                  <div className={styles.statLabel}>{s.label}</div>
                  <div className={`${styles.statValue} ${s.accent ? styles.statAccent : ''}`}>{s.value}</div>
                </div>
              ))}
            </div>

            <div className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>Recent Users</h2>
                <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSmall}`} onClick={() => setTab('users')}>
                  View All →
                </button>
              </div>
              <div className={styles.tableWrap}>
                <table>
                  <thead>
                    <tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {users.slice(0, 5).map(u => (
                      <tr key={u.id}>
                        <td>{u.name}</td>
                        <td style={{ color: 'var(--text-muted)' }}>{u.email}</td>
                        <td><RoleBadge role={u.role} /></td>
                        <td><StatusBadge active={u.is_active} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* USERS */}
        {tab === 'users' && (
          <>
            <div className={styles.pageHeader}>
              <h1 className={styles.pageTitle}>User Management</h1>
              <p className={styles.pageSubtitle}>Create, edit, and manage all platform accounts</p>
            </div>
            <div className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>All Users ({filteredUsers.length})</h2>
                <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSmall}`} onClick={() => { setEditingUser(null); setShowUserModal(true) }}>
                  + Create User
                </button>
              </div>
              <div className={styles.searchBar}>
                <input className={styles.searchInput} placeholder="Search by name or email…" value={userFilter} onChange={e => setUserFilter(e.target.value)} />
                <select className={styles.filterSelect} value={roleFilter} onChange={e => setRoleFilter(e.target.value)}>
                  <option value="">All roles</option>
                  <option value="main_admin">Main Admin</option>
                  <option value="admin">Admin</option>
                  <option value="moderator">Moderator</option>
                  <option value="company_rep">Rep</option>
                  <option value="company_user">User</option>
                </select>
              </div>
              <div className={styles.tableWrap}>
                {filteredUsers.length === 0 ? (
                  <div className={styles.emptyState}>No users found</div>
                ) : (
                  <table>
                    <thead>
                      <tr><th>Name</th><th>Email</th><th>Role</th><th>Company</th><th>Status</th><th>Actions</th></tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map(u => (
                        <tr key={u.id}>
                          <td style={{ fontWeight: 600 }}>{u.name}</td>
                          <td style={{ color: 'var(--text-muted)' }}>{u.email}</td>
                          <td><RoleBadge role={u.role} /></td>
                          <td style={{ color: 'var(--text-muted)' }}>{u.company_name || '—'}</td>
                          <td><StatusBadge active={u.is_active} /></td>
                          <td>
                            <div className={styles.actionsRow}>
                              <button className={`${styles.btn} ${styles.btnOutline} ${styles.btnSmall}`}
                                onClick={() => { setEditingUser(u); setShowUserModal(true) }}>Edit</button>
                              {u.role !== 'main_admin' && (
                                <button className={`${styles.btn} ${styles.btnDanger} ${styles.btnSmall}`}
                                  onClick={async () => {
                                    if (!confirm(`Delete ${u.name}?`)) return
                                    await adminDeleteUser(u.id)
                                    load('users')
                                  }}>Delete</button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </>
        )}

        {/* COMPANIES */}
        {tab === 'companies' && (
          <>
            <div className={styles.pageHeader}>
              <h1 className={styles.pageTitle}>Company Management</h1>
              <p className={styles.pageSubtitle}>Manage client companies and their subscriptions</p>
            </div>
            <div className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>All Companies ({companies.length})</h2>
                <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSmall}`} onClick={() => setShowCompanyModal(true)}>
                  + Create Company
                </button>
              </div>
              <div className={styles.tableWrap}>
                {companies.length === 0 ? (
                  <div className={styles.emptyState}>No companies yet</div>
                ) : (
                  <table>
                    <thead>
                      <tr><th>Name</th><th>Plan</th><th>Status</th><th>Users</th><th>API Usage</th><th>Billing Email</th></tr>
                    </thead>
                    <tbody>
                      {companies.map(c => (
                        <tr key={c.id}>
                          <td style={{ fontWeight: 600 }}>{c.name}</td>
                          <td>
                            <span className={`${styles.badge} ${TIER_BADGE[c.subscription_tier] || ''}`}>
                              {c.subscription_tier}
                            </span>
                          </td>
                          <td>
                            <span className={`${styles.badge} ${c.subscription_status === 'active' ? styles.badgeActive : styles.badgeInactive}`}>
                              {c.subscription_status}
                            </span>
                          </td>
                          <td>{c.user_count}</td>
                          <td style={{ minWidth: 140 }}>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 3 }}>
                              {c.api_calls_used} / {c.api_calls_limit}
                            </div>
                            <div className={styles.meter}>
                              <div className={styles.meterFill} style={{ width: `${Math.min(100, c.api_calls_used / c.api_calls_limit * 100)}%` }} />
                            </div>
                          </td>
                          <td style={{ color: 'var(--text-muted)' }}>{c.billing_email || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </>
        )}

        {/* MODERATORS */}
        {tab === 'moderators' && (
          <>
            <div className={styles.pageHeader}>
              <h1 className={styles.pageTitle}>Moderator Assignments</h1>
              <p className={styles.pageSubtitle}>Assign moderators to monitor client companies</p>
            </div>
            <div className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>Moderators ({moderators.length})</h2>
                <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSmall}`} onClick={() => setShowAssignModal(true)}>
                  + Assign Moderator
                </button>
              </div>
              <div className={styles.tableWrap}>
                {moderators.length === 0 ? (
                  <div className={styles.emptyState}>No moderators yet. Create a user with the Moderator role first.</div>
                ) : (
                  <table>
                    <thead>
                      <tr><th>Moderator</th><th>Email</th><th>Status</th><th>Assigned Companies</th></tr>
                    </thead>
                    <tbody>
                      {moderators.map(m => {
                        const assigned = companies.filter(c => c.moderator_count > 0)
                        return (
                          <tr key={m.id}>
                            <td style={{ fontWeight: 600 }}>{m.name}</td>
                            <td style={{ color: 'var(--text-muted)' }}>{m.email}</td>
                            <td><StatusBadge active={m.is_active} /></td>
                            <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                              {assigned.length > 0 ? assigned.map(c => c.name).join(', ') : '—'}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </>
        )}

        {/* SYSTEM HEALTH */}
        {tab === 'system' && (
          <>
            <div className={styles.pageHeader}>
              <h1 className={styles.pageTitle}>System Health</h1>
              <p className={styles.pageSubtitle}>Live backend status, rate limits, and pipeline metrics</p>
            </div>

            <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
              <button className={`${styles.btn} ${styles.btnOutline} ${styles.btnSmall}`}
                onClick={() => load('system')} disabled={loading}>
                {loading ? 'Refreshing…' : '↻ Refresh'}
              </button>
            </div>

            {!health ? (
              <div className={styles.emptyState}>{loading ? 'Loading…' : 'No data'}</div>
            ) : (
              <>
                {/* Status cards */}
                <div className={styles.statsGrid} style={{ marginBottom: 24 }}>
                  {[
                    {
                      label: 'Database',
                      value: health.db === 'ok' ? 'Connected' : 'Error',
                      color: health.db === 'ok' ? 'var(--badge-active-bg, #d1fae5)' : '#fee2e2',
                      textColor: health.db === 'ok' ? '#065f46' : '#991b1b',
                    },
                    {
                      label: 'Anthropic API Key',
                      value: health.api_key === 'configured' ? 'Configured' : 'Missing',
                      color: health.api_key === 'configured' ? 'var(--badge-active-bg, #d1fae5)' : '#fef3c7',
                      textColor: health.api_key === 'configured' ? '#065f46' : '#92400e',
                    },
                    {
                      label: 'Active Jobs',
                      value: health.active_jobs,
                      color: health.active_jobs > 0 ? '#fef3c7' : 'var(--bg-card)',
                      textColor: health.active_jobs > 0 ? '#92400e' : 'var(--text-primary)',
                    },
                    {
                      label: 'Jobs in Memory',
                      value: health.jobs_in_memory,
                    },
                  ].map(card => (
                    <div key={card.label} className={styles.statCard}
                      style={{ background: card.color, borderColor: 'transparent' }}>
                      <div className={styles.statLabel}>{card.label}</div>
                      <div className={styles.statValue} style={{ color: card.textColor, fontSize: 20 }}>
                        {card.value}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Pipeline & API stats */}
                <div className={styles.section}>
                  <div className={styles.sectionHeader}>
                    <h2 className={styles.sectionTitle}>Pipeline Stats</h2>
                  </div>
                  <div className={styles.statsGrid}>
                    {[
                      { label: "Today's Runs",   value: health.today_pipeline_runs },
                      { label: "Today's API Calls", value: health.today_api_calls },
                      { label: 'Total Runs (All Time)', value: health.total_pipeline_runs },
                      { label: 'Last Run',        value: health.last_run_at
                          ? new Date(health.last_run_at).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })
                          : '—' },
                    ].map(s => (
                      <div key={s.label} className={styles.statCard}>
                        <div className={styles.statLabel}>{s.label}</div>
                        <div className={styles.statValue} style={{ fontSize: 18 }}>{s.value}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Rate limit info */}
                <div className={styles.section}>
                  <div className={styles.sectionHeader}>
                    <h2 className={styles.sectionTitle}>Rate Limits</h2>
                  </div>
                  <div className={styles.tableWrap}>
                    <table>
                      <thead>
                        <tr><th>Bucket</th><th>Limit / hour</th><th>Active keys (users/IPs)</th></tr>
                      </thead>
                      <tbody>
                        {Object.entries(health.rate_limits || {}).map(([bucket, info]) => (
                          <tr key={bucket}>
                            <td style={{ fontWeight: 600, textTransform: 'capitalize' }}>{bucket}</td>
                            <td>{info.limit_per_hour}</td>
                            <td>{info.active_keys}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </>
        )}

        {/* API USAGE */}
        {tab === 'usage' && (
          <>
            <div className={styles.pageHeader}>
              <h1 className={styles.pageTitle}>API Usage</h1>
              <p className={styles.pageSubtitle}>Claude API calls and estimated costs — last 30 days</p>
            </div>

            <div className={styles.statsGrid}>
              {[
                { label: 'Total Calls',   value: usage?.total_calls ?? '—' },
                { label: 'Total Tokens',  value: usage?.total_tokens ? (usage.total_tokens).toLocaleString() : '—' },
                { label: 'Est. Cost EGP', value: usage?.total_cost_egp != null ? `${usage.total_cost_egp} EGP` : '—', accent: true },
                { label: 'Companies',     value: usage?.by_company?.length ?? '—' },
              ].map(s => (
                <div className={styles.statCard} key={s.label}>
                  <div className={styles.statLabel}>{s.label}</div>
                  <div className={`${styles.statValue} ${s.accent ? styles.statAccent : ''}`}>{s.value}</div>
                </div>
              ))}
            </div>

            <div className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>Daily Calls — Last 7 Days</h2>
              </div>
              <div className={styles.chartRow}>
                {(usage?.daily_last_7 || []).map(d => (
                  <div className={styles.chartBar} key={d.date} title={`${d.calls} calls`}>
                    <div className={styles.chartBarFill} style={{ height: `${maxCalls ? (d.calls / maxCalls) * 100 : 0}%` }} />
                    <div className={styles.chartLabel}>{d.date}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>Usage by Company</h2>
              </div>
              <div className={styles.tableWrap}>
                {!usage?.by_company?.length ? (
                  <div className={styles.emptyState}>No API calls tracked yet. Calls appear after using the pipeline or chat.</div>
                ) : (
                  <table>
                    <thead>
                      <tr><th>Company</th><th>Calls (30d)</th><th>Est. Cost (EGP)</th></tr>
                    </thead>
                    <tbody>
                      {usage.by_company.map(c => (
                        <tr key={c.company_id}>
                          <td style={{ fontWeight: 600 }}>{c.company_name}</td>
                          <td>{c.calls}</td>
                          <td style={{ color: 'var(--accent)' }}>{c.cost_egp} EGP</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </>
        )}
      </main>

      {/* Modals */}
      {showUserModal && (
        <UserModal
          companies={companies.length ? companies : []}
          editing={editingUser}
          onClose={() => { setShowUserModal(false); setEditingUser(null) }}
          onSave={async payload => {
            if (editingUser) await adminUpdateUser(editingUser.id, payload)
            else             await adminCreateUser(payload)
            await load('users')
          }}
        />
      )}

      {showCompanyModal && (
        <CompanyModal
          onClose={() => setShowCompanyModal(false)}
          onSave={async payload => { await adminCreateCompany(payload); await adminCompanies().then(setCompanies) }}
        />
      )}

      {showAssignModal && (
        <AssignModal
          companies={companies}
          moderators={moderators}
          onClose={() => setShowAssignModal(false)}
          onSave={async payload => { await adminAssignModerator(payload); load('moderators') }}
        />
      )}
    </div>
  )
}
