import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import api from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';

const categories = ['tractor', 'harvester', 'tillage', 'planting', 'sprayer', 'water_pump', 'trailer', 'other'];
const conditions = ['new', 'excellent', 'good', 'fair'];

function EquipmentCard({ equipment }) {
  return <Link className="equipment-card" to={`/equipment/${equipment._id}`}><div className="equipment-image">{equipment.images?.[0] ? <img src={equipment.images[0]} alt={equipment.name} /> : <span>No image</span>}</div><div className="equipment-card-body"><span className="panel-label">{equipment.category.replace('_', ' ')}</span><h2>{equipment.name}</h2><p>{equipment.location.district}, {equipment.location.state}</p><strong>₹{equipment.rentalRates.daily.toLocaleString('en-IN')} / day</strong></div></Link>;
}

export function EquipmentBrowsePage() {
  const { translate } = useLanguage();
  const [state, setState] = useState({ loading: true, error: '', items: [], pagination: { page: 1, pages: 1, total: 0 } });
  const [searchParams] = useSearchParams();
  const initialSearch = searchParams.get('search') || '';
  const [filters, setFilters] = useState({ search: initialSearch, category: '', district: '', state: '', condition: '', minDaily: '', maxDaily: '', sort: 'newest', page: 1 });
  useEffect(() => {
    const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== '').map(([key, value]) => [key, String(value)]));
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setState((current) => ({ ...current, loading: true, error: '' }));
      fetch(`/api/equipment?${params}`, { signal: controller.signal })
        .then(async (response) => {
          const data = await response.json();
          if (!response.ok) throw new Error(data.message || 'Unable to load equipment.');
          setState({ loading: false, error: '', items: data.items, pagination: data.pagination });
        })
        .catch((error) => {
          if (error.name !== 'AbortError') setState({ loading: false, error: error.message || 'Unable to load equipment.', items: [], pagination: { page: 1, pages: 1, total: 0 } });
        });
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [filters]);
  function updateFilter(event) { setFilters({ ...filters, [event.target.name]: event.target.value, page: 1 }); }
  function resetFilters() { setFilters({ search: '', category: '', district: '', state: '', condition: '', minDaily: '', maxDaily: '', sort: 'newest', page: 1 }); }
  return <main className="browse-shell"><header className="browse-header"><div><p className="eyebrow">Krushihub / Equipment</p><h1>Find the right machine.</h1><p className="lede">Search active rental listings by machine, location, condition, and price.</p></div><Link className="secondary-button" to="/dashboard">Dashboard</Link></header><form className="filter-bar advanced-filter-bar" onSubmit={(event) => event.preventDefault()}><input className="search-input" name="search" placeholder="Search tractor, brand, or model" value={filters.search} onChange={updateFilter} /><select name="category" value={filters.category} onChange={updateFilter}><option value="">All categories</option>{categories.map((category) => <option key={category} value={category}>{category.replace('_', ' ')}</option>)}</select><input name="district" placeholder="District" value={filters.district} onChange={updateFilter} /><input name="state" placeholder="State" value={filters.state} onChange={updateFilter} /><select name="condition" value={filters.condition} onChange={updateFilter}><option value="">Any condition</option>{conditions.map((condition) => <option key={condition} value={condition}>{condition}</option>)}</select><input name="minDaily" type="number" min="0" placeholder="Min ₹/day" value={filters.minDaily} onChange={updateFilter} /><input name="maxDaily" type="number" min="0" placeholder="Max ₹/day" value={filters.maxDaily} onChange={updateFilter} /><select name="sort" value={filters.sort} onChange={updateFilter}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option></select><button className="secondary-button" type="button" onClick={resetFilters}>Reset</button></form>{state.loading && <p>Loading listings...</p>}{state.error && <p className="form-message form-error">{state.error}</p>}{!state.loading && !state.error && <><p className="result-count">{translate(state.pagination.total === 1 ? 'Found {count} listing' : 'Found {count} listings', { count: state.pagination.total })}</p><div className="equipment-grid">{state.items.length ? state.items.map((equipment) => <EquipmentCard key={equipment._id} equipment={equipment} />) : <p>No active equipment listings match these filters.</p>}</div>{state.pagination.pages > 1 && <div className="pagination"><button className="secondary-button" disabled={state.pagination.page <= 1} onClick={() => setFilters({ ...filters, page: filters.page - 1 })}>Previous</button><span>Page {state.pagination.page} of {state.pagination.pages}</span><button className="secondary-button" disabled={state.pagination.page >= state.pagination.pages} onClick={() => setFilters({ ...filters, page: filters.page + 1 })}>Next</button></div>}</>}</main>;
}

function BookingRequest({ equipment }) {
  const { user } = useAuth();
  const [form, setForm] = useState({ startDate: '', endDate: '', notes: '' });
  const [state, setState] = useState({ busy: false, error: '', success: '' });
  async function submit(event) { event.preventDefault(); setState({ busy: true, error: '', success: '' }); try { await api.post('/bookings', { equipmentId: equipment._id, ...form }); setState({ busy: false, error: '', success: 'Booking request sent.' }); setForm({ startDate: '', endDate: '', notes: '' }); } catch (error) { setState({ busy: false, error: error.response?.data?.message || 'Unable to send booking request.', success: '' }); } }
  if (user?.role !== 'farmer') return null;
  return <section className="booking-request"><p className="panel-label">Request rental</p><h2>Choose your dates.</h2>{state.error && <p className="form-message form-error">{state.error}</p>}{state.success && <p className="form-message form-success">{state.success}</p>}<form onSubmit={submit}><div className="form-grid"><label className="field"><span>Start date</span><input type="date" value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} required /></label><label className="field"><span>End date</span><input type="date" value={form.endDate} onChange={(event) => setForm({ ...form, endDate: event.target.value })} required /></label></div><label className="field"><span>Notes for owner</span><textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} maxLength="500" /></label><p className="booking-note">Final rental amount is calculated by the server from the listing's daily rate and confirmed dates.</p><button className="primary-button" disabled={state.busy}>{state.busy ? 'Sending...' : 'Request booking'}</button></form></section>;
}

export function EquipmentDetailPage() {
  const { id } = useParams();
  const [state, setState] = useState({ loading: true, error: '', equipment: null });
  useEffect(() => { api.get(`/equipment/${id}`).then(({ data }) => setState({ loading: false, error: '', equipment: data.equipment })).catch((error) => setState({ loading: false, error: error.response?.data?.message || 'Unable to load listing.', equipment: null })); }, [id]);
  if (state.loading) return <main className="loading-shell">Loading listing...</main>;
  if (state.error) return <main className="loading-shell"><p className="form-message form-error">{state.error}</p></main>;
  const { equipment } = state;
  return <main className="detail-shell"><Link className="back-link" to="/equipment">Back to equipment</Link><div className="detail-layout"><div className="detail-image">{equipment.images?.[0] ? <img src={equipment.images[0]} alt={equipment.name} /> : <span>No image uploaded</span>}</div><section><p className="eyebrow">{equipment.category.replace('_', ' ')}</p><h1>{equipment.name}</h1><p className="lede">{equipment.description}</p><div className="detail-facts"><span><b>Daily rate</b>₹{equipment.rentalRates.daily.toLocaleString('en-IN')}</span><span><b>Condition</b>{equipment.condition}</span><span><b>Location</b>{equipment.location.district}, {equipment.location.state}</span><span><b>Owner</b>{equipment.owner?.fullName || 'Equipment owner'}</span></div><BookingRequest equipment={equipment} /></section></div></main>;
}

function EquipmentForm({ existing, onSaved }) {
  const [form, setForm] = useState(existing ? { ...existing, location: { ...existing.location }, rentalRates: { ...existing.rentalRates } } : { name: '', category: 'tractor', brand: '', model: '', manufacturingYear: '', description: '', location: { district: '', state: '', pinCode: '' }, rentalRates: { hourly: '', daily: '', monthly: '' }, listingType: 'rental', salePrice: '', saleStatus: 'available', securityDeposit: '', condition: 'good', availability: true });
  const [files, setFiles] = useState([]);
  const [state, setState] = useState({ busy: false, error: '' });
  const update = (event) => setForm({ ...form, [event.target.name]: event.target.value });
  const updateNested = (group, event) => setForm({ ...form, [group]: { ...form[group], [event.target.name]: event.target.value } });
  async function submit(event) { event.preventDefault(); setState({ busy: true, error: '' }); const data = new FormData(); Object.entries(form).forEach(([key, value]) => { if (key === 'location' || key === 'rentalRates') data.append(key, JSON.stringify(value)); else if (value !== undefined && value !== null) data.append(key, value); }); files.forEach((file) => data.append('images', file)); try { await (existing ? api.patch(`/equipment/${existing._id}`, data) : api.post('/equipment', data)); onSaved(); } catch (error) { setState({ busy: false, error: error.response?.data?.message || 'Unable to save equipment.' }); } }
  return <form className="equipment-form" onSubmit={submit}>{state.error && <p className="form-message form-error">{state.error}</p>}<div className="form-grid"><label className="field"><span>Name</span><input name="name" value={form.name} onChange={update} required /></label><label className="field"><span>Category</span><select name="category" value={form.category} onChange={update}>{categories.map((category) => <option key={category} value={category}>{category.replace('_', ' ')}</option>)}</select></label><label className="field"><span>Brand</span><input name="brand" value={form.brand || ''} onChange={update} /></label><label className="field"><span>Model</span><input name="model" value={form.model || ''} onChange={update} /></label></div><label className="field"><span>Description</span><textarea name="description" value={form.description} onChange={update} minLength="20" required /></label><div className="form-grid"><label className="field"><span>District</span><input name="district" value={form.location.district} onChange={(event) => updateNested('location', event)} required /></label><label className="field"><span>State</span><input name="state" value={form.location.state} onChange={(event) => updateNested('location', event)} required /></label><label className="field"><span>PIN code</span><input name="pinCode" value={form.location.pinCode} onChange={(event) => updateNested('location', event)} required /></label><label className="field"><span>Condition</span><select name="condition" value={form.condition} onChange={update}>{conditions.map((condition) => <option key={condition} value={condition}>{condition}</option>)}</select></label></div><div className="form-grid"><label className="field"><span>Daily rate (INR)</span><input name="daily" type="number" min="0" value={form.rentalRates.daily} onChange={(event) => updateNested('rentalRates', event)} required /></label><label className="field"><span>Hourly rate (INR)</span><input name="hourly" type="number" min="0" value={form.rentalRates.hourly} onChange={(event) => updateNested('rentalRates', event)} /></label><label className="field"><span>Monthly rate (INR)</span><input name="monthly" type="number" min="0" value={form.rentalRates.monthly} onChange={(event) => updateNested('rentalRates', event)} /></label><label className="field"><span>Security deposit (INR)</span><input name="securityDeposit" type="number" min="0" value={form.securityDeposit} onChange={update} /></label></div><label className="field"><span>Images (JPEG, PNG, or WebP; up to 6)</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => setFiles([...event.target.files])} /></label><button className="primary-button" disabled={state.busy}>{state.busy ? 'Saving...' : existing ? 'Update listing' : 'Publish listing'}</button></form>;
}

export function EquipmentManagePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [state, setState] = useState({ loading: true, error: '', items: [], editing: null });
  async function load() { try { const { data } = await api.get('/equipment/mine'); setState({ loading: false, error: '', items: data.items, editing: null }); } catch (error) { setState({ loading: false, error: error.response?.data?.message || 'Unable to load your listings.', items: [], editing: null }); } }
  useEffect(() => { if (user?.role === 'equipment_owner') load(); else setState({ loading: false, error: 'Only equipment owners can manage listings.', items: [], editing: null }); }, [user]);
  async function remove(id) { if (!window.confirm('Delete this equipment listing?')) return; try { await api.delete(`/equipment/${id}`); await load(); } catch (error) { setState({ ...state, error: error.response?.data?.message || 'Unable to delete listing.' }); } }
  if (state.loading) return <main className="loading-shell">Loading your equipment...</main>;
  if (state.error && !state.items.length) return <main className="loading-shell"><p className="form-message form-error">{state.error}</p></main>;
  if (state.editing || state.editing === 'new') return <main className="manage-shell"><Link className="back-link" to="/equipment/manage">Back to listings</Link><h1>{state.editing === 'new' ? 'Add equipment' : 'Edit equipment'}</h1><EquipmentForm existing={state.editing === 'new' ? null : state.editing} onSaved={load} /></main>;
  return <main className="manage-shell"><header className="browse-header"><div><p className="eyebrow">Krushihub / Owner workspace</p><h1>Your equipment.</h1></div><div className="profile-actions"><Link className="secondary-button" to="/dashboard">Dashboard</Link><button className="primary-button compact-button" onClick={() => setState({ ...state, editing: 'new' })}>Add equipment</button></div></header>{state.items.length ? <div className="owner-list">{state.items.map((equipment) => <div className="owner-row" key={equipment._id}><div><strong>{equipment.name}</strong><p>{equipment.category} · ₹{equipment.rentalRates.daily.toLocaleString('en-IN')} / day · {equipment.location.district}</p></div><div className="profile-actions"><button className="secondary-button" onClick={() => setState({ ...state, editing: equipment })}>Edit</button><button className="danger-button" onClick={() => remove(equipment._id)}>Delete</button></div></div>)}</div> : <section className="empty-panel"><h2>No equipment listed yet.</h2><p>Add your first machine to make it available to nearby farmers.</p><button className="primary-button compact-button" onClick={() => setState({ ...state, editing: 'new' })}>Add equipment</button></section>}</main>;
}
