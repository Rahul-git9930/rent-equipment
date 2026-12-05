import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api.js';

export default function MarketplaceSellerPage() {
  const [state, setState] = useState({ loading: true, error: '', items: [] });
  async function load() { try { const { data } = await api.get('/equipment/mine'); setState({ loading: false, error: '', items: data.items.filter((item) => ['sale', 'both'].includes(item.listingType)) }); } catch (error) { setState({ loading: false, error: error.response?.data?.message || 'Unable to load sale listings.', items: [] }); } }
  useEffect(() => { load(); }, []);
  async function updateStatus(id, saleStatus) { try { await api.patch(`/marketplace/equipment/${id}/status`, { saleStatus }); await load(); } catch (error) { setState({ ...state, error: error.response?.data?.message || 'Unable to update sale status.' }); } }
  if (state.loading) return <main className="loading-shell">Loading sale listings...</main>;
  return <main className="manage-shell"><header className="browse-header"><div><p className="eyebrow">Krushihub / Seller workspace</p><h1>Your sale listings.</h1><p className="lede">Keep availability accurate for interested buyers.</p></div><div className="profile-actions"><Link className="secondary-button" to="/marketplace">Marketplace</Link><Link className="primary-button compact-button" to="/marketplace/sell">Add listing</Link></div></header>{state.error && <p className="form-message form-error">{state.error}</p>}{state.items.length ? <div className="owner-list">{state.items.map((item) => <div className="owner-row" key={item._id}><div><strong>{item.name}</strong><p>₹{item.salePrice?.toLocaleString('en-IN')} · {item.location.district} · {item.saleStatus}</p></div><div className="profile-actions">{item.saleStatus === 'available' ? <button className="danger-button" onClick={() => updateStatus(item._id, 'sold')}>Mark sold</button> : <button className="secondary-button" onClick={() => updateStatus(item._id, 'available')}>Relist</button>}</div></div>)}</div> : <section className="empty-panel"><h2>No sale listings yet.</h2><Link className="primary-button compact-button" to="/marketplace/sell">List equipment for sale</Link></section>}</main>;
}
