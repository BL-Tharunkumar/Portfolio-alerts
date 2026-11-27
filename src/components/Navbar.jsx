import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const Navbar = ({ userName = 'GUNJAN.SHARMA', onLogout }) => {
  const [showDropdown, setShowDropdown] = useState(false);
  const navigate = useNavigate();

  const handleLogoutClick = () => {
    setShowDropdown(false);
    localStorage.removeItem('token');
    localStorage.removeItem('userName');
    if (onLogout) onLogout();
    navigate('/login');
  };

  return (
    <nav className="navbar navbar-expand-lg bg-white border-bottom py-2 px-3 px-md-4 shadow-sm">
      <div className="container-fluid">
        {/* Brand Logo */}
        <a
          className="navbar-brand d-flex align-items-center"
          href="/portfolio"
          onClick={(e) => {
            e.preventDefault();
            navigate('/portfolio');
          }}
        >
          <span className="fw-bold text-dark fs-4">portfolio</span>
          <span className="fw-bold fs-4" style={{ color: '#84cc16' }}>alert</span>
        </a>

        {/* Navigation Links */}
        <div className="d-flex align-items-center gap-4 ms-4">
          <a
            href="/portfolio"
            className="nav-link fw-semibold text-dark text-uppercase small border-bottom border-2 border-dark pb-1"
            onClick={(e) => {
              e.preventDefault();
              navigate('/portfolio');
            }}
          >
            Portfolios
          </a>
          <a
            href="#alerts"
            className="nav-link fw-semibold text-secondary text-uppercase small pb-1"
            onClick={(e) => {
              e.preventDefault();
              alert('Alerts configuration screen');
            }}
          >
            Alerts
          </a>
        </div>

        {/* Right Section: Search & User Profile */}
        <div className="ms-auto d-flex align-items-center gap-3">
          <div className="input-group input-group-sm search-input-box d-none d-sm-flex">
            <span className="input-group-text bg-light border-end-0 text-muted">
              <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" fill="currentColor" viewBox="0 0 16 16">
                <path d="M11.742 10.344a6.5 6.5 0 1 0-1.397 1.398h-.001q.044.06.098.115l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85a1 1 0 0 0-.115-.1zM12 6.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0"/>
              </svg>
            </span>
            <input
              type="text"
              className="form-control bg-light border-start-0 ps-0"
              placeholder="Search portfolio..."
            />
          </div>

          <div className="position-relative">
            <button
              className="btn btn-sm btn-light border text-primary fw-semibold dropdown-toggle d-flex align-items-center gap-2 py-1 px-3 user-badge"
              type="button"
              onClick={() => setShowDropdown(!showDropdown)}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="currentColor" viewBox="0 0 16 16">
                <path d="M8 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6m2-3a2 2 0 1 1-4 0 2 2 0 0 1 4 0m4 8c0 1-1 1-1 1H3s-1 0-1-1 1-4 6-4 6 3 6 4m-1-.004c-.001-.246-.154-.986-.832-1.664C11.516 10.68 10.289 10 8 10s-3.516.68-4.168 1.332c-.678.678-.83 1.418-.832 1.664z"/>
              </svg>
              <span>{userName}</span>
            </button>

            {showDropdown && (
              <ul className="dropdown-menu dropdown-menu-end show position-absolute mt-1 shadow-sm border-0">
                <li>
                  <button
                    className="dropdown-item small text-danger"
                    onClick={handleLogoutClick}
                  >
                    Logout
                  </button>
                </li>
              </ul>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
