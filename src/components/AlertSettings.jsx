import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import { API_BASE, getAuthHeaders, subscribeToPriceStream } from '../utils/marketFeed';
import { showSuccessAlert, showWarningAlert, showErrorAlert } from '../utils/alert';

const ALERTS_API_URL =
  import.meta.env.VITE_ALERTS_API_URL2 || 'http://10.7.21.93:8085';

const AlertSettings = ({ userName, userEmail, onLogout, holdings = [], setHoldings }) => {
  const navigate = useNavigate();
  const [selectedSymbol, setSelectedSymbol] = useState('');
  const [upperLimit, setUpperLimit] = useState('');
  const [lowerLimit, setLowerLimit] = useState('');
  const [thresholds, setThresholds] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingThresholds, setLoadingThresholds] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingThreshold, setEditingThreshold] = useState(null);

  const resolvedUserId = userEmail || localStorage.getItem('userEmail') || '';

  const mapThreshold = (item) => ({
    id: item.id ?? Date.now(),
    stockId: item.stockId ?? null,
    symbol: (item.tickerSymbol || item.symbol || '').toUpperCase(),
    upperLimit: item.upperThresholdPercent ?? item.upperLimit ?? null,
    lowerLimit: item.lowerThresholdPercent ?? item.lowerLimit ?? null,
    status: (item.status || 'ACTIVE').toUpperCase(),
  });

  useEffect(() => {
    document.body.style.overflow = 'auto';
    document.documentElement.style.overflow = 'auto';
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, []);

  // Load holdings from backend so dropdown matches MyPortfolio
  useEffect(() => {
    const controller = new AbortController();

    fetch(`${API_BASE}/api/portfolio/holdings`, {
      headers: getAuthHeaders(userEmail),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.holdings)) {
          setHoldings(
            data.holdings.map((h) => ({
              id: h.id,
              company: h.company || h.companyName,
              ticker: h.ticker || h.tickerSymbol,
              quantity: Number(h.quantity),
              buyPrice: Number(h.buyPrice),
              livePrice: Number(h.livePrice ?? h.currentPrice ?? h.buyPrice),
            }))
          );
        }
      })
      .catch(() => { });

    return () => controller.abort();
  }, [setHoldings, userEmail]);

  // Load saved alert thresholds from backend
  useEffect(() => {
    if (!resolvedUserId) return;
    const controller = new AbortController();
    setLoadingThresholds(true);

    fetch(
      `${ALERTS_API_URL}/api/v1/alerts/thresholds/users/${encodeURIComponent(resolvedUserId)}`,
      {
        headers: getAuthHeaders(resolvedUserId),
        signal: controller.signal,
      }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.thresholds)) {
          setThresholds(data.thresholds.map(mapThreshold));
        }
      })
      .catch(() => { })
      .finally(() => setLoadingThresholds(false));

    return () => controller.abort();
  }, [resolvedUserId]);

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

  const computeStatus = (symbol, upper, lower, fallbackStatus) => {
    const holding = (holdings || []).find(
      (h) => (h.ticker || h.tickerSymbol || '').toUpperCase() === symbol.toUpperCase()
    );
    if (!holding || !holding.buyPrice) return fallbackStatus || 'ACTIVE';
    const bp = Number(holding.buyPrice);
    const lp = Number(holding.livePrice ?? bp);
    const pct = bp > 0 ? ((lp - bp) / bp) * 100 : 0;
    if ((upper != null && pct >= upper) || (lower != null && pct <= lower)) return 'TRIGGERED';
    return 'ACTIVE';
  };

  const handleSave = async (e) => {
    e.preventDefault();

    if (!selectedSymbol) {
      showWarningAlert('Select Holding', 'Please select a stock from your portfolio.');
      return;
    }

    const hasUpper = upperLimit.trim() !== '';
    const hasLower = lowerLimit.trim() !== '';

    if (!hasUpper && !hasLower) {
      showWarningAlert('Add Limits', 'Please add at least an upper limit or a lower limit.');
      return;
    }

    const upper = hasUpper ? Number(upperLimit) : null;
    const lower = hasLower ? Number(lowerLimit) : null;

    if ((hasUpper && isNaN(upper)) || (hasLower && isNaN(lower))) {
      showWarningAlert('Invalid Limits', 'Please enter valid numeric limit values.');
      return;
    }

    if (hasUpper && hasLower && upper <= lower) {
      showWarningAlert('Invalid Range', 'Upper limit must be greater than lower limit.');
      return;
    }

    const sym = selectedSymbol.toUpperCase();
    const isEditing = Boolean(editingThreshold);
    const targetStock = editingThreshold?.stockId ?? sym;
    const url = isEditing
      ? `${ALERTS_API_URL}/api/v1/alerts/thresholds/users/${encodeURIComponent(resolvedUserId)}/stocks/${targetStock}`
      : `${ALERTS_API_URL}/api/v1/alerts/thresholds`;

    const payload = {
      userId: resolvedUserId,
      ...(isEditing && editingThreshold?.stockId != null ? { stockId: editingThreshold.stockId } : {}),
      tickerSymbol: sym,
      upperThresholdPercent: upper,
      lowerThresholdPercent: lower,
      status: isEditing ? editingThreshold.status || 'ACTIVE' : 'ACTIVE',
    };

    setSaving(true);
    try {
      const res = await fetch(url, {
        method: isEditing ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(resolvedUserId),
        },
        body: JSON.stringify(payload),
      });

      let data = null;
      try {
        data = await res.json();
      } catch {
        // Response had no JSON body
      }

      if (!res.ok) {
        showErrorAlert(
          isEditing ? 'Update Failed' : 'Save Failed',
          data?.message || data?.error || 'Failed to save alert threshold.'
        );
        return;
      }

      const saved = mapThreshold({
        id: data?.id ?? editingThreshold?.id ?? Date.now(),
        stockId: data?.stockId ?? editingThreshold?.stockId ?? null,
        tickerSymbol: data?.tickerSymbol || sym,
        upperThresholdPercent: data?.upperThresholdPercent ?? upper,
        lowerThresholdPercent: data?.lowerThresholdPercent ?? lower,
        status: data?.status || payload.status,
      });

      setThresholds((prev) => {
        const exists = prev.some((t) => t.symbol.toUpperCase() === saved.symbol);
        if (exists) {
          return prev.map((t) =>
            t.symbol.toUpperCase() === saved.symbol ? { ...t, ...saved } : t
          );
        }
        return [...prev, saved];
      });

      setEditingThreshold(null);
      setSelectedSymbol('');
      setUpperLimit('');
      setLowerLimit('');
      await showSuccessAlert(
        isEditing ? 'Alert Updated' : 'Alert Saved',
        `Threshold ${isEditing ? 'updated' : 'saved'} for ${saved.symbol}.`
      );
    } catch {
      showErrorAlert('Network Error', 'Cannot reach the alerts server. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleSelectSymbol = (symbol) => {
    setSelectedSymbol(symbol);
    if (!symbol) {
      setEditingThreshold(null);
      setUpperLimit('');
      setLowerLimit('');
      return;
    }

    const existing = thresholds.find(
      (t) => t.symbol.toUpperCase() === symbol.toUpperCase()
    );
    if (existing) {
      setEditingThreshold(existing);
      setUpperLimit(existing.upperLimit != null ? String(existing.upperLimit) : '');
      setLowerLimit(existing.lowerLimit != null ? String(existing.lowerLimit) : '');
    } else {
      setEditingThreshold(null);
      setUpperLimit('');
      setLowerLimit('');
    }
  };

  const startEdit = (threshold) => {
    setEditingThreshold(threshold);
    setSelectedSymbol(threshold.symbol);
    setUpperLimit(threshold.upperLimit != null ? String(threshold.upperLimit) : '');
    setLowerLimit(threshold.lowerLimit != null ? String(threshold.lowerLimit) : '');
  };

  const cancelEdit = () => {
    setEditingThreshold(null);
    setSelectedSymbol('');
    setUpperLimit('');
    setLowerLimit('');
  };

  const toggleAlertStatus = async (threshold) => {
    const nextStatus = threshold.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const targetStock = threshold.stockId ?? threshold.symbol;

    try {
      const res = await fetch(
        `${ALERTS_API_URL}/api/v1/alerts/thresholds/users/${encodeURIComponent(resolvedUserId)}/stocks/${targetStock}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            ...getAuthHeaders(resolvedUserId),
          },
          body: JSON.stringify({
            userId: resolvedUserId,
            ...(threshold.stockId != null ? { stockId: threshold.stockId } : {}),
            tickerSymbol: threshold.symbol,
            upperThresholdPercent: threshold.upperLimit,
            lowerThresholdPercent: threshold.lowerLimit,
            status: nextStatus,
          }),
        }
      );

      let data = null;
      try {
        data = await res.json();
      } catch {
        // Response had no JSON body
      }

      if (!res.ok) {
        showErrorAlert(
          'Status Update Failed',
          data?.message || data?.error || 'Failed to update alert status.'
        );
        return;
      }

      const updatedStatus = (data?.status || nextStatus).toUpperCase();
      setThresholds((prev) =>
        prev.map((t) =>
          t.symbol.toUpperCase() === threshold.symbol.toUpperCase()
            ? { ...t, status: updatedStatus }
            : t
        )
      );
    } catch {
      showErrorAlert('Network Error', 'Cannot reach the alerts server. Please try again.');
    }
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
                  onChange={(e) => handleSelectSymbol(e.target.value)}
                  disabled={saving}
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

              <div style={{ display: 'flex', gap: 8 }}>
                <button type="submit" className="alert-save-btn" disabled={saving}>
                  {saving ? 'SAVING...' : editingThreshold ? 'UPDATE' : 'SAVE'}
                </button>
                {editingThreshold && (
                  <button
                    type="button"
                    className="btn-upload-excel"
                    onClick={cancelEdit}
                    disabled={saving}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* Active Thresholds Card */}
          <div className="portfolio-main-card">
            <div className="stock-market-card-top" style={{ marginBottom: 14 }}>
              <div className="section-title">Active Thresholds</div>
              <input
                type="text"
                className="stock-search-input"
                placeholder="Search stock symbol..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search active thresholds"
              />
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="dash-table">
                <thead>
                  <tr>
                    <th style={{ textTransform: 'none' }}>Target</th>
                    <th style={{ textTransform: 'none' }}>Upper Boundary</th>
                    <th style={{ textTransform: 'none' }}>Lower Boundary</th>
                    <th style={{ textTransform: 'none' }}>Status</th>
                    <th style={{ textTransform: 'none' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingThresholds ? (
                    <tr>
                      <td colSpan={5} className="empty-state">
                        Loading alert thresholds...
                      </td>
                    </tr>
                  ) : thresholds.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="empty-state">
                        No alert thresholds configured yet.
                      </td>
                    </tr>
                  ) : (() => {
                    const q = searchQuery.trim().toLowerCase();
                    const visibleThresholds = q
                      ? thresholds.filter((t) => t.symbol.toLowerCase().includes(q))
                      : thresholds;

                    if (visibleThresholds.length === 0) {
                      return (
                        <tr>
                          <td colSpan={5} className="empty-state">
                            No thresholds match "{searchQuery}".
                          </td>
                        </tr>
                      );
                    }

                    return visibleThresholds.map((t) => {
                      const isActive = t.status === 'ACTIVE';
                      return (
                        <tr key={t.id || t.symbol}>
                          <td className="stock-market-company">{t.symbol}</td>
                          <td className="gain-text">
                            {t.upperLimit == null
                              ? '—'
                              : t.upperLimit >= 0
                                ? `+${t.upperLimit}%`
                                : `${t.upperLimit}%`}
                          </td>
                          <td className="loss-text">
                            {t.lowerLimit == null ? '—' : `${t.lowerLimit}%`}
                          </td>
                          <td>
                            <button
                              type="button"
                              className={`status-pill status-pill-btn ${isActive ? 'active' : 'inactive'}`}
                              onClick={() => toggleAlertStatus(t)}
                              title={isActive ? 'Click to disable alert' : 'Click to enable alert'}
                              aria-label={`Toggle ${t.symbol} alert status`}
                            >
                              {t.status}
                            </button>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="action-edit"
                              onClick={() => startEdit(t)}
                            >
                              Edit
                            </button>
                          </td>
                        </tr>
                      );
                    });
                  })()}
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
