import React, { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

const OAuthRedirect = ({ onUserLogin }) => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    const token = searchParams.get('token');
    const error = searchParams.get('error');

    if (token) {
      // Decode user info from JWT
      try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const payload = JSON.parse(
          decodeURIComponent(
            atob(base64)
              .split('')
              .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
              .join('')
          )
        );

        const displayName = payload.name || payload.sub?.split('@')[0] || 'User';

        localStorage.setItem('token', token);
        localStorage.setItem('userName', displayName);

        if (onUserLogin) {
          onUserLogin(displayName, token);
        }

        alert(`Google login successful! Welcome, ${displayName}.`);
        navigate('/portfolio');
      } catch (err) {
        console.error('Failed to parse OAuth token:', err);
        localStorage.setItem('token', token);
        navigate('/portfolio');
      }
    } else if (error) {
      alert(`Google Login Failed: ${error}`);
      navigate('/login');
    } else {
      navigate('/login');
    }
  }, [searchParams, navigate, onUserLogin]);

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
      <div style={{ textAlign: 'center' }}>
        <div className="spinner-border text-primary" role="status"></div>
        <p className="mt-3">Completing Google authentication...</p>
      </div>
    </div>
  );
};

export default OAuthRedirect;
