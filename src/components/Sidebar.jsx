import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

const SunIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="5" />
    <line x1="12" y1="1" x2="12" y2="3" />
    <line x1="12" y1="21" x2="12" y2="23" />
    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
    <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
    <line x1="1" y1="12" x2="3" y2="12" />
    <line x1="21" y1="12" x2="23" y2="12" />
    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
    <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
  </svg>
);

const MoonIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </svg>
);

const SidebarToggleIcon = ({ collapsed }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <line x1="9" y1="3" x2="9" y2="21" />
    {collapsed ? (
      <polyline points="14 9 17 12 14 15" />
    ) : (
      <polyline points="16 9 13 12 16 15" />
    )}
  </svg>
);

const Icons = {
  home: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  ),
  portfolio: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
      <rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" />
    </svg>
  ),
  chart: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  ),
  upload: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  ),
  bell: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  ),
  history: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  ),
  monitor: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="2" y1="12" x2="22" y2="12" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
  ),
  health: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2v20M2 12h20" />
    </svg>
  ),
  events: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  ),
  profile: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  ),
  admin: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  ),
};

const NAV_ITEMS = [
  { label: 'Home', path: '/home', icon: 'home' },
  { label: 'My Portfolio', path: '/my-portfolio', icon: 'portfolio' },
  { label: 'Stock Market', path: '/stock-market', icon: 'chart' },
  { label: 'Upload Portfolio', path: '/upload-portfolio', icon: 'upload' },
  { label: 'Alert Settings', path: '/alert-settings', icon: 'bell' },
  { label: 'Live Monitor', path: '/live-monitor', icon: 'monitor' },
  { label: 'Alert History', path: '/alert-history', icon: 'history' },
  { label: 'Portfolio Health', path: '/portfolio-health', icon: 'health' },
  { label: 'Market Events', path: '/market-events', icon: 'events' },
  { label: 'Profile Settings', path: '/profile', icon: 'profile' },
];

const Sidebar = ({ userName, userEmail, userRole, onLogout }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [isHidden, setIsHidden] = useState(() => localStorage.getItem('sidebarHidden') === 'true');
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const initials = userName ? userName.slice(0, 2).toUpperCase() : 'U';
  const normalizedRole = String(userRole || localStorage.getItem('userRole') || 'USER')
    .trim()
    .toUpperCase()
    .replace(/^ROLE_/, '');
  const isSuperAdmin = normalizedRole === 'SUPER_ADMIN';
  const navItems = isSuperAdmin
    ? [{ label: 'Admin Home', path: '/admin-home', icon: 'admin' }, ...NAV_ITEMS]
    : NAV_ITEMS;

  const toggleTheme = () => {
    setTheme((prev) => {

      const next = prev === 'dark' ? 'light' : 'dark';
      localStorage.setItem('theme', next);
      document.documentElement.setAttribute('data-theme', next);
      return next;
    });
  };

  const toggleSidebar = () => {
    setIsHidden((prev) => {
      const next = !prev;
      localStorage.setItem('sidebarHidden', String(next));
      return next;
    });
  };

  return (
    <>
      {isHidden && (
        <button
          type="button"
          className="sidebar-reopen-btn"
          onClick={toggleSidebar}
          title="Show sidebar"
          aria-label="Show sidebar"
        >
          <SidebarToggleIcon collapsed />
        </button>
      )}
      <aside className={`sidebar${isHidden ? ' is-hidden' : ''}`}>
        {/* Brand */}
        <div className="sidebar-brand" onClick={() => navigate('/home')}>
          <div className="sidebar-logo">P</div>
          <div style={{ flex: 1 }}>
            <div className="sidebar-brand-name">Portfolio</div>
            <div className="sidebar-brand-name">Alerts</div>
          </div>
          <button
            type="button"
            className="sidebar-toggle-btn"
            onClick={(e) => {
              e.stopPropagation();
              toggleSidebar();
            }}
            title="Maximize page (hide sidebar)"
            aria-label="Hide sidebar"
          >
            <SidebarToggleIcon collapsed={false} />
          </button>
        </div>

        {/* Workspace Label */}
        <div className="sidebar-workspace-label">WORKSPACE</div>

        {/* Nav Items */}
        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <button
              key={item.path}
              className={`sidebar-nav-item${location.pathname === item.path ? ' active' : ''}`}
              onClick={() => navigate(item.path)}
            >
              <span className="sidebar-nav-icon">{Icons[item.icon]}</span>
              {item.label}
            </button>
          ))}
        </nav>

        {/* User + Logout */}
        <div className="sidebar-footer">
          <div
            className="sidebar-user"
            onClick={() => setShowMobileMenu((prev) => !prev)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') setShowMobileMenu((prev) => !prev);
            }}
            title="Account & Settings"
          >
            <div className="sidebar-avatar">{initials}</div>
            <div style={{ overflow: 'hidden' }}>
              <div className="sidebar-username">{userName || 'User'}</div>
              <div className="sidebar-useremail">{userEmail || ''}</div>
            </div>
          </div>
          {showMobileMenu && (
            <div className="mobile-user-popover">
              <div className="mobile-user-popover-header">
                <div className="mobile-user-popover-name">{userName || 'User'}</div>
                {userEmail && <div className="mobile-user-popover-email">{userEmail}</div>}
              </div>
              <button
                type="button"
                className="mobile-user-popover-btn"
                onClick={toggleTheme}
              >
                {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
                <span>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
              </button>
              <button
                type="button"
                className="mobile-user-popover-btn is-logout"
                onClick={onLogout}
              >
                Logout
              </button>
            </div>
          )}
          <button
            type="button"
            className="sidebar-theme-btn"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
            <span>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
          </button>
          <button className="sidebar-logout-btn" onClick={onLogout}>Logout</button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
