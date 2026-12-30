import React, { useEffect, useState } from 'react';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import { API_BASE, getAuthHeaders } from '../utils/marketFeed';
import { resolveUserId } from '../utils/alertHistory';

const SIMULATOR_API =
  import.meta.env.VITE_SIMULATOR_API_BASE_URL || import.meta.env.VITE_SIMULATOR_API_URL || '';

const formatCurrency = (val) => {
  const num = Number(val ?? 0);
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export default function PortfolioHealth({ userName, userEmail, onLogout }) {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [scope, setScope] = useState('ALL');
  const [pctChange, setPctChange] = useState('-5');
  const [scenario, setScenario] = useState(null);
  const [simLoading, setSimLoading] = useState(false);
  const [simPrices, setSimPrices] = useState({});

  useEffect(() => {
    const fetchSimPrices = async () => {
      try {
        const res = await fetch(`${SIMULATOR_API}/api/simulator/prices`);
        if (!res.ok) return;
        const data = await res.json();
        const map = {};
        if (Array.isArray(data)) {
          data.forEach((s) => {
            const sym = (s.symbol || s.tickerSymbol || '').toUpperCase();
            if (sym) map[sym] = Number(s.price ?? s.currentPrice ?? 0);
          });
        }
        setSimPrices(map);
      } catch {
        // ignore simulator offline
      }
    };
    fetchSimPrices();
    const id = setInterval(fetchSimPrices, 5000);
    return () => clearInterval(id);
  }, []);

  const resolvedUserId = resolveUserId(userEmail);

  useEffect(() => {
    document.body.style.overflow = 'auto';
    document.documentElement.style.overflow = 'auto';
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    const fetchHealth = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`${API_BASE}/api/portfolio/health`, {
          headers: {
            'Content-Type': 'application/json',
            ...getAuthHeaders(resolvedUserId),
          },
          signal: controller.signal,
        });
        if (!res.ok) throw new Error('Failed to load portfolio health');
        const data = await res.json();
        setHealth(data);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Unable to load portfolio health');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchHealth();
    return () => controller.abort();
  }, [resolvedUserId]);

  useEffect(() => {
    const parsed = parseFloat(pctChange);
    if (!health || health.holdingsCount === 0 || isNaN(parsed)) {
      setScenario(null);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSimLoading(true);
      try {
        const res = await fetch(`${API_BASE}/api/portfolio/health/what-if`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...getAuthHeaders(resolvedUserId),
          },
          body: JSON.stringify({ scope, percentageChange: parsed }),
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          setScenario(data);
        }
      } catch (e) {
        if (e.name !== 'AbortError') {
          // ignore transient abort
        }
      } finally {
        setSimLoading(false);
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [scope, pctChange, health, resolvedUserId]);

  const returnNum = Number(health?.totalGainLossPercent ?? 0);
  const isPositiveReturn = returnNum >= 0;
  const estImpact = Number(scenario?.estimatedImpact ?? 0);
  const estReturnPct = Number(scenario?.estimatedReturnPercent ?? returnNum);

  return (
    <div className="dashboard-layout">
      <Sidebar userName={userName} userEmail={userEmail} onLogout={onLogout} />

      <div className="dashboard-main">
        <Topbar title="Portfolio Health" />

        <div className="dashboard-content">
          <h1 className="page-heading">Portfolio Health</h1>

          {loading ? (
            <div className="portfolio-main-card">
              <div className="empty-state">Loading portfolio health analysis...</div>
            </div>
          ) : error ? (
            <div className="portfolio-main-card">
              <div className="empty-state" style={{ color: '#dc2626' }}>{error}</div>
            </div>
          ) : !health ? null : (
            <>
              {/* Informational Banner */}
              <div className="health-info-banner">
                {health.disclaimer ||
                  'Informational analysis based on your current holdings. This is not investment advice or a prediction.'}
              </div>

              {/* 4 Summary Cards */}
              <div className="stat-cards-row">
                <div className="stat-card">
                  <div className="stat-card-label">Portfolio health score</div>
                  <div className="stat-card-value">{health.healthScore}/100</div>
                  <div className="stat-card-sub">{health.profileLabel}</div>
                </div>

                <div className="stat-card">
                  <div className="stat-card-label">Largest holding weight</div>
                  <div className="stat-card-value">
                    {Number(health.largestHoldingWeightPercent ?? 0).toFixed(1)}%
                  </div>
                  <div className="stat-card-sub">
                    {health.largestHoldingSymbol
                      ? `${health.largestHoldingSymbol} is the largest position`
                      : 'No holdings'}
                  </div>
                </div>

                <div className="stat-card">
                  <div className="stat-card-label">Number of holdings</div>
                  <div className="stat-card-value">{health.holdingsCount}</div>
                  <div className="stat-card-sub">Stocks in your portfolio</div>
                </div>

                <div className="stat-card">
                  <div className="stat-card-label">Portfolio return</div>
                  <div
                    className={`stat-card-value ${isPositiveReturn ? '' : 'is-loss'}`}
                    style={{ color: isPositiveReturn ? '#16a34a' : '#dc2626' }}
                  >
                    {isPositiveReturn ? '+' : ''}
                    {returnNum.toFixed(2)}%
                  </div>
                  <div className="stat-card-sub">Unrealized return</div>
                </div>
              </div>

              {/* Allocation & Observations */}
              <div className="health-two-col">
                <div className="portfolio-main-card">
                  <div className="section-title">Allocation and concentration</div>
                  <div className="section-sub" style={{ marginBottom: 16 }}>
                    Share of current portfolio value
                  </div>

                  {health.allocations?.length > 0 ? (
                    <div className="health-alloc-list">
                      {health.allocations.map((item) => (
                        <div key={item.tickerSymbol} className="health-alloc-row">
                          <div className="health-alloc-meta">
                            <span className="health-alloc-symbol">{item.tickerSymbol}</span>
                            <span className="health-alloc-val">
                              {Number(item.weightPercent).toFixed(1)}% · {formatCurrency(item.marketValue)}
                              {simPrices[item.tickerSymbol?.toUpperCase()] != null && (
                                <span style={{ marginLeft: 8, color: '#6366f1', fontWeight: 600 }}>
                                  (Sim: {formatCurrency(simPrices[item.tickerSymbol.toUpperCase()])})
                                </span>
                              )}
                            </span>
                          </div>
                          <div className="health-alloc-bar-bg">
                            <div
                              className="health-alloc-bar-fill"
                              style={{ width: `${Math.min(100, Number(item.weightPercent))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="empty-state" style={{ padding: '24px 0' }}>
                      No holdings to display.
                    </div>
                  )}
                </div>

                <div className="portfolio-main-card">
                  <div className="section-title">Health observations</div>
                  <div className="section-sub" style={{ marginBottom: 14 }}>
                    Factors contributing to the indicative score
                  </div>

                  <div className="health-obs-list">
                    {health.observations?.map((obs, idx) => (
                      <div key={idx} className="health-obs-item">
                        <span className="health-obs-icon" aria-hidden="true">!</span>
                        <span className="health-obs-text">{obs}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* What-if Scenario Simulator */}
              <div className="portfolio-main-card" style={{ marginTop: 18 }}>
                <div className="section-title">What-if scenario simulator</div>
                <div className="section-sub" style={{ marginBottom: 16 }}>
                  Hypothetical movement only; actual holdings will not change.
                </div>

                <div className="whatif-controls">
                  <div className="alert-field">
                    <label className="alert-field-label" htmlFor="whatif-scope">
                      Scenario scope
                    </label>
                    <select
                      id="whatif-scope"
                      className="alert-input"
                      value={scope}
                      onChange={(e) => setScope(e.target.value)}
                    >
                      <option value="ALL">Entire portfolio</option>
                      {health.allocations?.map((item) => (
                        <option key={item.tickerSymbol} value={item.tickerSymbol}>
                          {item.tickerSymbol} ({item.companyName})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="alert-field">
                    <label className="alert-field-label" htmlFor="whatif-pct">
                      Hypothetical price movement (%)
                    </label>
                    <input
                      id="whatif-pct"
                      type="number"
                      step="0.5"
                      min="-100"
                      max="1000"
                      className="alert-input"
                      value={pctChange}
                      onChange={(e) => setPctChange(e.target.value)}
                    />
                  </div>
                </div>

                <div className="whatif-summary-grid">
                  <div className="whatif-metric">
                    <div className="whatif-metric-label">Current value</div>
                    <div className="whatif-metric-value">
                      {formatCurrency(scenario?.currentValue ?? health.totalCurrentValue)}
                    </div>
                  </div>

                  <div className="whatif-metric">
                    <div className="whatif-metric-label">Estimated value</div>
                    <div className="whatif-metric-value">
                      {simLoading
                        ? '...'
                        : formatCurrency(scenario?.estimatedValue ?? health.totalCurrentValue)}
                    </div>
                  </div>

                  <div className="whatif-metric">
                    <div className="whatif-metric-label">Estimated impact</div>
                    <div
                      className="whatif-metric-value"
                      style={{ color: estImpact >= 0 ? '#16a34a' : '#dc2626' }}
                    >
                      {estImpact >= 0 ? '+' : ''}
                      {formatCurrency(estImpact)}
                    </div>
                  </div>

                  <div className="whatif-metric">
                    <div className="whatif-metric-label">Estimated return</div>
                    <div
                      className="whatif-metric-value"
                      style={{ color: estReturnPct >= 0 ? '#16a34a' : '#dc2626' }}
                    >
                      {estReturnPct >= 0 ? '+' : ''}
                      {estReturnPct.toFixed(2)}%
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}