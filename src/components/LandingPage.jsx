import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import '../styles/Landing.css';

const FEATURES = [
  {
    tag: 'Real-Time Feed',
    title: 'Live NSE Price Streaming',
    desc: 'Track market movements in real time powered by Kafka and Server-Sent Events (SSE) without manual page reloads.',
  },
  {
    tag: 'Threshold Engine',
    title: 'Upper & Lower Price Alerts',
    desc: 'Set custom percentage thresholds per stock and receive instant in-app bell notifications with sound alerts.',
  },
  {
    tag: 'Live Valuation',
    title: 'Portfolio P&L & Holdings',
    desc: 'Monitor invested amount, live market value, and unrealized gains or losses across every stock in your portfolio.',
  },
  {
    tag: 'Bulk Import',
    title: 'Excel & CSV Upload',
    desc: 'Import your existing stock holdings in seconds using Excel or CSV spreadsheets with automatic validation.',
  },
  {
    tag: 'Health Score',
    title: 'Portfolio Health & What-If',
    desc: 'Evaluate diversification and concentration risk, and run what-if scenarios before market shifts happen.',
  },
  {
    tag: 'Market Signals',
    title: 'Intelligent Event Detection',
    desc: 'Spot unusual price swings, volume spikes, and short-term volatility events linked directly to your holdings.',
  },
];

const STEPS = [
  {
    num: '01',
    title: 'Create your account',
    desc: 'Register with email or sign in securely with Google OAuth in seconds.',
  },
  {
    num: '02',
    title: 'Add or upload holdings',
    desc: 'Add NSE stocks manually from the market list or upload your portfolio Excel/CSV file.',
  },
  {
    num: '03',
    title: 'Set alerts & monitor live',
    desc: 'Configure upper/lower thresholds and track real-time valuations, health scores, and triggered alerts.',
  },
];

const PREVIEW_STOCKS = [
  { symbol: 'RELIANCE', price: '₹1,488.00', change: '+1.42%', status: 'UPPER +1.2%', up: true },
  { symbol: 'TCS', price: '₹3,264.50', change: '+0.85%', status: 'Monitoring', up: true },
  { symbol: 'INFY', price: '₹1,572.10', change: '-0.64%', status: 'Monitoring', up: false },
];

export default function LandingPage({ token, userRole }) {
  const navigate = useNavigate();

  useEffect(() => {
    document.body.style.overflow = 'auto';
    document.documentElement.style.overflow = 'auto';
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, []);

  const dashboardPath = userRole === 'SUPER_ADMIN' ? '/admin-home' : '/home';

  return (
    <div className="site-wrapper">
      {/* Top Navbar */}
      <header className="site-navbar">
        <div className="site-container site-nav-inner">
          <div className="site-brand" onClick={() => navigate('/')}>
            <div className="site-logo">P</div>
            <span className="site-brand-text">Portfolio Alerts</span>
          </div>

          <nav className="site-nav-links">
            <a href="#features">Features</a>
            <a href="#how-it-works">How it works</a>
            <a href="#preview">Live preview</a>
          </nav>

          <div className="site-nav-actions">
            {token ? (
              <button
                type="button"
                className="site-btn-primary"
                onClick={() => navigate(dashboardPath)}
              >
                Open Dashboard →
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="site-btn-ghost"
                  onClick={() => navigate('/login')}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  className="site-btn-primary"
                  onClick={() => navigate('/signup')}
                >
                  Get Started
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="site-hero">
        <div className="site-container site-hero-grid">
          <div className="site-hero-left">
            <span className="site-eyebrow">REAL-TIME NSE PORTFOLIO &amp; ALERT PLATFORM</span>
            <h1 className="site-hero-title">
              Track your stock portfolio &amp; never miss a price threshold.
            </h1>
            <p className="site-hero-sub">
              Portfolio Alerts combines live market streaming, customizable upper/lower price
              triggers, portfolio health analytics, and intelligent market event detection in one
              clean workspace.
            </p>
            <div className="site-hero-cta">
              <button
                type="button"
                className="site-btn-hero-primary"
                onClick={() => navigate(token ? dashboardPath : '/signup')}
              >
                {token ? 'Go to Workspace →' : 'Create Free Account →'}
              </button>
              {!token && (
                <button
                  type="button"
                  className="site-btn-hero-secondary"
                  onClick={() => navigate('/login')}
                >
                  Sign in to Account
                </button>
              )}
            </div>
            <div className="site-hero-meta">
              <span>Live Kafka/SSE Feed</span>
              <span>•</span>
              <span>Instant Bell &amp; Sound Alerts</span>
              <span>•</span>
              <span>What-If Simulator</span>
            </div>
          </div>

          <div className="site-hero-right" id="preview">
            <div className="site-preview-card">
              <div className="site-preview-header">
                <div>
                  <div className="site-preview-label">Live Portfolio Snapshot</div>
                  <div className="site-preview-value">₹4,82,940.00</div>
                </div>
                <span className="site-preview-badge">+₹24,180.50 (+5.27%)</span>
              </div>

              <div className="site-preview-list">
                {PREVIEW_STOCKS.map((s) => (
                  <div key={s.symbol} className="site-preview-row">
                    <div>
                      <div className="site-preview-sym">{s.symbol}</div>
                      <div className={s.up ? 'site-preview-up' : 'site-preview-down'}>
                        {s.change}
                      </div>
                    </div>
                    <div className="site-preview-right-col">
                      <div className="site-preview-price">{s.price}</div>
                      <span
                        className={`site-preview-status ${
                          s.status.startsWith('UPPER') ? 'is-triggered' : ''
                        }`}
                      >
                        {s.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="site-preview-footer">
                <span>Portfolio Health Score: <strong>78/100</strong></span>
                <span>2 Active Alerts</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="site-section" id="features">
        <div className="site-container">
          <div className="site-section-head">
            <span className="site-section-kicker">PLATFORM CAPABILITIES</span>
            <h2 className="site-section-title">Everything you need to monitor your investments</h2>
            <p className="site-section-sub">
              Built for real-time visibility, fast threshold alerting, and clear portfolio risk insights.
            </p>
          </div>

          <div className="site-features-grid">
            {FEATURES.map((f) => (
              <div key={f.title} className="site-feature-card">
                <span className="site-feature-tag">{f.tag}</span>
                <h3 className="site-feature-title">{f.title}</h3>
                <p className="site-feature-desc">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="site-section site-section-alt" id="how-it-works">
        <div className="site-container">
          <div className="site-section-head">
            <span className="site-section-kicker">HOW IT WORKS</span>
            <h2 className="site-section-title">Start monitoring in three simple steps</h2>
          </div>

          <div className="site-steps-grid">
            {STEPS.map((st) => (
              <div key={st.num} className="site-step-card">
                <div className="site-step-num">{st.num}</div>
                <h3 className="site-step-title">{st.title}</h3>
                <p className="site-step-desc">{st.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Banner */}
      <section className="site-cta-section">
        <div className="site-container site-cta-box">
          <div>
            <h2 className="site-cta-title">Ready to track your portfolio in real time?</h2>
            <p className="site-cta-sub">
              Create your account now and configure your first stock price alert in under a minute.
            </p>
          </div>
          <div className="site-cta-actions">
            <button
              type="button"
              className="site-btn-hero-primary"
              onClick={() => navigate(token ? dashboardPath : '/signup')}
            >
              {token ? 'Open Dashboard →' : 'Get Started Free →'}
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="site-footer">
        <div className="site-container site-footer-inner">
          <div className="site-footer-brand">
            <div className="site-logo">P</div>
            <span>Portfolio Alerts — Real-Time Market Monitoring</span>
          </div>
          <div className="site-footer-links">
            <button type="button" onClick={() => navigate('/login')}>Sign in</button>
            <button type="button" onClick={() => navigate('/signup')}>Create account</button>
          </div>
        </div>
      </footer>
    </div>
  );
}
