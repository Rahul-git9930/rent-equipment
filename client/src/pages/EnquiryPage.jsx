import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function EnquiryPage() {
  const { user } = useAuth();
  const [state, setState] = useState({ loading: true, error: '', enquiries: [] });
  async function load() { try { const { data } = await api.get(user.role === 'equipment_owner' ? '/marketplace/enquiries/seller' : '/marketplace/enquiries/mine'); setState({ loading: false, error: '', enquiries: data.enquiries }); } catch (error) { setState({ loading: false, error: error.response?.data?.message || 'Unable to load enquiries.', enquiries: [] }); } }
  useEffect(() => { load(); }, [user.role]);
  async function update(id, status) { try { await api.patch(`/marketplace/enquiries/${id}`, { status, sellerReply: 'Thank you for your enquiry. The seller will follow up with you.' }); await load(); } catch (error) { setState({ ...state, error: error.response?.data?.message || 'Unable to update enquiry.' }); } }
  if (state.loading) return <main className="loading-shell">Loading enquiries...</main>;
  return <main className="booking-shell"><header className="browse-header"><div><p className="eyebrow">Krushihub / Marketplace</p><h1>{user.role === 'equipment_owner' ? 'Purchase enquiries.' : 'Your enquiries.'}</h1><p className="lede">{user.role === 'equipment_owner' ? 'Respond to farmers interested in your sale listings.' : 'Track your conversations with equipment sellers.'}</p></div><Link className="secondary-button" to="/marketplace">Marketplace</Link></header>{state.error && <p className="form-message form-error">{state.error}</p>}{!state.error && <div className="booking-list">{state.enquiries.length ? state.enquiries.map((enquiry) => <article className="booking-card" key={enquiry._id}><div><p className="panel-label">{enquiry.status}</p><h2>{enquiry.equipment?.name || 'Equipment'}</h2><p>{enquiry.message}</p><p>{user.role === 'equipment_owner' ? `Buyer: ${enquiry.buyer?.fullName}` : `Seller: ${enquiry.seller?.fullName}`}</p>{enquiry.sellerReply && <p className="form-message form-success">{enquiry.sellerReply}</p>}</div>{user.role === 'equipment_owner' && <div className="booking-summary">{enquiry.status === 'pending' && <button className="secondary-button" onClick={() => update(enquiry._id, 'contacted')}>Mark contacted</button>}{enquiry.status !== 'closed' && <button className="danger-button" onClick={() => update(enquiry._id, 'closed')}>Close enquiry</button>}</div>}</article>) : <section className="empty-panel"><h2>No enquiries yet.</h2><Link className="primary-button compact-button" to="/marketplace">Browse marketplace</Link></section>}</div>}</main>;
}
