import React from 'react';
import { useNavigate } from 'react-router-dom';

const AuthNavbar = () => {
  const navigate = useNavigate();

  return (
    <nav className="auth-navbar shadow-sm">
      <div className="container-fluid px-2 px-md-4">
        <a
          href="/login"
          className="text-decoration-none d-inline-flex align-items-center"
          onClick={(e) => {
            e.preventDefault();
            navigate('/login');
          }}
        >
          <span className="fw-bold text-dark fs-4">portfolio</span>
          <span className="fw-bold fs-4" style={{ color: '#84cc16' }}>alert</span>
        </a>
      </div>
    </nav>
  );
};

export default AuthNavbar;
