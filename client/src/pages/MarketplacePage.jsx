import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';

const categories = ['tractor', 'harvester', 'tillage', 'planting', 'sprayer', 'water_pump', 'trailer', 'other'];
const conditions = ['new', 'excellent', 'good', 'fair'];

function SaleCard({ item }) {
  return <Link className="equipment-card" to={`/marketplace/${item._id}`}><div className="equipment-image">{item.images?.[0] ? <img src={item.images[0]} alt={item.name} /> : <span>No image</span>}</div><div className="equipment-card-body"><span className="panel-label">For sale · {item.condition}</span><h2>{item.name}</h2><p>{item.location.district}, {item.location.state}</p><strong>₹{item.salePrice.toLocaleString('en-IN')}</strong></div></Link>;
}

export function MarketplaceBrowsePage() {
  const { translate } = useLanguage();
  const [filters, setFilters] = useState({ search: '', category: '', district: '', state: '', condition: '', minPrice: '', maxPrice: '', sort: 'newest', page: 1 });
  const [state, setState] = useState({ loading: true, error: '', items: [], pagination: { page: 1, pages: 1, total: 0 } });
  useEffect(() => {
    const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== '').map(([key, value]) => [key, String(value)]));
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setState((current) => ({ ...current, loading: true, error: '' }));
      fetch(`/api/marketplace/equipment?${params}`, { signal: controller.signal })
        .then(async (response) => {
          const data = await response.json();
          if (!response.ok) throw new Error(data.message || 'Unable to load marketplace listings.');
          setState({ loading: false, error: '', items: data.items, pagination: data.pagination });
        })
        .catch((error) => {
          if (error.name !== 'AbortError') setState({ loading: false, error: error.message || 'Unable to load marketplace listings.', items: [], pagination: { page: 1, pages: 1, total: 0 } });
        });
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [filters]);
  function update(event) { setFilters({ ...filters, [event.target.name]: event.target.value, page: 1 }); }
  return <main className="browse-shell"><header className="browse-header"><div><p className="eyebrow">Krushihub / Equipment marketplace</p><h1>Buy a machine with confidence.</h1><p className="lede">Browse available new and used agricultural equipment from verified owners.</p></div><Link className="secondary-button" to="/dashboard">Dashboard</Link></header><form className="filter-bar advanced-filter-bar" onSubmit={(event) => event.preventDefault()}><input className="search-input" name="search" placeholder="Search machine, brand, or model" value={filters.search} onChange={update} /><select name="category" value={filters.category} onChange={update}><option value="">All categories</option>{categories.map((category) => <option key={category} value={category}>{category.replace('_', ' ')}</option>)}</select><input name="district" placeholder="District" value={filters.district} onChange={update} /><input name="state" placeholder="State" value={filters.state} onChange={update} /><select name="condition" value={filters.condition} onChange={update}><option value="">Any condition</option>{conditions.map((condition) => <option key={condition} value={condition}>{condition}</option>)}</select><input name="minPrice" type="number" min="0" placeholder="Min price" value={filters.minPrice} onChange={update} /><input name="maxPrice" type="number" min="0" placeholder="Max price" value={filters.maxPrice} onChange={update} /><select name="sort" value={filters.sort} onChange={update}><option value="newest">Newest first</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option></select></form>{state.loading && <p>Loading marketplace...</p>}{state.error && <p className="form-message form-error">{state.error}</p>}{!state.loading && !state.error && <><p className="result-count">{translate(state.pagination.total === 1 ? 'Found {count} listing' : 'Found {count} listings', { count: state.pagination.total })}</p><div className="equipment-grid">{state.items.length ? state.items.map((item) => <SaleCard key={item._id} item={item} />) : <p>No available sale listings match these filters.</p>}</div>{state.pagination.pages > 1 && <div className="pagination"><button className="secondary-button" disabled={state.pagination.page <= 1} onClick={() => setFilters({ ...filters, page: filters.page - 1 })}>Previous</button><span>Page {state.pagination.page} of {state.pagination.pages}</span><button className="secondary-button" disabled={state.pagination.page >= state.pagination.pages} onClick={() => setFilters({ ...filters, page: filters.page + 1 })}>Next</button></div>}</>}</main>;
}

export function MarketplaceDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [equipment, setEquipment] = useState(null);
  const [state, setState] = useState({ loading: true, error: '', success: '' });
  const [message, setMessage] = useState('I am interested in this equipment. Please share more details.');
  useEffect(() => { api.get(`/marketplace/equipment/${id}`).then(({ data }) => { setEquipment(data.equipment); setState({ loading: false, error: '', success: '' }); }).catch((error) => setState({ loading: false, error: error.response?.data?.message || 'Unable to load listing.', success: '' })); }, [id]);
  async function enquire(event) { event.preventDefault(); setState({ ...state, error: '', success: '' }); try { await api.post(`/marketplace/equipment/${id}/enquiries`, { message }); setState({ ...state, error: '', success: 'Your purchase enquiry was sent to the seller.' }); } catch (error) { setState({ ...state, error: error.response?.data?.message || 'Unable to send enquiry.', success: '' }); } }
  if (state.loading) return <main className="loading-shell">Loading marketplace listing...</main>;
  if (state.error && !equipment) return <main className="loading-shell"><p className="form-message form-error">{state.error}</p></main>;
  return <main className="detail-shell"><Link className="back-link" to="/marketplace">Back to marketplace</Link><div className="detail-layout"><div className="detail-image">{equipment.images?.[0] ? <img src={equipment.images[0]} alt={equipment.name} /> : <span>No image uploaded</span>}</div><section><p className="eyebrow">For sale · {equipment.condition}</p><h1>{equipment.name}</h1><p className="lede">{equipment.description}</p><div className="detail-facts"><span><b>Asking price</b>₹{equipment.salePrice.toLocaleString('en-IN')}</span><span><b>Location</b>{equipment.location.district}, {equipment.location.state}</span><span><b>Seller</b>{equipment.owner?.fullName}</span><span><b>Listing type</b>{equipment.listingType}</span></div>{user?.role === 'farmer' ? <section className="booking-request"><p className="panel-label">Contact seller</p><h2>Send a purchase enquiry.</h2>{state.error && <p className="form-message form-error">{state.error}</p>}{state.success && <p className="form-message form-success">{state.success}</p>}<form onSubmit={enquire}><label className="field"><span>Message</span><textarea value={message} onChange={(event) => setMessage(event.target.value)} minLength="5" maxLength="1000" required /></label><button className="primary-button">Send enquiry</button></form></section> : !user && <p className="booking-note"><Link to="/login">Sign in as a farmer</Link> to contact this seller.</p>}</section></div></main>;
}
