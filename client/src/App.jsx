import { useEffect, useState } from 'react';
import { BrowserRouter, Link, NavLink, Route, Routes } from 'react-router-dom';
import { FiActivity, FiBox, FiCalendar, FiChevronRight, FiClipboard, FiGrid, FiHome, FiLogOut, FiMail, FiMenu, FiSearch, FiShoppingBag, FiTool, FiUser, FiX } from 'react-icons/fi';
import api from './lib/api.js';
import { useAuth } from './context/AuthContext.jsx';
import { LanguageSelector } from './context/LanguageContext.jsx';
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage, VerifyEmailPage } from './pages/AuthPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import { BookingPage } from './pages/BookingRoutes.jsx';
import { PaymentPage } from './pages/PaymentRoutes.jsx';
import MarketplaceSellPage from './pages/MarketplaceSellPage.jsx';
import { MarketplaceBrowsePage, MarketplaceDetailPage } from './pages/MarketplaceRoutes.jsx';
import EnquiryPage from './pages/EnquiryPage.jsx';
import MarketplaceSellerPage from './pages/MarketplaceSellerPage.jsx';
import { EquipmentBrowsePage, EquipmentDetailPage, EquipmentManagePage } from './pages/EquipmentRoutes.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import ProtectedDashboardRoute from './pages/ProtectedDashboardRoute.jsx';
import ProtectedRoute from './pages/ProtectedRoute.jsx';
import CommunityPage from './pages/CommunityPage.jsx';

const newsCategories = [
  { name: 'AgriTech', path: '/agritech', image: '/images/drone.jpg', description: 'Precision tools, drones, sensors and farm innovation.' },
  { name: 'Agribusiness', path: '/agribusiness', image: '/images/crop-banner.jpg', description: 'Markets, supply chains, finance and farm growth.' },
  { name: 'Livestock', path: '/livestock', image: '/images/farm-work-labour.jpg', description: 'Animal care, dairy, breeds and livestock planning.' },
  { name: 'Organic Farming', path: '/organic-farming', image: '/images/cultivator.jpg', description: 'Natural methods, soil health and sustainable cultivation.' },
  { name: 'Crop Farming', path: '/crop-farming', image: '/images/tractor.jpg', description: 'Crop guidance, seasonal practices and field preparation.' }
];

const editorialStories = [
  { category: 'AgriTech', title: 'Smart farming tools helping farmers make better decisions', excerpt: 'Explore practical sensors, automation and digital tools for modern fields.', image: '/images/drone.jpg' },
  { category: 'Market insights', title: 'A practical guide to planning your next harvest sale', excerpt: 'Compare demand, location, logistics and seasonal price signals before selling.', image: '/images/crop-banner.jpg' },
  { category: 'Farm skills', title: 'Seasonal farm labour planning for better field outcomes', excerpt: 'Coordinate people, equipment and timing with a clear work plan.', image: '/images/planting-labour.jpg' }
];

function KnowledgePage({ category }) {
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const isContact = category === 'Contact';
  const isAbout = category === 'About';
  const activeCategory = newsCategories.find((item) => item.name === category);
  const filteredStories = editorialStories.filter((story) => !activeCategory || story.category === activeCategory.name || story.category === 'Market insights');
  const title = isContact ? 'Contact Krushihub' : isAbout ? 'About Krushihub' : activeCategory?.name || category;

  if (isContact) {
    return <main className="knowledge-page"><header className="knowledge-hero knowledge-contact"><div><p className="knowledge-kicker">KRUSHIHUB SUPPORT</p><h1>Let’s grow together.</h1><p>Ask about equipment, marketplace listings, farm services or partnerships.</p></div></header><section className="knowledge-contact-grid"><div><p className="knowledge-kicker">GET IN TOUCH</p><h2>We are here to help</h2><p>Share the service or topic you need assistance with.</p><ul className="knowledge-contact-list"><li><FiMail /> support@krushihub.in</li><li><FiHome /> Maharashtra, India</li></ul></div><form className="knowledge-contact-form" onSubmit={(event) => { event.preventDefault(); setSubmitted(true); }}><label><span>Full name</span><input required placeholder="Your name" /></label><label><span>Email or phone</span><input required placeholder="How should we reach you?" /></label><label><span>Message</span><textarea required minLength="10" placeholder="Tell us how we can help" /></label><button className="knowledge-primary" type="submit">Send message <FiChevronRight /></button>{submitted && <p className="knowledge-success">Thank you. Our team will contact you shortly.</p>}</form></section></main>;
  }

  return <main className="knowledge-page">
    <header className={`knowledge-hero ${isAbout ? 'knowledge-about' : ''}`}><div><p className="knowledge-kicker">{isAbout ? 'WHO WE ARE' : 'KRUSHIHUB KNOWLEDGE'}</p><h1>{title}</h1><p>{isAbout ? 'A complete agricultural network connecting farmers, owners, workers and local markets.' : activeCategory?.description || 'Explore trusted agricultural information and practical guides.'}</p></div></header>
    {!isAbout && <div className="knowledge-search"><FiSearch /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${title.toLowerCase()} guides`} /><button onClick={() => setQuery(query)}>Search</button></div>}
    {isAbout ? <section className="knowledge-about-grid"><article><span>01</span><h2>Built for farmers</h2><p>Equipment rentals, produce sales, labour requests and farming information in one connected platform.</p></article><article><span>02</span><h2>Built for local trust</h2><p>Verified accounts and clear availability help every user make informed decisions.</p></article><article><span>03</span><h2>Built to scale</h2><p>From a single village to a multi-state network, Krushihub keeps workflows simple and useful.</p></article></section> : <section className="knowledge-grid">{filteredStories.concat(editorialStories).filter((story, index, list) => list.findIndex((item) => item.title === story.title) === index).filter((story) => `${story.title} ${story.category} ${story.excerpt}`.toLowerCase().includes(query.toLowerCase())).map((story) => <article className="knowledge-card" key={story.title}><img src={story.image} alt={story.title} /><div><p>{story.category}</p><h2>{story.title}</h2><span>{story.excerpt}</span><button type="button">Read guide <FiChevronRight /></button></div></article>)}</section>}
  </main>;
}
function HomePage() {
  const [health, setHealth] = useState({ status: 'loading' });
  const [catalogue, setCatalogue] = useState({ equipment: 0, produce: 0 });
  const [mobileMenu, setMobileMenu] = useState(false);
  const [search, setSearch] = useState('');
  const [newsletterSubmitted, setNewsletterSubmitted] = useState(false);
  const { user, logout } = useAuth();

  useEffect(() => {
    api.get('/health')
      .then(({ data }) => setHealth(data))
      .catch(() => setHealth({ status: 'unavailable' }));
    Promise.all([api.get('/equipment', { params: { limit: 1 } }), api.get('/products', { params: { limit: 1 } })])
      .then(([equipment, produce]) => setCatalogue({ equipment: equipment.data.pagination?.total || 0, produce: produce.data.pagination?.total || 0 }))
      .catch(() => {});
  }, []);

  return (
    <main className="landing-page">
      <div className="landing-utility"><span>Krushihub daily agriculture network</span><div><Link to="/about">About</Link><Link to="/contact">Contact</Link><span>EN / हिन्दी / मराठी</span></div></div>
      <nav className="landing-topbar"><Link className="landing-wordmark" to="/">Krushihub<span>SMART AGRICULTURE</span></Link><button className="landing-menu-toggle" type="button" aria-label="Toggle navigation" onClick={() => setMobileMenu((open) => !open)}>{mobileMenu ? <FiX /> : <FiMenu />}</button><div className={`landing-toplinks${mobileMenu ? ' open' : ''}`}><Link to="/equipment">Equipment</Link><Link to="/marketplace">Marketplace</Link><Link to="/community">Farm hub</Link><Link to="/agritech">AgriTech</Link>{user ? <><Link to="/dashboard">Workspace</Link><button className="landing-signout" onClick={logout}>Sign out</button></> : <><Link to="/login">Sign in</Link><Link className="landing-join" to="/register">Join Krushihub</Link></>}</div></nav>
      <div className="landing-searchbar"><FiSearch /><input value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') window.location.href = `/equipment?search=${encodeURIComponent(search)}`; }} placeholder="Search equipment, crops, services or news" /><Link to={`/equipment?search=${encodeURIComponent(search)}`}>Search</Link></div>
      <section className="landing-hero">
        <div className="landing-hero-shade" />
        <div className="landing-hero-copy"><p className="landing-kicker"><span /> FARMING WORKS BETTER TOGETHER</p><h1>Good tools.<br /><em>Better seasons.</em></h1><p>Find nearby machinery, connect with skilled farm workers, and bring your harvest to market.</p><div className="landing-hero-actions"><Link className="landing-primary" to="/equipment">Find equipment <span>↗</span></Link><Link className="landing-secondary" to="/register">List a machine or join as a worker</Link></div><div className="landing-health"><span className={`health-dot health-${health.status}`} /> Platform {health.status === 'ok' ? 'is ready' : health.status === 'loading' ? 'is connecting' : 'is currently unavailable'}</div></div>
        <div className="landing-hero-note"><span className="landing-note-icon">✳</span><div><small>One farm network</small><strong>Equipment · People · Produce</strong></div><Link to="/community" aria-label="Open farm hub">↗</Link></div>
      </section>
      <section className="landing-stats" aria-label="Marketplace listings"><div><strong>{catalogue.equipment.toLocaleString('en-IN')}+</strong><span>equipment listings</span></div><i /><div><strong>{catalogue.produce.toLocaleString('en-IN')}+</strong><span>produce listings</span></div><i /><div><strong>3</strong><span>ways to take part</span></div><p>Demo listings are clearly marked. Confirm availability and terms with the member.</p></section>
      <section className="landing-editorial"><header className="landing-section-heading"><div><p className="landing-kicker">TODAY'S AGRICULTURE</p><h2>News, guidance and practical insights</h2></div><Link to="/agritech">Explore all stories <span>↗</span></Link></header><div className="landing-editorial-grid">{editorialStories.map((story) => <article className="landing-editorial-card" key={story.title}><img src={story.image} alt="" /><div><p>{story.category}</p><h3>{story.title}</h3><span>{story.excerpt}</span><Link to="/agritech">Read story <FiChevronRight /></Link></div></article>)}</div></section>
      <section className="landing-category-strip" aria-label="Agriculture categories">{newsCategories.map((category) => <Link key={category.name} to={category.path}><img src={category.image} alt="" /><span>{category.name}<FiChevronRight /></span></Link>)}</section>
      <section className="landing-services"><header className="landing-section-heading"><div><p className="landing-kicker">A PRACTICAL FARM NETWORK</p><h2>What do you need today?</h2></div><Link to="/community">Explore all services <span>↗</span></Link></header><div className="landing-service-grid">
        <Link className="landing-service-card service-rent" to="/equipment"><span className="service-index">01 / HIRE</span><span className="service-icon">↗</span><h3>Rent farm equipment</h3><p>Search tractors, harvesters, pumps, and implements by location and daily rate.</p><b>Find equipment <span>→</span></b></Link>
        <Link className="landing-service-card service-market" to="/marketplace"><span className="service-index">02 / MARKETPLACE</span><span className="service-icon">⌂</span><h3>Buy or sell machinery</h3><p>Explore equipment for sale and connect directly with the listed owner.</p><b>Browse marketplace <span>→</span></b></Link>
        <Link className="landing-service-card service-produce" to="/community?tab=Produce"><span className="service-index">03 / HARVEST</span><span className="service-icon">✳</span><h3>Take produce to market</h3><p>Discover nearby harvest listings and share what your farm has grown.</p><b>Explore produce <span>→</span></b></Link>
        <Link className="landing-service-card service-workers" to={user ? '/dashboard' : '/register'}><span className="service-index">04 / PEOPLE</span><span className="service-icon">◎</span><h3>Find farm workers</h3><p>Connect through the work board for seasonal help, skills, and equipment needs.</p><b>{user ? 'Open work board' : 'Join the work board'} <span>→</span></b></Link>
      </div></section>
      <section className="landing-how"><div><p className="landing-kicker">SIMPLE BY DESIGN</p><h2>From need to next step.</h2><p className="landing-how-copy">A shared place for farmers, equipment owners, and skilled workers to coordinate the work that keeps a farm moving.</p></div><div className="landing-steps"><article><span>01</span><div><h3>Find what fits</h3><p>Browse by equipment, crop, service, and location.</p></div></article><article><span>02</span><div><h3>Connect directly</h3><p>Send a booking, enquiry, or work request to the right person.</p></div></article><article><span>03</span><div><h3>Keep work moving</h3><p>Track requests and updates from your Krushihub dashboard.</p></div></article></div></section>
      <section className="landing-join"><div><p className="landing-kicker">GROW WITH YOUR COMMUNITY</p><h2>Your next season starts with a connection.</h2><p>Join as a farmer, equipment owner, or labour worker. Your workspace brings the tools and updates together.</p></div><Link className="landing-primary" to={user ? '/dashboard' : '/register'}>{user ? 'Go to your workspace' : 'Create your account'} <span>↗</span></Link></section>
      <section className="landing-newsletter"><div><p className="landing-kicker">KRUSHIHUB NEWSLETTER</p><h2>Get practical farming updates.</h2></div>{newsletterSubmitted ? <p className="landing-newsletter-success">You are subscribed to Krushihub updates.</p> : <form onSubmit={(event) => { event.preventDefault(); setNewsletterSubmitted(true); }}><FiMail /><input type="email" required aria-label="Email address" placeholder="Enter your email address" /><button type="submit">Subscribe</button></form>}</section>
    </main>
  );
}

function SiteFooter() {
  return <footer className="site-footer"><span>© {new Date().getFullYear()} Krushihub</span><span>Built by Satvik</span></footer>;
}

function WorkspaceSidebar() {
  const { user, logout } = useAuth();
  const role = user?.role;
  const links = !user ? [
    { label: 'Home', to: '/', icon: FiHome },
    { label: 'Rent equipment', to: '/equipment', icon: FiTool },
    { label: 'Marketplace', to: '/marketplace', icon: FiShoppingBag },
    { label: 'Farm hub', to: '/community', icon: FiActivity },
    { label: 'Sign in', to: '/login', icon: FiUser },
    { label: 'Create account', to: '/register', icon: FiGrid }
  ] : role === 'admin' ? [
    { label: 'Dashboard', to: '/dashboard', icon: FiGrid },
    { label: 'Equipment', to: '/equipment', icon: FiTool },
    { label: 'Marketplace', to: '/marketplace', icon: FiShoppingBag },
    { label: 'Farm hub', to: '/community', icon: FiActivity },
    { label: 'Events and schemes', to: '/community?tab=Events', icon: FiCalendar },
    { label: 'Account', to: '/profile', icon: FiUser }
  ] : role === 'equipment_owner' ? [
    { label: 'Dashboard', to: '/dashboard', icon: FiGrid },
    { label: 'Manage equipment', to: '/equipment/manage', icon: FiTool },
    { label: 'Sell equipment', to: '/marketplace/sell', icon: FiShoppingBag },
    { label: 'Sale listings', to: '/marketplace/manage', icon: FiBox },
    { label: 'Booking requests', to: '/bookings', icon: FiCalendar },
    { label: 'Purchase enquiries', to: '/marketplace/enquiries', icon: FiClipboard },
    { label: 'Farm hub', to: '/community', icon: FiActivity },
    { label: 'Account', to: '/profile', icon: FiUser }
  ] : role === 'labour_worker' ? [
    { label: 'Dashboard', to: '/dashboard', icon: FiGrid },
    { label: 'Farm hub', to: '/community', icon: FiActivity },
    { label: 'Events and schemes', to: '/community?tab=Events', icon: FiCalendar },
    { label: 'Account', to: '/profile', icon: FiUser }
  ] : [
    { label: 'Dashboard', to: '/dashboard', icon: FiGrid },
    { label: 'Rent equipment', to: '/equipment', icon: FiTool },
    { label: 'Buy equipment', to: '/marketplace', icon: FiShoppingBag },
    { label: 'My bookings', to: '/bookings', icon: FiCalendar },
    { label: 'Produce and orders', to: '/community?tab=My%20orders', icon: FiBox },
    { label: 'Purchase enquiries', to: '/marketplace/enquiries', icon: FiClipboard },
    { label: 'Farm hub', to: '/community', icon: FiActivity },
    { label: 'Account', to: '/profile', icon: FiUser }
  ];
  return <aside className="dashboard-sidebar website-sidebar">
    <Link className="dashboard-brand" to="/">Krushihub<span>SMART AGRICULTURE</span></Link>
    <div className="sidebar-account"><span className="sidebar-avatar">{user?.fullName?.charAt(0)?.toUpperCase() || 'K'}</span><div><strong>{user?.fullName || 'Welcome'}</strong><small>{user?.role?.replace('_', ' ') || 'Guest workspace'}</small></div></div>
    <p className="sidebar-section-label">WORKSPACE</p>
    <nav className="sidebar-nav" aria-label="Main website navigation">
      {links.map(({ label, to, icon: Icon }) => <NavLink key={`${label}-${to}`} to={to} end={to === '/' || to === '/dashboard'} className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}><Icon aria-hidden="true" /><span>{label}</span></NavLink>)}
    </nav>
    <div className="sidebar-footer"><LanguageSelector />{user ? <button className="workspace-signout" onClick={logout}><FiLogOut aria-hidden="true" /> Sign out</button> : <Link to="/">Krushihub</Link>}</div>
  </aside>;
}

function WebsiteLayout() {
  return <div className="website-layout"><WorkspaceSidebar /><div className="website-main"><Routes><Route path="/" element={<HomePage />} /><Route path="/about" element={<KnowledgePage category="About" />} /><Route path="/contact" element={<KnowledgePage category="Contact" />} /><Route path="/agritech" element={<KnowledgePage category="AgriTech" />} /><Route path="/agribusiness" element={<KnowledgePage category="Agribusiness" />} /><Route path="/livestock" element={<KnowledgePage category="Livestock" />} /><Route path="/organic-farming" element={<KnowledgePage category="Organic Farming" />} /><Route path="/crop-farming" element={<KnowledgePage category="Crop Farming" />} /><Route path="/login" element={<LoginPage />} /><Route path="/register" element={<RegisterPage />} /><Route path="/verify-email" element={<VerifyEmailPage />} /><Route path="/forgot-password" element={<ForgotPasswordPage />} /><Route path="/reset-password" element={<ResetPasswordPage />} /><Route path="/dashboard" element={<ProtectedDashboardRoute><DashboardPage /></ProtectedDashboardRoute>} /><Route path="/bookings" element={<ProtectedRoute><BookingPage /></ProtectedRoute>} /><Route path="/payments/:bookingId" element={<ProtectedRoute><PaymentPage /></ProtectedRoute>} /><Route path="/community" element={<CommunityPage />} /><Route path="/equipment" element={<EquipmentBrowsePage />} /><Route path="/equipment/manage" element={<ProtectedRoute><EquipmentManagePage /></ProtectedRoute>} /><Route path="/equipment/:id" element={<EquipmentDetailPage />} /><Route path="/marketplace" element={<MarketplaceBrowsePage />} /><Route path="/marketplace/sell" element={<ProtectedRoute><MarketplaceSellPage /></ProtectedRoute>} /><Route path="/marketplace/manage" element={<ProtectedRoute><MarketplaceSellerPage /></ProtectedRoute>} /><Route path="/marketplace/enquiries" element={<ProtectedRoute><EnquiryPage /></ProtectedRoute>} /><Route path="/marketplace/:id" element={<MarketplaceDetailPage />} /><Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} /></Routes><SiteFooter /></div></div>;
}

function App() {
  return <BrowserRouter><WebsiteLayout /></BrowserRouter>;
}

export default App;
