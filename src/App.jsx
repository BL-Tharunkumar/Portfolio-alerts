import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Login from './components/Login';
import Signup from './components/Signup';
import Home from './components/Home';
import MyPortfolio from './components/MyPortfolio';
import StockMarket from './components/StockMarket';
import UploadPortfolio from './components/UploadPortfolio';
import AlertSettings from './components/AlertSettings';
import LiveMonitor from './components/LiveMonitor';
import AlertHistory from './components/AlertHistory';
import PortfolioHealth from './components/PortfolioHealth';
import MarketEvents from './components/MarketEvents';
import ProfileSettings from './components/ProfileSettings';
import './styles/Auth.css';
import './styles/Dashboard.css';

const ProtectedRoute = ({ children }) => {
  const token = localStorage.getItem('token');
  if (!token) return <Navigate to="/login" replace />;
  return children;
};

// Demo holdings loaded on first visit
const INITIAL_HOLDINGS = [
  {
    id: 0,
    company: '',
    ticker: '',
    quantity: 0,
    buyPrice: 0,
    livePrice: 0,
  },
];

// Lightweight JWT decoder (no library needed)
const decodeJWT = (token) => {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(base64));
  } catch {
    return null;
  }
};

function App() {
  const [userName, setUserName] = useState('User');
  const [userEmail, setUserEmail] = useState('');
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [holdings, setHoldings] = useState(INITIAL_HOLDINGS);

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
  }, []);

  useEffect(() => {
    const savedToken = localStorage.getItem('token');
    const savedName = localStorage.getItem('userName');
    const savedEmail = localStorage.getItem('userEmail');
    if (savedToken) {
      setToken(savedToken);
      if (savedName) setUserName(savedName.toUpperCase());
      if (savedEmail) {
        setUserEmail(savedEmail);
      } else {
        // Try to get email from JWT
        const decoded = decodeJWT(savedToken);
        if (decoded?.sub || decoded?.email) {
          setUserEmail(decoded.email || decoded.sub || '');
        }
      }
    }
  }, []);

  const handleUserLogin = (name, authToken) => {
    if (name) setUserName(name.toUpperCase());
    if (authToken) {
      setToken(authToken);
      const decoded = decodeJWT(authToken);
      if (decoded) setUserEmail(decoded.email || decoded.sub || '');
    }
  };

  const handleProfileUpdate = ({ name, email }) => {
    if (name) setUserName(name.toUpperCase());
    if (email !== undefined) setUserEmail(email);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('userName');
    localStorage.removeItem('userEmail');
    setToken(null);
    setUserName('User');
    setUserEmail('');
  };

  const dashProps = { userName, userEmail, onLogout: handleLogout, holdings, setHoldings };

  return (
    <Routes>
      {/* Root redirect */}
      <Route path="/" element={<Navigate to={token ? '/home' : '/login'} replace />} />

      {/* Auth pages */}
      <Route path="/login" element={<Login onUserLogin={handleUserLogin} />} />
      <Route path="/signup" element={<Signup onUserLogin={handleUserLogin} />} />

      {/* Dashboard pages */}
      <Route path="/home" element={<ProtectedRoute><Home            {...dashProps} /></ProtectedRoute>} />
      <Route path="/my-portfolio" element={<ProtectedRoute><MyPortfolio     {...dashProps} /></ProtectedRoute>} />
      <Route path="/stock-market" element={<ProtectedRoute><StockMarket     {...dashProps} /></ProtectedRoute>} />
      <Route path="/upload-portfolio" element={<ProtectedRoute><UploadPortfolio {...dashProps} /></ProtectedRoute>} />
      <Route path="/alert-settings" element={<ProtectedRoute><AlertSettings {...dashProps} /></ProtectedRoute>} />
      <Route path="/live-monitor" element={<ProtectedRoute><LiveMonitor {...dashProps} /></ProtectedRoute>} />
      <Route path="/alert-history" element={<ProtectedRoute><AlertHistory {...dashProps} /></ProtectedRoute>} />
      <Route path="/portfolio-health" element={<ProtectedRoute><PortfolioHealth {...dashProps} /></ProtectedRoute>} />
      <Route path="/market-events" element={<ProtectedRoute><MarketEvents {...dashProps} /></ProtectedRoute>} />
      <Route path="/profile" element={<ProtectedRoute><ProfileSettings {...dashProps} onProfileUpdate={handleProfileUpdate} /></ProtectedRoute>} />

      {/* Old /portfolio redirect */}
      <Route path="/portfolio" element={<Navigate to="/home" replace />} />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

export default App;
