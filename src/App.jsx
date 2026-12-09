import { useEffect, useState } from 'react'
import { BrowserRouter, NavLink, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import axios from 'axios'
import { io } from 'socket.io-client'

const api = axios.create({ baseURL: '/api', withCredentials: true })

function AuthPage({ onLogin }) {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()

  async function submit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const path = mode === 'login' ? '/auth/login' : '/auth/register'
      const { data } = await api.post(path, form)
      onLogin(data)
      navigate('/')
    } catch (err) {
      setError(err.response?.data?.message || (
        err.response ? 'The server could not complete your request.' : 'Cannot reach the PulseWorks API. Make sure the backend is running.'
      ))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <div className="system-banner">SystemBanner: PulseWorks AI <span>| development</span><b>FM1</b></div>
      <section className="auth-form-wrap">
        <form className="auth-form" onSubmit={submit}>
          <div className="auth-logo">PulseWorks AI</div>
          {mode === 'register' && (
            <label>Full name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
          )}
          <label>Email address<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></label>
          <label>Password<input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={mode === 'register' ? 8 : 1} /></label>
          {error && <div className="alert">{error}</div>}
          <button className="primary" type="submit" disabled={submitting}>{submitting ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
          <button className="link-button" type="button" disabled={submitting} onClick={() => { setError(''); setMode(mode === 'login' ? 'register' : 'login') }}>
            {mode === 'login' ? 'New here? Create a workspace' : 'Already have an account? Sign in'}
          </button>
        </form>
      </section>
    </main>
  )
}

function Shell({ user, setUser }) {
  const navigate = useNavigate()
  const [notifications, setNotifications] = useState([])

  useEffect(() => {
    api.get('/notifications').then(({ data }) => setNotifications(data)).catch(() => {})
    const socket = io({ withCredentials: true })
    socket.on('notification', (item) => setNotifications((items) => [item, ...items]))
    return () => socket.disconnect()
  }, [])

  async function logout() {
    await api.post('/auth/logout')
    setUser(null)
    navigate('/auth')
  }

  return (
    <div className="app-shell">
      <div className="system-banner">SystemBanner: PulseWorks AI <span>| development</span><b>FM1</b></div>
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark small">P</div><span>PulseWorks</span></div>
        <nav>
          <NavLink to="/tasks"><span>✓</span>Tasks</NavLink>
          <NavLink to="/analytics"><span>▥</span>Analytics</NavLink>
          <NavLink to="/profile"><span>⚙</span>Settings</NavLink>
          {user.role === 'Admin' && <NavLink to="/users"><span>♙</span>Admin</NavLink>}
          <NavLink to="/chat"><span>◌</span>Messages</NavLink>
        </nav>
        <button className="profile-chip" onClick={() => navigate('/profile')}>
          <b>{user.name?.[0] || 'U'}</b><span><strong>{user.name}</strong><small>{user.role}</small></span>
        </button>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <div className="topbar-brand">PulseWorks</div>
          <div className="topbar-search"><span>⌕</span><input aria-label="Search tasks" placeholder="Search" /></div>
          <div className="top-actions"><button className="icon-button" title="Notifications">🔔{notifications.some((item) => !item.read) && <i />}</button><button className="secondary" onClick={logout}>Sign out</button></div>
        </header>
        <Routes>
          <Route path="/" element={<Navigate to="/tasks" replace />} />
          <Route path="/analytics" element={<Dashboard user={user} />} />
          <Route path="/tasks/:taskId" element={<TaskDetail />} />
          <Route path="/tasks" element={<Tasks user={user} />} />
          {user.role === 'Admin' && <Route path="/users" element={<Users />} />}
          <Route path="/chat" element={<Chat user={user} />} />
          <Route path="/profile" element={<Profile user={user} />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </div>
  )
}

function Dashboard({ user }) {
  const [tasks, setTasks] = useState([])
  useEffect(() => { api.get('/tasks').then(({ data }) => setTasks(data)).catch(() => {}) }, [])
  const counts = {
    total: tasks.length,
    pending: tasks.filter((task) => task.status === 'Pending').length,
    progress: tasks.filter((task) => task.status === 'In Progress').length,
    completed: tasks.filter((task) => task.status === 'Completed').length,
  }
  return (
    <div className="page">
      <div className="stat-grid">
        <Stat label="Total tasks" value={counts.total} icon="◈" />
        <Stat label="Pending" value={counts.pending} icon="○" tone="yellow" />
        <Stat label="In progress" value={counts.progress} icon="◐" tone="purple" />
        <Stat label="Completed" value={counts.completed} icon="✓" tone="green" />
      </div>
      <section className="panel">
        <div className="panel-header"><div><span className="eyebrow">Workspace activity</span><h2>Recent tasks</h2></div></div>
        <TaskTable tasks={tasks.slice(0, 8)} />
      </section>
    </div>
  )
}

function Stat({ label, value, icon, tone = '' }) {
  return <article className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><div><span>{label}</span><strong>{value}</strong></div></article>
}

function Priority({ value }) { return <span className={`priority ${value?.toLowerCase()}`}>{value}</span> }

function TaskTable({ tasks, onEdit }) {
  if (!tasks.length) return <div className="empty-state">No tasks yet. Create one to get started.</div>
  return (
    <div className="table-wrap"><table>
      <thead><tr><th>Task</th><th>Priority</th><th>Status</th><th>Assignee</th><th>Due date</th>{onEdit && <th />}</tr></thead>
      <tbody>{tasks.map((task) => (
        <tr key={task._id}>
          <td><strong>{task.title}</strong><small>{task.description?.slice(0, 48)}</small></td>
          <td><Priority value={task.priority} /></td>
          <td><span className={`status ${task.status?.replaceAll(' ', '-').toLowerCase()}`}>{task.status}</span></td>
          <td>{task.assignedTo?.name || 'Unassigned'}</td>
          <td>{task.dueDate ? new Date(task.dueDate).toLocaleDateString() : '—'}</td>
          {onEdit && <td><button className="text-button" onClick={() => onEdit(task)}>Edit</button></td>}
        </tr>
      ))}</tbody>
    </table></div>
  )
}

function Tasks({ user }) {
  const navigate = useNavigate()
  const [tasks, setTasks] = useState([])
  const [users, setUsers] = useState([])
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [editing, setEditing] = useState(null)
  const [summary, setSummary] = useState('')

  async function load() {
    const params = {}
    if (search) params.search = search
    if (status) params.status = status
    const [{ data }, usersResult] = await Promise.all([
      api.get('/tasks', { params }),
      user.role === 'Admin' ? api.get('/users') : Promise.resolve({ data: [] }),
    ])
    setTasks(data)
    setUsers(usersResult.data)
  }
  useEffect(() => { load().catch(() => {}) }, [search, status])

  async function save(event) {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const payload = Object.fromEntries(form.entries())
    const attachment = payload.attachment
    delete payload.attachment
    if (!payload.assignedTo) payload.assignedTo = null
    try {
      const { data: savedTask } = editing?._id
        ? await api.patch(`/tasks/${editing._id}`, payload)
        : await api.post('/tasks', payload)
      if (attachment?.size) await upload(savedTask._id, attachment)
      setEditing(null)
      setSummary('')
      load()
    } catch (err) { alert(err.response?.data?.message || 'Unable to save task') }
  }

  async function summarize(description) {
    if (!description) return
    try {
      const { data } = await api.post('/ai/summarize', { description })
      setSummary(data.summary)
    } catch (err) { setSummary(err.response?.data?.message || 'AI summary unavailable') }
  }

  async function remove(task) {
    if (!confirm(`Delete "${task.title}"?`)) return
    await api.delete(`/tasks/${task._id}`)
    load()
  }

  async function upload(taskId, file) {
    if (!file) return
    const form = new FormData()
    form.append('file', file)
    await api.post(`/uploads/${taskId}`, form)
    load()
  }

  return (
    <div className="page task-page">
      <div className="task-workspace">
        <section className="task-board">
          <div className="board-heading">
            <h1>Tasks</h1>
            <button className="primary" onClick={() => { setEditing({}); setSummary('') }}>+ New Task</button>
          </div>
          <div className="board-toolbar">
            <div className="filter-pills">
              {[['', 'All'], ['Pending', 'To do'], ['In Progress', 'Doing'], ['Completed', 'Done']].map(([value, label]) => (
                <button key={label} className={status === value ? 'selected' : ''} onClick={() => setStatus(value)}>{label}</button>
              ))}
            </div>
            <div className="board-search"><span>⌕</span><input placeholder="Search tasks..." value={search} onChange={(event) => setSearch(event.target.value)} /></div>
          </div>
          {tasks.length ? (
            <div className="task-grid">
              {tasks.map((task) => (
                <button className="task-card" key={task._id} onClick={() => navigate(`/tasks/${task._id}`)}>
                  <strong>{task.title}</strong>
                  <p>{task.description || 'No description added yet.'}</p>
                  <div className="task-card-tags"><Priority value={task.priority} /><span className={`status ${task.status?.replaceAll(' ', '-').toLowerCase()}`}>{task.status}</span></div>
                  <small>Due {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'No due date'}</small>
                </button>
              ))}
            </div>
          ) : <div className="empty-state">No tasks found. Create your first task to get started.</div>}
        </section>
        <aside className="activity-feed">
          <h2>Activity feed</h2>
          {tasks.slice(0, 7).map((task) => (
            <button className="activity-item" key={task._id} onClick={() => navigate(`/tasks/${task._id}`)}>
              <span className="activity-avatar">{task.createdBy?.name?.[0] || 'P'}</span>
              <span><strong>{task.createdBy?.name || 'Team member'}</strong><small>{task.status === 'Completed' ? 'completed' : 'updated'} “{task.title}”</small><time>{new Date(task.updatedAt || task.createdAt).toLocaleDateString()}</time></span>
            </button>
          ))}
          {!tasks.length && <p className="feed-empty">New task activity will show up here.</p>}
        </aside>
      </div>
      {editing && (
        <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setEditing(null)}>
          <form className="modal" onSubmit={save}>
            <div className="panel-header"><div><span className="eyebrow">{editing._id ? 'Update task' : 'Create task'}</span><h2>{editing.title || 'New Task'}</h2></div><button type="button" className="close" onClick={() => setEditing(null)}>×</button></div>
            <label>Title<input name="title" defaultValue={editing.title || ''} minLength={3} maxLength={120} required /></label>
            <label>Description<textarea name="description" defaultValue={editing.description || ''} rows={4} /></label>
            <div className="form-grid">
              <label>Priority<select name="priority" defaultValue={editing.priority || 'Medium'}><option>Low</option><option>Medium</option><option>High</option></select></label>
              <label>Status<select name="status" defaultValue={editing.status || 'Pending'}><option>Pending</option><option>In Progress</option><option>Completed</option></select></label>
              <label>Due date<input name="dueDate" type="date" defaultValue={editing.dueDate ? editing.dueDate.slice(0, 10) : ''} /></label>
              {user.role === 'Admin' && <label>Assignee<select name="assignedTo" defaultValue={editing.assignedTo?._id || ''}><option value="">Unassigned</option>{users.map((member) => <option key={member._id} value={member._id}>{member.name}</option>)}</select></label>}
            </div>
            <button type="button" className="secondary ai-button" onClick={(event) => {
              const description = event.currentTarget.form.elements.description.value
              summarize(description)
            }}>✦ Generate AI summary</button>
            {summary && <div className="ai-summary">{summary}</div>}
            <label>Attachment<input name="attachment" type="file" accept=".jpg,.jpeg,.png,.pdf" /></label>
            <div className="modal-actions">
              {editing._id && user.role === 'Admin' && <button type="button" className="danger" onClick={() => remove(editing)}>Delete</button>}
              <button type="submit" className="primary">{editing._id ? 'Save changes' : 'Create task'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

function TaskDetail() {
  const { taskId } = useParams()
  const navigate = useNavigate()
  const [task, setTask] = useState(null)
  const [summary, setSummary] = useState('')
  const [error, setError] = useState('')
  const [summarizing, setSummarizing] = useState(false)

  useEffect(() => {
    api.get(`/tasks/${taskId}`).then(({ data }) => setTask(data)).catch((err) => setError(err.response?.data?.message || 'Unable to load task'))
  }, [taskId])

  async function summarize() {
    setSummarizing(true)
    try {
      const { data } = await api.post('/ai/summarize', { description: task.description })
      setSummary(data.summary)
    } catch (err) {
      setSummary(err.response?.data?.message || 'Unable to generate a summary')
    } finally {
      setSummarizing(false)
    }
  }

  async function upload(file) {
    if (!file) return
    const form = new FormData()
    form.append('file', file)
    try {
      await api.post(`/uploads/${taskId}`, form)
      const { data } = await api.get(`/tasks/${taskId}`)
      setTask(data)
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to upload attachment')
    }
  }

  if (error) return <div className="page"><div className="alert">{error}</div><button className="secondary back-button" onClick={() => navigate('/tasks')}>Back to tasks</button></div>
  if (!task) return <div className="page"><div className="empty-state">Loading task...</div></div>

  return (
    <div className="page task-detail-page">
      <button className="back-button" onClick={() => navigate('/tasks')}>← Back to tasks</button>
      <div className="detail-layout">
        <article className="detail-main panel">
          <span className="eyebrow">Task details</span>
          <h1>{task.title}</h1>
          <div className="detail-tags"><Priority value={task.priority} /><span className={`status ${task.status?.replaceAll(' ', '-').toLowerCase()}`}>{task.status}</span></div>
          <div className="detail-description">{task.description || 'No description has been added.'}</div>
          <h2>Attachments</h2>
          {task.attachment?.url ? (
            <a className="attachment-link" href={task.attachment.url} target="_blank" rel="noreferrer">↗ {task.attachment.name || 'Open attachment'}</a>
          ) : <p className="feed-empty">No attachments yet.</p>}
          <label className="upload-drop">Upload a JPG, PNG, or PDF (max 5 MB)<input type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={(event) => upload(event.target.files[0])} /></label>
        </article>
        <aside className="detail-side">
          <section className="panel ai-panel">
            <span className="eyebrow">AI summary</span>
            <h2>Task summary</h2>
            <button className="primary" disabled={!task.description || summarizing} onClick={summarize}>{summarizing ? 'Summarizing…' : '✦ Summarise'}</button>
            {summary && <p className="ai-summary">{summary}</p>}
          </section>
          <section className="panel task-meta">
            <h2>Task information</h2>
            <p><span>Assigned to</span><strong>{task.assignedTo?.name || 'Unassigned'}</strong></p>
            <p><span>Created by</span><strong>{task.createdBy?.name || '—'}</strong></p>
            <p><span>Due date</span><strong>{task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'No due date'}</strong></p>
          </section>
        </aside>
      </div>
    </div>
  )
}

function Users() {
  const [users, setUsers] = useState([])
  useEffect(() => { api.get('/users').then(({ data }) => setUsers(data)).catch(() => {}) }, [])
  async function updateUser(id, changes) {
    const { data } = await api.patch(`/users/${id}`, changes)
    setUsers((items) => items.map((item) => item._id === id ? data : item))
  }
  return (
    <div className="page"><section className="panel"><div className="panel-header"><div><span className="eyebrow">Administration</span><h2>Team members</h2></div></div>
      <div className="table-wrap"><table><thead><tr><th>Member</th><th>Role</th><th>Status</th><th>Action</th></tr></thead><tbody>
        {users.map((member) => <tr key={member._id}><td><strong>{member.name}</strong><small>{member.email}</small></td><td>{member.role}</td><td><span className={member.active ? 'status Completed' : 'status Pending'}>{member.active ? 'Active' : 'Inactive'}</span></td><td className="action-row"><select value={member.role} onChange={(e) => updateUser(member._id, { role: e.target.value })}><option>Member</option><option>Admin</option></select><button className="text-button" onClick={() => updateUser(member._id, { active: !member.active })}>{member.active ? 'Deactivate' : 'Activate'}</button></td></tr>)}
      </tbody></table></div>
    </section></div>
  )
}

function Chat({ user }) {
  const [users, setUsers] = useState([])
  const [recipient, setRecipient] = useState('')
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  useEffect(() => { api.get('/users').then(({ data }) => setUsers(data.filter((item) => item._id !== user.id))).catch(() => {}) }, [user.id])
  useEffect(() => { if (recipient) api.get(`/messages/${recipient}`).then(({ data }) => setMessages(data)).catch(() => {}) }, [recipient])

  useEffect(() => {
    const socket = io({ withCredentials: true })
    socket.on('chat:message', (message) => setMessages((items) => [...items, message]))
    return () => socket.disconnect()
  }, [])

  async function send(event) {
    event.preventDefault()
    if (!recipient || !text.trim()) return
    const { data } = await api.post('/messages', { recipient, text })
    setMessages((items) => [...items, data])
    setText('')
  }

  return (
    <div className="page"><section className="chat-layout"><aside className="chat-users"><h2>Messages</h2>{users.map((member) => <button key={member._id} className={recipient === member._id ? 'active' : ''} onClick={() => setRecipient(member._id)}><b>{member.name[0]}</b><span><strong>{member.name}</strong><small>{member.role}</small></span></button>)}</aside>
      <div className="chat-panel"><div className="chat-header"><strong>{users.find((item) => item._id === recipient)?.name || 'Select a teammate'}</strong></div><div className="messages">{messages.map((message) => <div key={message._id} className={String(message.sender?._id || message.sender) === String(user.id) ? 'message own' : 'message'}>{message.text}</div>)}</div><form className="message-form" onSubmit={send}><input placeholder="Write a message..." value={text} onChange={(e) => setText(e.target.value)} /><button className="primary">Send</button></form></div>
    </section></div>
  )
}

function Profile({ user }) {
  return (
    <div className="page"><section className="panel profile-card"><div className="profile-avatar">{user.name?.[0]}</div><div><span className="eyebrow">Your account</span><h2>{user.name}</h2><p>{user.email}</p><span className="role-badge">{user.role}</span></div></section></div>
  )
}

function App() {
  const [user, setUser] = useState(null)
  const [checking, setChecking] = useState(true)
  useEffect(() => { api.get('/auth/me').then(({ data }) => setUser(data)).catch(() => setUser(null)).finally(() => setChecking(false)) }, [])
  if (checking) return <div className="loading">Loading PulseWorks...</div>
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/auth" element={user ? <Navigate to="/" /> : <AuthPage onLogin={setUser} />} />
        <Route path="/*" element={user ? <Shell user={user} setUser={setUser} /> : <Navigate to="/auth" />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
