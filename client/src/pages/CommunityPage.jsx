import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';

const tabs = ['Produce', 'My orders', 'Weather & prices', 'Farming assistant', 'Schemes', 'Events'];
const weatherDescriptions = [
  [0, 'Clear'],
  [1, 'Mostly clear'],
  [2, 'Partly cloudy'],
  [3, 'Overcast'],
  [45, 'Fog'],
  [48, 'Rime fog'],
  [51, 'Light drizzle'],
  [53, 'Drizzle'],
  [55, 'Heavy drizzle'],
  [61, 'Light rain'],
  [63, 'Rain'],
  [65, 'Heavy rain'],
  [71, 'Light snow'],
  [73, 'Snow'],
  [75, 'Heavy snow'],
  [80, 'Rain showers'],
  [81, 'Rain showers'],
  [82, 'Heavy showers'],
  [95, 'Thunderstorm'],
  [96, 'Thunderstorm with hail'],
  [99, 'Severe thunderstorm']
];

function weatherDescription(code) {
  return weatherDescriptions.find(([value]) => value === code)?.[1] || 'Live conditions';
}

function weatherIcon(code) {
  if (code === 0) return '☀';
  if (code >= 1 && code <= 3) return '☁';
  if (code >= 45 && code <= 48) return '≋';
  if (code >= 51 && code <= 67) return '☂';
  if (code >= 71 && code <= 77) return '❄';
  if (code >= 80 && code <= 82) return '☔';
  if (code >= 95) return '⚡';
  return '◉';
}

function mapEmbedUrl(latitude, longitude) {
  const offset = 0.035;
  const params = new URLSearchParams({ bbox: `${longitude - offset},${latitude - offset},${longitude + offset},${latitude + offset}`, layer: 'mapnik', marker: `${latitude},${longitude}` });
  return `https://www.openstreetmap.org/export/embed.html?${params}`;
}

export default function CommunityPage() {
  const { user } = useAuth();
  const { translate } = useLanguage();
  const [searchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const [tab, setTab] = useState(tabs.includes(requestedTab) ? requestedTab : tabs[0]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [sellerOrders, setSellerOrders] = useState([]);
  const [events, setEvents] = useState([]);
  const [schemes, setSchemes] = useState([]);
  const [prices, setPrices] = useState([]);
  const [message, setMessage] = useState('');
  const [question, setQuestion] = useState('');
  const [cropQuery, setCropQuery] = useState('');
  const [filters, setFilters] = useState({ search: '', category: '', unit: '', location: '', minPrice: '', maxPrice: '' });
  const [location, setLocation] = useState(user?.address?.district || 'Pune');
  const [weather, setWeather] = useState(null);
  const [selectedCoordinates, setSelectedCoordinates] = useState(null);
  const [weatherUpdatedAt, setWeatherUpdatedAt] = useState(null);
  const [locationSource, setLocationSource] = useState('Automatic');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [listing, setListing] = useState({ name: '', category: '', description: '', quantity: '', unit: 'kg', pricePerUnit: '', district: user?.address?.district || '', state: user?.address?.state || '' });

  async function loadProducts(params = {}) {
    const [productResult, categoryResult] = await Promise.all([api.get('/products', { params }), api.get('/products/categories')]);
    setProducts(productResult.data.items); setCategories(categoryResult.data.categories);
  }
  async function loadOrders() {
    if (user?.role !== 'farmer') return;
    const [buyerResult, sellerResult] = await Promise.all([api.get('/orders/mine'), api.get('/orders/seller')]);
    setOrders(buyerResult.data.items); setSellerOrders(sellerResult.data.items);
  }
  async function loadEvents() { const { data } = await api.get('/events'); setEvents(data.events); }
  async function loadSchemes() { const { data } = await api.get('/schemes'); setSchemes(data.schemes); }
  useEffect(() => {
    loadProducts().catch((e) => setError(e.response?.data?.message || 'Could not load produce.'));
    loadEvents().catch((e) => setError(e.response?.data?.message || 'Could not load events.'));
    loadSchemes().catch((e) => setError(e.response?.data?.message || 'Could not load schemes.'));
    loadOrders().catch((e) => setError(e.response?.data?.message || 'Could not load orders.'));
  }, []);
  useEffect(() => { if (tabs.includes(requestedTab)) setTab(requestedTab); }, [requestedTab]);
  useEffect(() => {
    if (tab === 'Weather & prices' && !weather) locateFarm();
  }, [tab]);
  useEffect(() => {
    if (tab !== 'Weather & prices') return undefined;
    const refresh = window.setInterval(() => {
      if (selectedCoordinates) {
        api.get('/weather/forecast', { params: selectedCoordinates })
          .then(({ data }) => { setWeather(data); setWeatherUpdatedAt(new Date()); setLocationSource('Current location'); })
          .catch((e) => setError(e.response?.data?.message || 'Live weather could not be refreshed.'));
      } else {
        lookupWeather();
      }
    }, 10 * 60 * 1000);
    return () => window.clearInterval(refresh);
  }, [tab, selectedCoordinates, location]);

  async function order(product) {
    const amount = window.prompt(translate('Quantity in {unit} (available: {quantity})', { unit: product.unit, quantity: product.quantity }));
    if (!amount) return;
    try { await api.post(`/products/${product._id}/orders`, { quantity: Number(amount) }); await loadOrders(); setMessage('Purchase order sent to the seller.'); }
    catch (e) { setError(e.response?.data?.message || 'Could not send order.'); }
  }
  async function updateOrder(orderId, status) {
    try { await api.patch(`/orders/${orderId}/status`, { status }); await loadOrders(); setMessage(`Order marked ${status}.`); }
    catch (e) { setError(e.response?.data?.message || 'Could not update order.'); }
  }
  async function createListing(event) {
    event.preventDefault(); setError(''); setMessage('');
    try { await api.post('/products', { ...listing, location: { district: listing.district, state: listing.state }, quantity: Number(listing.quantity), pricePerUnit: Number(listing.pricePerUnit) }); setMessage('Listing submitted for admin approval.'); setListing({ ...listing, name: '', description: '', quantity: '', pricePerUnit: '' }); }
    catch (e) { setError(e.response?.data?.message || 'Could not submit listing.'); }
  }
  async function lookupWeather(event) {
    if (event) event.preventDefault();
    setBusy(true); setError('');
    try {
      const params = selectedCoordinates || { location };
      const { data } = await api.get('/weather/forecast', { params });
      setWeather(data);
      setWeatherUpdatedAt(new Date());
      setLocationSource(selectedCoordinates ? 'Current location' : 'Entered location');
    }
    catch (e) { setError(e.response?.data?.message || 'Weather is unavailable.'); }
    finally { setBusy(false); }
  }
  function locateFarm() {
    setError('');
    if (!navigator.geolocation) {
      setError('Location lookup is not supported by this browser.');
      lookupWeather();
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const coordinates = { latitude: coords.latitude, longitude: coords.longitude };
        setSelectedCoordinates(coordinates);
        setLocation('My current location');
        try {
          const { data } = await api.get('/weather/forecast', { params: coordinates });
          setWeather(data);
          setWeatherUpdatedAt(new Date());
          setLocationSource('Current location');
        } catch (e) {
          setError(e.response?.data?.message || 'Weather is unavailable for your location.');
        } finally {
          setBusy(false);
        }
      },
      async (geoError) => {
        setSelectedCoordinates(null);
        setLocationSource('Entered location');
        setError(geoError.code === 1 ? 'Location access is blocked. Using your saved or entered location instead.' : 'Could not determine your location. Using Pune until you enter another town.');
        try {
          const { data } = await api.get('/weather/forecast', { params: { location: user?.address?.district || 'Pune' } });
          setWeather(data);
          setLocation(user?.address?.district || 'Pune');
          setWeatherUpdatedAt(new Date());
        } catch {
          setBusy(false);
        }
        setBusy(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 }
    );
  }
  async function loadPrices(event) {
    event.preventDefault(); setBusy(true); setError('');
    try { const { data } = await api.get('/market-prices', { params: { crop: cropQuery } }); setPrices(data.items); }
    catch (e) { setError(e.response?.data?.message || 'Could not load market prices.'); }
    finally { setBusy(false); }
  }
  async function ask(event) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try { const { data } = await api.post('/chatbot/message', { message: question, location }); setMessage(data.reply); }
    catch (e) { setError(e.response?.data?.message || 'Assistant is unavailable.'); }
    finally { setBusy(false); }
  }
  async function register(eventId) {
    try { await api.post(`/events/${eventId}/register`); setMessage('You are registered for this event.'); }
    catch (e) { setError(e.response?.data?.message || 'Could not register.'); }
  }

  return <main className="booking-shell"><header className="browse-header"><div><p className="eyebrow">Krushihub / Farmer resources</p><h1>Community and produce.</h1><p className="lede">Find local produce, current conditions, market prices, and upcoming events.</p></div></header>
    <nav className="community-tabs" aria-label="Community resources">{tabs.map((item) => <button className={tab === item ? 'primary-button compact-button' : 'secondary-button'} key={item} onClick={() => { setTab(item); setError(''); setMessage(''); }}>{item}</button>)}</nav>
    {error && <p className="form-message form-error">{error}</p>}{message && <p className="form-message form-success">{message}</p>}
    {tab === 'Produce' && <>
      <form className="community-filterbar" onSubmit={(e) => { e.preventDefault(); setError(''); loadProducts(Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== ''))).catch((error) => setError(error.response?.data?.message || 'Could not search produce.')); }}><input aria-label="Search crops" placeholder="Crop or local name" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} /><select aria-label="Category" value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })}><option value="">All categories</option>{categories.map((item) => <option value={item._id} key={item._id}>{item.name}</option>)}</select><input aria-label="District or state" placeholder="Location" value={filters.location} onChange={(e) => setFilters({ ...filters, location: e.target.value })} /><select aria-label="Unit" value={filters.unit} onChange={(e) => setFilters({ ...filters, unit: e.target.value })}><option value="">Any unit</option><option>kg</option><option>quintal</option><option>ton</option></select><input aria-label="Minimum price" type="number" min="0" placeholder="Min ₹/unit" value={filters.minPrice} onChange={(e) => setFilters({ ...filters, minPrice: e.target.value })} /><input aria-label="Maximum price" type="number" min="0" placeholder="Max ₹/unit" value={filters.maxPrice} onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })} /><button className="secondary-button">Search</button><button type="button" className="secondary-button" onClick={() => { const reset = { search: '', category: '', unit: '', location: '', minPrice: '', maxPrice: '' }; setFilters(reset); setError(''); loadProducts().catch((error) => setError(error.response?.data?.message || 'Could not clear produce filters.')); }}>Clear</button></form>
      {user?.role === 'farmer' && <form className="panel community-form" onSubmit={createListing}><h2>List your harvest</h2><div className="community-fields"><input required placeholder="Crop name" value={listing.name} onChange={(e) => setListing({ ...listing, name: e.target.value })} /><select required value={listing.category} onChange={(e) => setListing({ ...listing, category: e.target.value })}><option value="">Choose category</option>{categories.map((item) => <option value={item._id} key={item._id}>{item.name}</option>)}</select><input required type="number" min="0.01" placeholder="Quantity" value={listing.quantity} onChange={(e) => setListing({ ...listing, quantity: e.target.value })} /><select value={listing.unit} onChange={(e) => setListing({ ...listing, unit: e.target.value })}><option>kg</option><option>quintal</option><option>ton</option></select><input required type="number" min="0" placeholder="Price per unit (INR)" value={listing.pricePerUnit} onChange={(e) => setListing({ ...listing, pricePerUnit: e.target.value })} /><input required placeholder="District" value={listing.district} onChange={(e) => setListing({ ...listing, district: e.target.value })} /><input required placeholder="State" value={listing.state} onChange={(e) => setListing({ ...listing, state: e.target.value })} /></div><textarea required minLength="10" placeholder="Describe your produce" value={listing.description} onChange={(e) => setListing({ ...listing, description: e.target.value })} /><button className="primary-button compact-button">Submit for approval</button></form>}
      <section className="community-cards">{products.map((product) => <article className="booking-card" key={product._id}>{product.images?.[0] && <img className="produce-card-image" src={product.images[0]} alt={product.name} />}<div><p className="panel-label">{product.category?.name} · {product.location?.district}, {product.location?.state}</p><h2>{product.name}</h2><p>{product.description}</p><strong>₹{product.pricePerUnit} / {product.unit}</strong><p>{product.quantity} {product.unit} available · {product.organic ? 'Organic' : 'Conventional'}</p><small>Seller: {product.seller?.fullName}</small></div>{user?.role === 'farmer' && String(product.seller?._id) !== String(user._id) && <button className="secondary-button" onClick={() => order(product)}>Send order</button>}</article>)}</section>
      {!products.length && <section className="empty-panel"><h2>No approved produce listings yet.</h2></section>}
    </>}
    {tab === 'My orders' && <div className="community-grid"><section className="booking-list"><h2>Orders you placed</h2>{orders.map((order) => <article className="booking-card" key={order._id}><div><p className="panel-label">{order.status}</p><h3>{order.product?.name || 'Produce order'}</h3><p>{order.quantity} {order.unit} · ₹{order.totalPrice} · Seller {order.seller?.fullName}</p></div></article>)}{!orders.length && <p>No purchase orders yet.</p>}</section><section className="booking-list"><h2>Orders for your produce</h2>{sellerOrders.map((order) => <article className="booking-card" key={order._id}><div><p className="panel-label">{order.status}</p><h3>{order.product?.name || 'Produce order'}</h3><p>{order.quantity} {order.unit} · ₹{order.totalPrice} · Buyer {order.buyer?.fullName}</p></div><div className="profile-actions">{order.status === 'pending' && <><button className="secondary-button" onClick={() => updateOrder(order._id, 'accepted')}>Accept</button><button className="danger-button" onClick={() => updateOrder(order._id, 'rejected')}>Reject</button></>}{order.status === 'accepted' && <button className="secondary-button" onClick={() => updateOrder(order._id, 'dispatched')}>Mark dispatched</button>}{order.status === 'dispatched' && <button className="secondary-button" onClick={() => updateOrder(order._id, 'completed')}>Complete</button>}</div></article>)}{!sellerOrders.length && <p>No orders on your listings yet.</p>}</section></div>}
    {tab === 'Weather & prices' && <div className="community-grid weather-page-grid">
      <section className="panel community-form weather-dashboard">
        <div className="weather-dashboard-heading">
          <div><p className="panel-label">Live farm weather</p><h2>Local weather and map</h2></div>
          {weather && <span className="weather-live-badge"><i /> Live</span>}
        </div>
        <form onSubmit={lookupWeather}>
          <label className="field"><span>Town or district</span><input value={location} onChange={(e) => { setLocation(e.target.value); setSelectedCoordinates(null); }} placeholder="Enter a place" /></label>
          <div className="weather-actions"><button className="primary-button compact-button" disabled={busy}>{busy ? 'Loading…' : 'Get weather'}</button><button type="button" className="secondary-button" disabled={busy} onClick={locateFarm}>{busy ? 'Locating…' : 'Use my location'}</button></div>
        </form>
        {weather && <>
          <div className="weather-hero">
            <div className="weather-condition-icon">{weatherIcon(weather.current?.weather_code)}</div>
            <div><span>{weather.location.name}{weather.location.state ? `, ${weather.location.state}` : ''}</span><strong>{Math.round(weather.current.temperature_2m)}°C</strong><p>{weatherDescription(weather.current?.weather_code)}</p></div>
          </div>
          <div className="weather-stat-grid">
            <article><span>Humidity</span><strong>{weather.current.relative_humidity_2m}%</strong></article>
            <article><span>Wind</span><strong>{weather.current.wind_speed_10m} km/h</strong></article>
            <article><span>Rain</span><strong>{weather.current.precipitation} mm</strong></article>
            <article><span>Source</span><strong>{locationSource}</strong></article>
          </div>
          <div className="weather-updated">
            <span>Weather from {weather.source}</span>
            {weatherUpdatedAt && <span>Updated {weatherUpdatedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>}
          </div>
          <div className="weather-map"><iframe title={`Map of ${weather.location.name}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={mapEmbedUrl(weather.location.latitude, weather.location.longitude)} /><a href={`https://www.openstreetmap.org/?mlat=${weather.location.latitude}&mlon=${weather.location.longitude}#map=13/${weather.location.latitude}/${weather.location.longitude}`} target="_blank" rel="noreferrer">Open larger map ↗</a></div>
          {weather.forecast?.time?.length > 0 && <div className="forecast-section"><div className="forecast-heading"><h3>7-day outlook</h3><span>Rain chance</span></div><div className="forecast-list">{weather.forecast.time.map((day, i) => <article key={day}><strong>{i === 0 ? 'Today' : new Date(`${day}T12:00:00`).toLocaleDateString([], { weekday: 'short' })}</strong><span>{weatherIcon(weather.forecast.weather_code?.[i])}</span><b>{Math.round(weather.forecast.temperature_2m_max[i])}° <small>{Math.round(weather.forecast.temperature_2m_min[i])}°</small></b><em>{weather.forecast.precipitation_probability_max[i]}%</em></article>)}</div></div>}
        </>}
      </section>
      <form className="panel community-form market-prices-panel" onSubmit={loadPrices}><div><p className="panel-label">Market intelligence</p><h2>Market prices</h2></div><input value={cropQuery} onChange={(e) => setCropQuery(e.target.value)} placeholder="Search crop" /><button className="secondary-button">Search prices</button>{prices.map((item) => <article className="price-row" key={item._id}><strong>{item.crop} · {item.marketName}, {item.district}</strong><span>₹{item.minPrice}–₹{item.maxPrice} (modal ₹{item.modalPrice}) per {item.unit}{item.stale ? ' · Data may be old' : ''}</span><small>{item.source}</small></article>)}</form>
    </div>}
    {tab === 'Farming assistant' && <form className="panel community-form" onSubmit={ask}><h2>Ask a farming question</h2><textarea required maxLength="2000" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask about crops, soil, irrigation, or seasonal practices…" /><button className="primary-button compact-button" disabled={busy}>{busy ? 'Thinking…' : 'Ask assistant'}</button><small>For chemical or urgent crop health decisions, confirm advice with a qualified local agricultural expert.</small></form>}
    {tab === 'Schemes' && <section className="community-cards">{schemes.map((scheme) => <article className="booking-card" key={scheme._id}><div><p className="panel-label">{scheme.state || 'All states'}</p><h2>{scheme.name}</h2><p>{scheme.description}</p>{scheme.benefits && <p><strong>Benefits:</strong> {scheme.benefits}</p>}{scheme.eligibility && <p><strong>Eligibility:</strong> {scheme.eligibility}</p>}{scheme.requiredDocuments?.length > 0 && <p><strong>Documents:</strong> {scheme.requiredDocuments.join(', ')}</p>}</div>{scheme.applicationLink && <a className="secondary-button" href={scheme.applicationLink} target="_blank" rel="noreferrer">Official information</a>}</article>)}{!schemes.length && <section className="empty-panel"><h2>No schemes listed.</h2></section>}</section>}
    {tab === 'Events' && <section className="community-cards">{events.map((event) => <article className="booking-card" key={event._id}><div><p className="panel-label">{translate(event.type === 'fair' ? 'Agricultural fair' : event.type)} · {new Date(event.startsAt).toLocaleString()}</p><h2>{event.title}</h2><p>{event.description}</p><p>{event.location}</p></div>{user && <button className="secondary-button" onClick={() => register(event._id)}>Register</button>}</article>)}{!events.length && <section className="empty-panel"><h2>No upcoming events listed.</h2></section>}</section>}
  </main>;
}
