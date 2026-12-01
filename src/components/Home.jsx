import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';

// Indian currency formatter
const fmt = (val) => {
  if (val == null || isNaN(val)) return '₹0.00';
  return '₹' + Number(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

// Demo market stocks matching the design
const MARKET_STOCKS = [
  { symbol: 'RELIANCE',   company: 'Reliance Industries',      price: 1466.46, change: -0.60 },
  { symbol: 'TCS',        company: 'Tata Consultancy Services', price: 3264.17, change: +0.15 },
  { symbol: 'INFY',       company: 'Infosys Limited',           price: 1590.02, change: -1.50 },
  { symbol: 'HDFCBANK',   company: 'HDFC Bank',                 price: 975.92,  change: +0.74 },
  { symbol: 'ICICIBANK',  company: 'ICICI Bank',                price: 1384.94, change: -0.94 },
  { symbol: 'SBIN',       company: 'State Bank of India',       price: 868.21,  change: +0.61 },
  { symbol: 'BHARTIARTL', company: 'Bharti Airtel',             price: 1980.32, change: +0.87 },
];

// Chart data — portfolio value across the trading day
const CHART_DATA = [
  { time: '09:55', v: 27180 }, { time: '10:15', v: 27050 },
  { time: '10:35', v: 27220 }, { time: '11:00', v: 27340 },
  { time: '11:30', v: 27410 }, { time: '12:00', v: 27370 },
  { time: '12:30', v: 27510 }, { time: '13:00', v: 27620 },
  { time: '13:30', v: 27690 }, { time: '14:00', v: 27760 },
  { time: '14:30', v: 27830 }, { time: '15:00', v: 27883 },
];

// Pure SVG smooth area chart — no external library needed
const PortfolioChart = ({ data }) => {
  const W = 600, H = 160;
  const PAD = { top: 10, right: 10, bottom: 26, left: 10 };
  const cW = W - PAD.left - PAD.right;
  const cH = H - PAD.top - PAD.bottom;
  const minV = Math.min(...data.map(d => d.v));
  const maxV = Math.max(...data.map(d => d.v));
  const range = maxV - minV || 1;
  const step = cW / (data.length - 1);

  const pts = data.map((d, i) => ({
    x: PAD.left + i * step,
    y: PAD.top + cH - ((d.v - minV) / range) * cH * 0.88,
    time: d.time,
  }));

  // Smooth cubic bezier through points
  let linePath = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const cp1x = pts[i - 1].x + step * 0.42;
    const cp2x = pts[i].x - step * 0.42;
    linePath += ` C ${cp1x} ${pts[i - 1].y}, ${cp2x} ${pts[i].y}, ${pts[i].x} ${pts[i].y}`;
  }
  const bottom = H - PAD.bottom;
  const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${bottom} L ${pts[0].x} ${bottom} Z`;

  // X-axis labels — every 3rd point
  const xLabels = pts.filter((_, i) => i % 3 === 0 || i === pts.length - 1);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 170, display: 'block' }}>
      <defs>
        <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor="#3b82f6" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill="url(#areaGrad)" />
      <path d={linePath} fill="none" stroke="#3b82f6" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      {xLabels.map((pt, i) => (
        <text key={i} x={pt.x} y={H - 4} textAnchor="middle" fontSize="10" fill="#94a3b8" fontFamily="system-ui, sans-serif">
          {pt.time}
        </text>
      ))}
    </svg>
  );
};

const Home = ({ userName, userEmail, onLogout, holdings, setHoldings }) => {
  const navigate = useNavigate();

  // Reset body overflow (overrides Auth.css)
  useEffect(() => {
    document.body.style.overflow = 'auto';
    document.documentElement.style.overflow = 'auto';
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, []);

  // Portfolio statistics
  const totalInvestment = holdings.reduce((s, h) => s + h.quantity * h.buyPrice, 0);
  const marketValue     = holdings.reduce((s, h) => s + h.quantity * h.livePrice, 0);
  const gainLoss        = marketValue - totalInvestment;
  const gainPct         = totalInvestment > 0 ? (gainLoss / totalInvestment) * 100 : 0;

  return (
    <div className="dashboard-layout">
      <Sidebar userName={userName} userEmail={userEmail} onLogout={onLogout} />

      <div className="dashboard-main">
        {/* ── Top Bar ── */}
        <div className="dashboard-topbar">
          <div className="dashboard-breadcrumb">
            Portfolio workspace / <span>Home</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div className="market-feed-badge">
              <div className="market-feed-dot" />
              Market feed demo
            </div>
            <button className="btn-add-stock" onClick={() => navigate('/my-portfolio')}>
              + Add stock
            </button>
          </div>
        </div>

        <div className="dashboard-content">
          <h1 className="page-heading">Market overview</h1>

          {/* ── Market Stock Ticker Row ── */}
          <div className="market-ticker-row">
            {MARKET_STOCKS.map((s) => (
              <div key={s.symbol} className="market-ticker-card">
                <div className="tc-symbol">{s.symbol}</div>
                <div className="tc-company">{s.company}</div>
                <div className="tc-price">{fmt(s.price)}</div>
                <div className={s.change >= 0 ? 'tc-up' : 'tc-down'}>
                  {s.change >= 0 ? '+' : ''}{s.change}%
                </div>
              </div>
            ))}
          </div>

          {/* ── Stat Cards ── */}
          <div className="stat-cards-row">
            <div className="stat-card">
              <div className="stat-card-label">Portfolio market value</div>
              <div className="stat-card-value">{fmt(marketValue)}</div>
              <div className="stat-card-sub">Current value of your holdings</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Total investment</div>
              <div className="stat-card-value">{fmt(totalInvestment)}</div>
              <div className="stat-card-sub">Based on your average purchase price</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Total gain / loss</div>
              <div className={`stat-card-value${gainLoss < 0 ? ' is-loss' : ''}`}>{fmt(gainLoss)}</div>
              <div className="stat-card-sub">{gainPct.toFixed(2)}% unrealized net return</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Active price alerts</div>
              <div className="stat-card-value">0</div>
              <div className="stat-card-sub">Upper and lower thresholds</div>
            </div>
          </div>

          {/* ── Chart + Portfolio Summary ── */}
          <div className="chart-summary-row">
            {/* Performance Chart */}
            <div className="chart-card">
              <div className="chart-card-top">
                <div>
                  <div className="chart-title">Portfolio performance</div>
                  <div className="chart-sub">Illustrative portfolio value trend</div>
                </div>
                <span className="live-badge">Live monitor ready</span>
              </div>
              <PortfolioChart data={CHART_DATA} />
            </div>

            {/* Portfolio Summary */}
            <div className="summary-card">
              <div className="summary-title">Portfolio summary</div>
              <div className="summary-sub">Holdings by market value</div>
              {holdings.length === 0 ? (
                <div style={{ color: '#94a3b8', fontSize: '0.82rem', marginTop: 8 }}>
                  No holdings yet. <span className="view-all-btn" onClick={() => navigate('/my-portfolio')}>Add stocks →</span>
                </div>
              ) : (
                holdings.map((h) => {
                  const val = h.quantity * h.livePrice;
                  const pct = marketValue > 0 ? (val / marketValue) * 100 : 0;
                  return (
                    <div key={h.id} className="sum-stock-row">
                      <div className="sum-stock-name">
                        <span>{h.ticker}</span>
                        <span className="sum-stock-val">{fmt(val)}</span>
                      </div>
                      <div className="sum-bar-bg">
                        <div className="sum-bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* ── Stock Holdings Preview ── */}
          <div className="holdings-card">
            <div className="holdings-card-top">
              <div>
                <div className="section-title">Your stock holdings</div>
                <div className="section-sub">A quick view of your current portfolio</div>
              </div>
              <button className="view-all-btn" onClick={() => navigate('/my-portfolio')}>
                View all holdings →
              </button>
            </div>

            <table className="dash-table">
              <thead>
                <tr>
                  <th>STOCK</th>
                  <th>QUANTITY</th>
                  <th>AVG. PRICE</th>
                  <th>CURRENT PRICE</th>
                  <th>MARKET VALUE</th>
                  <th>GAIN / LOSS</th>
                </tr>
              </thead>
              <tbody>
                {holdings.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="empty-state">
                      No holdings yet.{' '}
                      <button className="view-all-btn" onClick={() => navigate('/my-portfolio')}>
                        Add your first stock →
                      </button>
                    </td>
                  </tr>
                ) : (
                  holdings.map((h) => {
                    const invested = h.quantity * h.buyPrice;
                    const current  = h.quantity * h.livePrice;
                    const gl       = current - invested;
                    return (
                      <tr key={h.id}>
                        <td>
                          <div className="stock-cell">
                            <div className="stock-logo">{h.ticker.slice(0, 2)}</div>
                            <div>
                              <div className="stock-name">{h.company}</div>
                              <div className="stock-symbol">{h.ticker}</div>
                            </div>
                          </div>
                        </td>
                        <td>{h.quantity}</td>
                        <td>{fmt(h.buyPrice)}</td>
                        <td className="price-text">{fmt(h.livePrice)}</td>
                        <td style={{ fontWeight: 700 }}>{fmt(current)}</td>
                        <td className={gl >= 0 ? 'gain-text' : 'loss-text'}>{fmt(gl)}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Home;
