import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import UploadScreen from './components/UploadScreen';
import StockTicker from './components/StockTicker';
import Signup from './components/Signup';
import Login from './components/Login';
import './styles/UploadScreen.css';
import './styles/Auth.css';

// Protected Route Guard: Only allows access to portfolio if token is present
const ProtectedRoute = ({ children }) => {
  const token = localStorage.getItem('token');
  if (!token) {
    // If not logged in, redirect to login page
    return <Navigate to="/login" replace />;
  }
  return children;
};

function App() {
  const [userName, setUserName] = useState('User');
  const [token, setToken] = useState(() => localStorage.getItem('token'));

  // Restore session from localStorage if token exists
  useEffect(() => {
    const savedToken = localStorage.getItem('token');
    const savedName = localStorage.getItem('userName');
    if (savedToken) {
      setToken(savedToken);
      if (savedName) setUserName(savedName.toUpperCase());
    }
  }, []);

  const handleUserLogin = (name, authToken) => {
    if (name) setUserName(name.toUpperCase());
    if (authToken) setToken(authToken);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('userName');
    setToken(null);
    setUserName('User');
  };

  return (
    <div className="min-vh-100 d-flex flex-column">
      <Routes>
        {/* Default route */}
        <Route
          path="/"
          element={
            localStorage.getItem('token') ? (
              <Navigate to="/portfolio" replace />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        {/* Login page: accessible anytime by typing /login or pressing Back button */}
        <Route
          path="/login"
          element={<Login onUserLogin={handleUserLogin} />}
        />

        {/* Signup page: accessible anytime by typing /signup */}
        <Route
          path="/signup"
          element={<Signup onUserLogin={handleUserLogin} />}
        />

        {/* Protected Portfolio: requires valid credentials */}
        <Route
          path="/portfolio"
          element={
            <ProtectedRoute>
              <div className="portfolio-page-wrapper">
                <Navbar userName={userName} onLogout={handleLogout} />
                <UploadScreen token={token} />
                <StockTicker />
              </div>
            </ProtectedRoute>
          }
        />

        {/* Wildcard fallback to login */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </div>
  );
}

export default App;
