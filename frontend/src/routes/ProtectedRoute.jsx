import { Navigate, Outlet, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div
        style={{
          height: '100vh',
          width: '100vw',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#f4f3ee',
          fontFamily: 'var(--vx-sans, sans-serif)',
        }}
      >
        <div
          style={{
            width: 36,
            height: 36,
            border: '3px solid #cbd5e1',
            borderTopColor: '#4f46e5',
            borderRadius: '50%',
            animation: 'vx-spin 0.8s linear infinite',
            marginBottom: 16,
          }}
        />
        <style>{`@keyframes vx-spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
        <span
          style={{
            fontFamily: 'var(--vx-mono, monospace)',
            fontSize: 11,
            fontWeight: 600,
            color: '#64748b',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
          }}
        >
          Verifying Operator Clearance...
        </span>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children ? children : <Outlet />;
}

