import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  function signOut() { logout(); navigate('/login'); }
  return <main className="profile-shell"><p className="eyebrow">Krushihub / Account</p><h1>Your account is ready.</h1><section className="profile-panel"><div><span className="panel-label">Role</span><h2>{user?.role === 'equipment_owner' ? 'Equipment owner' : user?.role === 'admin' ? 'Administrator' : 'Farmer'}</h2><p>{user?.fullName}</p><p>{user?.email}</p><p>{user?.phone}</p></div><div className="profile-actions"><Link className="secondary-button" to="/dashboard">Dashboard</Link><button className="secondary-button" onClick={signOut}>Sign out</button></div></section></main>;
}
