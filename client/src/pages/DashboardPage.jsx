import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api.js';
import { notificationPath } from '../lib/notificationPath.js';
import { useAuth } from '../context/AuthContext.jsx';

function Metric({ label, value }) {
  return <div className="metric"><span>{label}</span><strong>{value}</strong></div>;
}

const roleNames = { farmer: 'Farmer', equipment_owner: 'Equipment owner', labour_worker: 'Labour worker', admin: 'Administrator' };

const workKinds = [
  ['update', 'Work update'],
  ['worker_request', 'Need workers'],
  ['equipment_request', 'Need equipment']
];

function WorkUpdatesHub() {
  const { user } = useAuth();
  const [workPosts, setWorkPosts] = useState([]);
  const [form, setForm] = useState({ kind: 'update', title: '', details: '', location: '', neededBy: '' });
  const [state, setState] = useState({ busy: false, error: '', message: '' });

  async function loadWorkPosts() {
    try {
      const postsResult = await api.get('/work-updates');
      setWorkPosts(postsResult.data.workPosts);
      setState((current) => ({ ...current, error: '' }));
    } catch (error) {
      setState((current) => ({ ...current, error: error.response?.data?.message || 'Unable to load work updates.' }));
    }
  }

  useEffect(() => {
    loadWorkPosts();
    const timer = window.setInterval(loadWorkPosts, 60000);
    return () => window.clearInterval(timer);
  }, []);

  async function submit(event) {
    event.preventDefault();
    setState({ busy: true, error: '', message: '' });
    try {
      await api.post('/work-updates', { ...form, location: form.location || undefined, neededBy: form.neededBy || undefined });
      setForm({ kind: 'update', title: '', details: '', location: '', neededBy: '' });
      setState({ busy: false, error: '', message: 'Posted. Relevant users will see a notification.' });
      await loadWorkPosts();
    } catch (error) {
      setState({ busy: false, error: error.response?.data?.message || 'Unable to post this update.', message: '' });
    }
  }

  async function closePost(post) {
    try {
      await api.patch(`/work-updates/${post._id}/close`);
      await loadWorkPosts();
    } catch (error) {
      setState((current) => ({ ...current, error: error.response?.data?.message || 'Unable to close this post.' }));
    }
  }

  const label = (kind) => workKinds.find(([value]) => value === kind)?.[1] || 'Work update';

  return <section className="dashboard-section work-hub">
    <p className="panel-label">Work board</p>
    <h2>Share work and find help</h2>
    {state.error && <p className="form-message form-error">{state.error}</p>}
    {state.message && <p className="form-message form-success">{state.message}</p>}
    <form className="work-post-form" onSubmit={submit}>
        <h3>Post an update or request</h3>
        <label className="field"><span>Post type</span><select value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value })}>{workKinds.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>
        <label className="field"><span>Title</span><input required minLength="3" maxLength="120" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder={form.kind === 'worker_request' ? 'e.g. Need 4 workers for harvest' : form.kind === 'equipment_request' ? 'e.g. Need a tractor for field preparation' : 'e.g. Started harvesting our wheat crop'} /></label>
        <label className="field"><span>Details</span><textarea required minLength="10" maxLength="1500" value={form.details} onChange={(event) => setForm({ ...form, details: event.target.value })} placeholder="Share the work details, timing, or requirements…" /></label>
        <div className="work-post-fields"><label className="field"><span>Location</span><input maxLength="160" value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="Village, district" /></label><label className="field"><span>Needed by</span><input type="date" value={form.neededBy} onChange={(event) => setForm({ ...form, neededBy: event.target.value })} /></label></div>
        <button className="primary-button compact-button" disabled={state.busy}>{state.busy ? 'Posting…' : 'Post to work board'}</button>
    </form>
    <div className="work-board" id="work-board"><div className="work-section-heading"><h3>Recent work posts</h3><button type="button" className="text-button" onClick={loadWorkPosts}>Refresh</button></div>
      {workPosts.map((post) => <article className="work-post-card" key={post._id}><div className="work-section-heading"><span className="status-chip">{label(post.kind)}</span><span className={`status-chip${post.status === 'open' ? ' verified' : ''}`}>{post.status}</span></div><h4>{post.title}</h4><p>{post.details}</p><small>{post.author?.fullName} · {roleNames[post.author?.role] || 'Member'}{post.location ? ` · ${post.location}` : ''}{post.neededBy ? ` · Needed by ${new Date(post.neededBy).toLocaleDateString()}` : ''} · {new Date(post.createdAt).toLocaleString()}</small>{post.status === 'open' && (post.author?._id === user?.id || user?.role === 'admin') && <button type="button" className="text-button" onClick={() => closePost(post)}>Close post</button>}</article>)}
      {!workPosts.length && <p className="work-muted">No work posts yet. Share an update or make the first request.</p>}
    </div>
  </section>;
}

function DashboardNotifications() {
  const [notifications, setNotifications] = useState([]);
  const [state, setState] = useState({ loading: true, error: '' });

  async function loadNotifications() {
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data.notifications);
      setState({ loading: false, error: '' });
    } catch (error) {
      setState({ loading: false, error: error.response?.data?.message || 'Unable to load notifications.' });
    }
  }

  useEffect(() => {
    loadNotifications();
    const refresh = () => {
      if (document.visibilityState === 'visible') loadNotifications();
    };
    const timer = window.setInterval(loadNotifications, 15000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  async function markRead(notification) {
    if (notification.readAt) return;
    try {
      const { data } = await api.patch(`/notifications/${notification._id}/read`);
      setNotifications((items) => items.map((item) => item._id === notification._id ? data.notification : item));
      setState((current) => ({ ...current, error: '' }));
    } catch (error) {
      setState((current) => ({ ...current, error: error.response?.data?.message || 'Unable to update notification.' }));
    }
  }

  async function markAllRead() {
    try {
      await api.patch('/notifications/read-all');
      const readAt = new Date().toISOString();
      setNotifications((items) => items.map((item) => item.readAt ? item : { ...item, readAt }));
      setState((current) => ({ ...current, error: '' }));
    } catch (error) {
      setState((current) => ({ ...current, error: error.response?.data?.message || 'Unable to update notifications.' }));
    }
  }

  const unreadCount = notifications.filter((item) => !item.readAt).length;

  return <section className="dashboard-section work-hub">
    <div className="work-section-heading">
      <div><p className="panel-label">Notifications</p><h2>Recent alerts</h2></div>
      <div className="profile-actions">
        <span className="status-chip">{unreadCount} unread</span>
        <button type="button" className="text-button" onClick={loadNotifications}>Refresh</button>
        {unreadCount > 0 && <button type="button" className="text-button" onClick={markAllRead}>Mark all read</button>}
      </div>
    </div>
    {state.error && <p className="form-message form-error" role="alert">{state.error}</p>}
    {state.loading && <p className="work-muted" role="status">Loading notifications...</p>}
    {!state.loading && !state.error && !notifications.length && <p className="work-muted">You’re all caught up.</p>}
    {!!notifications.length && <div className="work-notifications">
      {notifications.slice(0, 10).map((item) => <article className={`work-notification${item.readAt ? '' : ' unread'}`} key={item._id}>
        <div><Link to={notificationPath(item)} onClick={() => markRead(item)}><strong>{item.message}</strong></Link><small>{new Date(item.createdAt).toLocaleString()}</small></div>
        {!item.readAt && <button type="button" className="text-button" onClick={() => markRead(item)}>Mark read</button>}
      </article>)}
    </div>}
  </section>;
}

function UserDashboard({ overview }) {
  const { account } = overview;
  const roleName = roleNames[account.role] || 'Member';
  const greeting = account.role === 'labour_worker' ? 'Your work hub is ready.' : 'Your Krushihub workspace is ready.';
  const quickLinks = account.role === 'equipment_owner'
    ? [['Manage equipment', '/equipment/manage'], ['Booking requests', '/bookings'], ['Sale listings', '/marketplace/manage']]
    : account.role === 'labour_worker'
      ? [['Community events', '/community?tab=Events'], ['Government schemes', '/community?tab=Schemes'], ['Farm hub', '/community']]
      : [['Rent equipment', '/equipment'], ['Browse produce', '/community?tab=Produce'], ['Track orders', '/community?tab=My%20orders']];
  return <><header className="dashboard-header"><div><p className="eyebrow">Krushihub / {roleName}</p><h1>Good to see you, {account.fullName.split(' ')[0]}.</h1><p className="lede">{greeting}</p></div><Link className="secondary-button" to="/profile">View profile</Link></header><section className="metric-grid"><Metric label="Profile completion" value={`${account.profileCompletion}%`} /><Metric label="Email status" value={account.isEmailVerified ? 'Verified' : 'Pending'} /><Metric label="Account status" value={account.isActive ? 'Active' : 'Blocked'} /></section><section className="dashboard-section"><p className="panel-label">Quick access</p><h2>Your workspace options</h2><div className="dashboard-quicklinks">{quickLinks.map(([label, to]) => <Link className="dashboard-quicklink" key={to} to={to}><span>{label}</span><b aria-hidden="true">→</b></Link>)}</div></section><DashboardNotifications /><WorkUpdatesHub /><section className="dashboard-section"><p className="panel-label">Account</p><div className="module-list"><div className="module-row"><div><strong>Verified email</strong><p>Your account can use role-based Krushihub services.</p></div><span className={`status-chip${account.isEmailVerified ? ' verified' : ''}`}>{account.isEmailVerified ? 'Verified' : 'Pending'}</span></div><div className="module-row"><div><strong>Account status</strong><p>Contact support if you think this status is incorrect.</p></div><span className={`status-chip${account.isActive ? ' verified' : ''}`}>{account.isActive ? 'Active' : 'Blocked'}</span></div></div></section></>;
}

function AdminDashboard({ overview }) {
  const { account, admin } = overview;
  return <><header className="dashboard-header"><div><p className="eyebrow">Krushihub / Administration</p><h1>Platform overview.</h1><p className="lede">Live account data from MongoDB, ready for operational controls.</p></div><Link className="secondary-button" to="/profile">Admin profile</Link></header><section className="metric-grid admin-metrics"><Metric label="Total users" value={admin.metrics.totalUsers} /><Metric label="Farmers" value={admin.metrics.farmers} /><Metric label="Equipment owners" value={admin.metrics.equipmentOwners} /><Metric label="Verified users" value={admin.metrics.verifiedUsers} /></section><DashboardNotifications /><WorkUpdatesHub /><section className="dashboard-section"><p className="panel-label">Recent accounts</p><h2>Latest registrations</h2><div className="user-list">{admin.recentUsers.map((user) => <div className="module-row" key={user._id}><div><strong>{user.fullName}</strong><p>{user.email} · {user.role}</p></div><span className={user.isActive ? 'status-chip verified' : 'status-chip'}>{user.isActive ? 'Active' : 'Blocked'}</span></div>)}</div></section></>;
}

export default function DashboardPage() {
  const { logout } = useAuth();
  const [state, setState] = useState({ loading: true, error: '', overview: null });
  useEffect(() => { api.get('/dashboard/overview').then(({ data }) => setState({ loading: false, error: '', overview: data.overview })).catch((error) => { if (error.response?.status === 401) logout(); setState({ loading: false, error: error.response?.data?.message || 'Unable to load dashboard.', overview: null }); }); }, [logout]);
  if (state.loading) return <main className="loading-shell">Loading dashboard...</main>;
  if (state.error) return <main className="loading-shell"><p className="form-message form-error">{state.error}</p></main>;
  return <main className="dashboard-shell">{state.overview.account.role === 'admin' ? <AdminDashboard overview={state.overview} /> : <UserDashboard overview={state.overview} />}</main>;
}
