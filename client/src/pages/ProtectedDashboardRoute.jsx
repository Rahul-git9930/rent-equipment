import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedDashboardRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <main className="loading-shell">Loading account...</main>;
  return user ? children : <Navigate to="/login" replace />;
}
