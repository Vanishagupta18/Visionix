import { useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import Login from '../pages/Login';
import Dashboard from '../pages/Dashboard';
import Cameras from '../pages/Cameras';
import Analytics from '../pages/Analytics';
import Alerts from '../pages/Alerts';
import Settings from '../pages/Settings';
import ProtectedRoute from './ProtectedRoute';
import useAuth from '../hooks/useAuth';

function LogoutRoute() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    logout().finally(() => {
      navigate('/login', { replace: true });
    });
  }, [logout, navigate]);

  return null;
}

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/logout" element={<LogoutRoute />} />

      {/* Protected operational routes */}
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/cameras" element={<Cameras />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/alerts" element={<Alerts />} />
        <Route path="/incident/:id" element={<Alerts />} />
        <Route path="/settings" element={<Settings />} />
      </Route>

      {/* Default navigation */}
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
