import React from 'react';

const AuthHero = () => {
  return (
    <div className="auth-hero-pane d-flex flex-column justify-content-between p-4 p-md-5">
      {/* Top Left Brand */}
      <div className="d-flex align-items-center gap-2 mb-4">
        <img
          src="/App_Icon1.png"
          alt="Portfolio Alerts"
          className="brand-logo-badge"
        />
        <span className="text-white fw-bold fs-5 tracking-tight">Portfolio Alerts</span>
      </div>

      {/* Middle Hero Content */}
      <div className="my-auto py-4">
        <div className="hero-eyebrow text-uppercase fw-semibold mb-3">
          SMARTER PORTFOLIO MONITORING
        </div>
        <h1 className="hero-heading text-white fw-bold mb-3">
          Stay informed.<br />
          Invest with clarity.
        </h1>
        <p className="hero-description text-white-50 mb-0">
          Track your stock holdings, monitor live market movements, and receive alerts when your price thresholds are reached.
        </p>
      </div>

      {/* Bottom Footer Note */}
      <div className="hero-footer text-white-50 mt-auto pt-4">
        Real-Time Portfolio Alerts · Investor workspace
      </div>
    </div>
  );
};

export default AuthHero;
