import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';

const ownerActions = { pending: [['accepted', 'Accept'], ['rejected', 'Reject']], accepted: [['confirmed', 'Confirm']], confirmed: [['ongoing', 'Start rental']], ongoing: [['completed', 'Confirm return']] };

function BookingCard({ booking, owner, onUpdated }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function update(status) {
    setBusy(true);
    setError('');
    try {
      await api.patch(`/bookings/${booking._id}/status`, { status });
      await onUpdated();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to update this booking.');
    } finally {
      setBusy(false);
    }
  }
  const actions = owner ? ownerActions[booking.status] || [] : ['pending', 'accepted', 'confirmed'].includes(booking.status) ? [['cancelled', 'Cancel']] : [];
  return <article className="booking-card"><div><p className="panel-label">{booking.status}</p><h2>{booking.equipment?.name || 'Equipment'}</h2><p>{new Date(booking.startDate).toLocaleDateString('en-IN')} to {new Date(booking.endDate).toLocaleDateString('en-IN')}</p><p>{owner ? `Farmer: ${booking.farmer?.fullName}` : `Owner: ${booking.owner?.fullName}`}</p>{error && <p className="form-message form-error" role="alert">{error}</p>}</div><div className="booking-summary"><strong>₹{Number(booking.totalAmount || 0).toLocaleString('en-IN')}</strong><small>{booking.durationDays} day rental</small>{!owner && ['accepted', 'confirmed'].includes(booking.status) && <Link className="primary-button compact-button" to={`/payments/${booking._id}`}>Pay securely</Link>}{actions.map(([status, label]) => <button key={status} className={status === 'rejected' || status === 'cancelled' ? 'danger-button' : 'secondary-button'} disabled={busy} onClick={() => update(status)}>{busy ? 'Updating...' : label}</button>)}</div></article>;
}

export default function BookingPage() {
  const { user } = useAuth();
  const [state, setState] = useState({ loading: true, error: '', bookings: [] });
  async function load() { try { const { data } = await api.get(user.role === 'equipment_owner' ? '/bookings/owner' : '/bookings/mine'); setState({ loading: false, error: '', bookings: data.bookings }); } catch (error) { setState({ loading: false, error: error.response?.data?.message || 'Unable to load bookings.', bookings: [] }); } }
  useEffect(() => { load(); }, [user.role]);
  if (state.loading) return <main className="loading-shell">Loading bookings...</main>;
  return <main className="booking-shell"><header className="browse-header"><div><p className="eyebrow">Krushihub / Rentals</p><h1>{user.role === 'equipment_owner' ? 'Booking requests.' : 'Your rentals.'}</h1><p className="lede">Track every request and status change from one place.</p></div><Link className="secondary-button" to="/dashboard">Dashboard</Link></header>{state.error && <p className="form-message form-error">{state.error}</p>}{!state.error && <div className="booking-list">{state.bookings.length ? state.bookings.map((booking) => <BookingCard key={booking._id} booking={booking} owner={user.role === 'equipment_owner'} onUpdated={load} />) : <section className="empty-panel"><h2>No bookings yet.</h2><p>{user.role === 'equipment_owner' ? 'Requests from farmers will appear here.' : 'Browse equipment to request your first rental.'}</p><Link className="primary-button compact-button" to="/equipment">Browse equipment</Link></section>}</div>}</main>;
}
