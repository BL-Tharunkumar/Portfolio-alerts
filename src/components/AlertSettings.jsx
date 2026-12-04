import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import { API_BASE, getAuthHeaders, subscribeToPriceStream } from '../utils/marketFeed';
import { showSuccessAlert, showWarningAlert } from '../utils/alert';

const STORAGE_KEY = 'alertThresholds';

const loadSavedThresholds = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // ignore storage parse error
  }
  return [
    { id: 1, symbol: 'RELIANCE', upperLimit: 100, lowerLimit: -10, status: 'TRIGGERED' },
    { id: 2, symbol: 'TCS', upperLimit: 70, lowerLimit: -20, status: 'ACTIVE' },
  ];
};

const AlertSettings = ({ userName, userEmail, onLogout, holdings = [], setHoldings }) => {
  const navigate = useNavigate();
  const [selectedSymbol, setSelectedSymbol] = useState('');
  const [upperLimit, setUpperLimit] = useState('');
  const [lowerLimit, setLowerLimit] = useState('');
  const [thresholds, setThresholds] = useState(loadSavedThresholds);

  useEffect(() => {
    document.body.style.overflow = 'auto';
    document.documentElement.style.overflow = 'auto';
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, []);

  // Load holdings from backend if not already populated
  useEffect(() => {
    if (Array.isArray(holdings) && holdings.length > 0) return;
    const controller = new AbortController();

    fetch(`${API_BASE}/api/portfolio/holdings`, {
      headers: getAuthHeaders(userEmail),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.holdings)) {
          setHoldings(data.holdings);
        }
      })
      .catch(() => { });

    return () => controller.abort();
  }, [holdings, setHoldings, userEmail]);

  // Keep holdings' livePrice synced via Kafka SSE stream
  useEffect(() => {
    return subscribeToPriceStream(({ symbol, price }) => {
      setHoldings((prev) =>
        (prev || []).map((h) =>
          (h.ticker || h.tickerSymbol || '').toUpperCase() === symbol
            ? { ...h, livePrice: price }
            : h
        )
      );
    });
  }, [setHoldings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(thresholds));
    } catch {
      // ignore storage write error
    }
  }, [thresholds]);

  const computeStatus = (symbol, upper, lower, fallbackStatus) => {
    const holding = (holdings || []).find(
      (h) => (h.ticker || h.tickerSymbol || '').toUpperCase() === symbol.toUpperCase()
    );
    if (!holding || !holding.buyPrice) return fallbackStatus || 'ACTIVE';
    const bp = Number(holding.buyPrice);
    const lp = Number(holding.livePrice ?? bp);
    const pct = bp > 0 ? ((lp - bp) / bp) * 100 : 0;
    if (pct >= upper || pct <= lower) return 'TRIGGERED';
    return 'ACTIVE';
  };

  const handleSave = async (e) => {
    e.preventDefault();

    if (!selectedSymbol) {
      showWarningAlert('Select Holding', 'Please select a stock from your portfolio.');
      return;
    }

    const upper = Number(upperLimit);
    const lower = Number(lowerLimit);

    if (upperLimit === '' || lowerLimit === '' || isNaN(upper) || isNaN(lower)) {
      showWarningAlert('Invalid Limits', 'Please enter valid Upper Limit (+%) and Lower Limit (-%) values.');
      return;
    }

    if (upper <= lower) {
      showWarningAlert('Invalid Range', 'Upper limit must be greater than lower limit.');
      return;
    }

    const status = computeStatus(selectedSymbol, upper, lower, 'ACTIVE');

    setThresholds((prev) => {
      const exists = prev.some((t) => t.symbol.toUpperCase() === selectedSymbol.toUpperCase());
      if (exists) {
        return prev.map((t) =>
          t.symbol.toUpperCase() === selectedSymbol.toUpperCase()
            ? { ...t, upperLimit: upper, lowerLimit: lower, status }
            : t
        );
      }
      return [
        ...prev,
        { id: Date.now(), symbol: selectedSymbol.toUpperCase(), upperLimit: upper, lowerLimit: lower, status },
      ];
    });

    setSelectedSymbol('');
    setUpperLimit('');
    setLowerLimit('');
    await showSuccessAlert('Alert Saved', `Threshold saved for ${selectedSymbol.toUpperCase()}.`);
  };

  const safeHoldings = Array.isArray(holdings) ? holdings : [];

  return (
    <div className="dashboard-layout">
      <Sidebar userName={userName} userEmail={userEmail} onLogout={onLogout} />

      <div className="dashboard-main">
        {/* Top Bar */}
        <div className="dashboard-topbar">
          <div className="dashboard-breadcrumb">
            Portfolio workspace / <span>Alert Settings</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div className="market-feed-badge">
              <div className="market-feed-dot" />
              NSE Live Feed
            </div>
            <button
              className="btn-add-stock"
              onClick={() => navigate('/my-portfolio', { state: { openAddModal: true } })}
            >
              + Add stock
            </button>
          </div>
        </div>

        <div className="dashboard-content">
          <h1 className="page-heading">Alert Settings</h1>

          {/* Threshold Form Card */}
          <div className="portfolio-main-card" style={{ marginBottom: 20 }}>
            <form onSubmit={handleSave} className="alert-form-row">
              <div className="alert-field">
                <label className="alert-field-label" htmlFor="alert-holding-select">
                  Stock from your Portfolio
                </label>
                <select
                  id="alert-holding-select"
                  className="alert-input"
                  value={selectedSymbol}
                  onChange={(e) => setSelectedSymbol(e.target.value)}
                >
                  <option value="">Select holding...</option>
                  {safeHoldings.map((h) => {
                    const sym = (h.ticker || h.tickerSymbol || '').toUpperCase();
                    const name = h.company || h.companyName || sym;
                    return (
                      <option key={h.id || sym} value={sym}>
                        {sym} — {name}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="alert-field">
                <label className="alert-field-label" htmlFor="alert-upper-input">
                  Upper Limit (+%)
                </label>
                <input
                  id="alert-upper-input"
                  type="number"
                  step="0.1"
                  className="alert-input"
                  placeholder="e.g. 5.0"
                  value={upperLimit}
                  onChange={(e) => setUpperLimit(e.target.value)}
                />
              </div>

              <div className="alert-field">
                <label className="alert-field-label" htmlFor="alert-lower-input">
                  Lower Limit (-%)
                </label>
                <input
                  id="alert-lower-input"
                  type="number"
                  step="0.1"
                  className="alert-input"
                  placeholder="e.g. -5.0"
                  value={lowerLimit}
                  onChange={(e) => setLowerLimit(e.target.value)}
                />
              </div>

              <button type="submit" className="alert-save-btn">
                SAVE
              </button>
            </form>
          </div>

          {/* Active Thresholds Card */}
          <div className="portfolio-main-card">
            <div className="section-title" style={{ marginBottom: 14 }}>Active Thresholds</div>
            <div style={{ overflowX: 'auto' }}>
              <table className="dash-table">
                <thead>
                  <tr>
                    <th style={{ textTransform: 'none' }}>Target</th>
                    <th style={{ textTransform: 'none' }}>Upper Boundary</th>
                    <th style={{ textTransform: 'none' }}>Lower Boundary</th>
                    <th style={{ textTransform: 'none' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {thresholds.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="empty-state">
                        No alert thresholds configured yet.
                      </td>
                    </tr>
                  ) : (
                    thresholds.map((t) => {
                      const liveStatus = computeStatus(t.symbol, t.upperLimit, t.lowerLimit, t.status);
                      const isTriggered = liveStatus === 'TRIGGERED';
                      return (
                        <tr key={t.id || t.symbol}>
                          <td className="stock-market-company">{t.symbol}</td>
                          <td className="gain-text">
                            {t.upperLimit >= 0 ? `+${t.upperLimit}%` : `${t.upperLimit}%`}
                          </td>
                          <td className="loss-text">{t.lowerLimit}%</td>
                          <td>
                            <span className={`status-pill ${isTriggered ? 'triggered' : 'active'}`}>
                              {liveStatus}
                            </span>
                          </td>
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
    </div>
  );
};

export default AlertSettings;
