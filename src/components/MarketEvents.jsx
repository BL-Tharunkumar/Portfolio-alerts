import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import { resolveUserId } from '../utils/alertHistory';
import {
  fetchMarketEventsDashboard,
  fetchMarketEventDetail,
  markMarketEventRead,
  acknowledgeMarketEvent,
  markAllMarketEventsRead,
  clearAllMarketEvents,
  clearMarketEventById,
  updateMarketEventPreferences,
  triggerMarketEventDemo,
  subscribeToMarketEventStream,
} from '../utils/marketEvents';
import { showSuccessAlert, showErrorAlert } from '../utils/alert';

const SIMULATOR_API =
  import.meta.env.VITE_SIMULATOR_API_BASE_URL || import.meta.env.VITE_SIMULATOR_API_URL || '';

const CategoryIcon = ({ category }) => {
  if (category === 'VOLUME_SPIKE') {
    return (
      <div className="market-event-icon is-volume" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="20" x2="18" y2="10" />
          <line x1="12" y1="20" x2="12" y2="4" />
          <line x1="6" y1="20" x2="6" y2="14" />
        </svg>
      </div>
    );
  }
  if (category === 'VOLATILITY') {
    return (
      <div className="market-event-icon is-volatility" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
        </svg>
      </div>
    );
  }
  return (
    <div className="market-event-icon is-price" aria-hidden="true">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3v18" />
        <polyline points="8 7 12 3 16 7" />
        <polyline points="8 17 12 21 16 17" />
      </svg>
    </div>
  );
};

const DEFAULT_PREFS = {
  priceMovementEnabled: true,
  volumeSpikeEnabled: true,
  volatilityEnabled: true,
  minSeverity: 'LOW',
  inAppEnabled: true,
  emailEnabled: false,
  pushStreamEnabled: true,
  cooldownSeconds: 60,
  portfolioOnly: true,
};

const formatValueWithUnit = (val, unit) => {
  if (val == null || val === '') return 'N/A';
  const num = Number(val);
  if (Number.isNaN(num)) return String(val);
  if (unit === 'x') return `${num.toLocaleString('en-IN')}`;
  if (unit === '%') return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return `${num.toFixed(2)}${unit ? ` ${unit}` : ''}`;
};

const MarketEvents = ({ userName, userEmail, onLogout, holdings = [] }) => {
  const resolvedUserId = resolveUserId(userEmail);

  const [summary, setSummary] = useState({
    totalEvents: 0,
    unreadCount: 0,
    highSeverityCount: 0,
    priceMovementCount: 0,
    volumeSignalCount: 0,
    volatilityCount: 0,
  });
  const [events, setEvents] = useState([]);
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const [disclaimer, setDisclaimer] = useState(
    'Informational portfolio analytics and market signals based on rolling price/volume baselines. They do not guarantee future performance or constitute personalised investment advice.'
  );

  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [stockFilter, setStockFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [loading, setLoading] = useState(true);
  const [sseConnected, setSseConnected] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [runningScan, setRunningScan] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    document.body.style.overflow = 'auto';
    document.documentElement.style.overflow = 'auto';
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, []);

  const loadDashboard = useCallback(
    async (signal) => {
      if (!resolvedUserId) {
        setLoading(false);
        return;
      }
      try {
        const data = await fetchMarketEventsDashboard(
          resolvedUserId,
          {
            category: categoryFilter,
            severity: severityFilter,
            ticker: stockFilter,
            status: statusFilter,
          },
          signal
        );
        if (data) {
          if (data.summary) setSummary(data.summary);
          if (Array.isArray(data.events)) setEvents(data.events);
          if (data.preferences) setPrefs({ ...DEFAULT_PREFS, ...data.preferences });
          if (data.disclaimer) setDisclaimer(data.disclaimer);
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          // Keep existing view if transient network error occurs
        }
      } finally {
        setLoading(false);
      }
    },
    [resolvedUserId, categoryFilter, severityFilter, stockFilter, statusFilter]
  );

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    loadDashboard(controller.signal);
    return () => controller.abort();
  }, [loadDashboard]);

  useEffect(() => {
    if (!resolvedUserId) return;
    return subscribeToMarketEventStream(resolvedUserId, {
      onConnected: (ok) => setSseConnected(ok),
      onInitialDashboard: (data) => {
        if (!data) return;
        if (
          categoryFilter === 'ALL' &&
          severityFilter === 'ALL' &&
          !stockFilter &&
          statusFilter === 'ALL'
        ) {
          if (data.summary) setSummary(data.summary);
          if (Array.isArray(data.events)) setEvents(data.events);
        }
        if (data.preferences) setPrefs({ ...DEFAULT_PREFS, ...data.preferences });
        setLoading(false);
      },
      onNewEvent: (newEvent) => {
        const matchesCat = categoryFilter === 'ALL' || newEvent.category === categoryFilter;
        const matchesSev = severityFilter === 'ALL' || newEvent.severity === severityFilter;
        const matchesStock =
          !stockFilter.trim() ||
          (newEvent.tickerSymbol || '').toUpperCase().includes(stockFilter.trim().toUpperCase());
        const matchesStatus = statusFilter === 'ALL' || newEvent.status === statusFilter;

        if (matchesCat && matchesSev && matchesStock && matchesStatus) {
          setEvents((prev) => [newEvent, ...prev.filter((e) => e.id !== newEvent.id)]);
        }
        loadDashboard();
      },
    });
  }, [resolvedUserId, categoryFilter, severityFilter, stockFilter, statusFilter, loadDashboard]);

  const handleMarkRead = async (eventItem) => {
    setBusyId(eventItem.id);
    try {
      const updated = await markMarketEventRead(resolvedUserId, eventItem.id);
      setEvents((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
      if (selectedEvent?.id === updated.id) setSelectedEvent(updated);
      loadDashboard();
    } catch (err) {
      showErrorAlert('Update Failed', err.message || 'Could not mark event as read.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAcknowledge = async (eventItem) => {
    setBusyId(eventItem.id);
    try {
      const updated = await acknowledgeMarketEvent(resolvedUserId, eventItem.id);
      setEvents((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
      if (selectedEvent?.id === updated.id) setSelectedEvent(updated);
      loadDashboard();
    } catch (err) {
      showErrorAlert('Acknowledge Failed', err.message || 'Could not acknowledge event.');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllMarketEventsRead(resolvedUserId);
      await loadDashboard();
    } catch (err) {
      showErrorAlert('Action Failed', err.message || 'Could not mark all events read.');
    }
  };

  const handleClearAll = async () => {
    try {
      await clearAllMarketEvents(resolvedUserId);
      setEvents([]);
      setSelectedEvent(null);
      await loadDashboard();
    } catch (err) {
      showErrorAlert('Clear Failed', err.message || 'Could not clear market events.');
    }
  };

  const handleDismissOne = async (eventItem) => {
    setBusyId(eventItem.id);
    try {
      await clearMarketEventById(resolvedUserId, eventItem.id);
      setEvents((prev) => prev.filter((e) => e.id !== eventItem.id));
      if (selectedEvent?.id === eventItem.id) setSelectedEvent(null);
      loadDashboard();
    } catch (err) {
      showErrorAlert('Dismiss Failed', err.message || 'Could not remove event.');
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenDetail = async (eventItem) => {
    setSelectedEvent(eventItem);
    try {
      const fresh = await fetchMarketEventDetail(resolvedUserId, eventItem.id);
      setSelectedEvent(fresh);
    } catch {
      // Fall back to already loaded item
    }
  };

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      const saved = await updateMarketEventPreferences(resolvedUserId, {
        priceMovementEnabled: prefs.priceMovementEnabled,
        volumeSpikeEnabled: prefs.volumeSpikeEnabled,
        volatilityEnabled: prefs.volatilityEnabled,
        minSeverity: prefs.minSeverity,
        inAppEnabled: prefs.inAppEnabled,
        emailEnabled: prefs.emailEnabled,
        pushStreamEnabled: prefs.pushStreamEnabled,
        cooldownSeconds: Number(prefs.cooldownSeconds ?? 60),
        portfolioOnly: prefs.portfolioOnly,
      });
      setPrefs({ ...DEFAULT_PREFS, ...saved });
      setShowPreferences(false);
      await showSuccessAlert('Preferences Saved', 'Market event notification settings updated.');
    } catch (err) {
      showErrorAlert('Save Failed', err.message || 'Could not save preferences.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleRunDemoScan = async () => {
    setRunningScan(true);
    let backendCount = 0;
    let simSignals = [];
    try {
      try {
        const res = await triggerMarketEventDemo(resolvedUserId);
        backendCount = res?.generatedCount ?? 0;
      } catch {
        // Continue with simulator scan even if backend demo endpoint fails
      }

      try {
        const simRes = await fetch(`${SIMULATOR_API}/api/simulator/prices`);
        if (simRes.ok) {
          const simData = await simRes.json();
          const list = Array.isArray(simData) ? simData : [];
          const holdingTickers = new Set(
            (holdings || []).map((h) => (h.ticker || h.tickerSymbol || '').toUpperCase()).filter(Boolean)
          );
          const candidates = holdingTickers.size > 0
            ? list.filter((s) => holdingTickers.has((s.symbol || s.tickerSymbol || '').toUpperCase()))
            : list.slice(0, 5);

          simSignals = candidates.map((s, idx) => {
            const sym = (s.symbol || s.tickerSymbol || '').toUpperCase();
            const price = Number(s.price ?? s.currentPrice ?? 0);
            const changePct = Number(s.changePercent ?? s.percentChange ?? 0);
            const isDrop = changePct < 0;
            return {
              id: `sim-${sym}-${Date.now()}-${idx}`,
              tickerSymbol: sym,
              eventType: isDrop ? 'PRICE_DROP' : 'PRICE_SURGE',
              severity: Math.abs(changePct) >= 5 ? 'HIGH' : 'MEDIUM',
              status: 'UNREAD',
              title: `${sym} Simulator Signal (${changePct >= 0 ? '+' : ''}${changePct.toFixed(2)}%)`,
              message: `Simulator price for ${sym} is ₹${price.toFixed(2)} (${changePct >= 0 ? '+' : ''}${changePct.toFixed(2)}%).`,
              currentPrice: price,
              changePercent: changePct,
              detectedAt: new Date().toISOString(),
              source: 'SIMULATOR',
            };
          });
        }
      } catch {
        // Ignore simulator fetch errors
      }

      await loadDashboard();
      if (simSignals.length > 0) {
        setEvents((prev) => [...simSignals, ...prev]);
      }

      const totalDetected = backendCount + simSignals.length;
      await showSuccessAlert(
        'Signal Scan Complete',
        `Detected ${totalDetected} market signal(s) (${backendCount} live, ${simSignals.length} simulator).`
      );
    } catch (err) {
      showErrorAlert('Scan Failed', err.message || 'Unable to run signal scan.');
    } finally {
      setRunningScan(false);
    }
  };

  const stockOptions = useMemo(() => {
    const syms = new Set();
    (holdings || []).forEach((h) => {
      const t = (h.ticker || h.tickerSymbol || '').toUpperCase();
      if (t) syms.add(t);
    });
    events.forEach((e) => {
      if (e.tickerSymbol) syms.add(e.tickerSymbol.toUpperCase());
    });
    return Array.from(syms).sort();
  }, [holdings, events]);

  return (
    <div className="dashboard-layout">
      <Sidebar userName={userName} userEmail={userEmail} onLogout={onLogout} />

      <div className="dashboard-main">
        <Topbar title="Market Events" feedLabel={sseConnected ? 'NSE Live Feed' : 'Market feed'} />

        <div className="dashboard-content">
          <div className="market-events-header-row">
            <h1 className="page-heading" style={{ marginBottom: 0 }}>Market Events</h1>
            <div className="market-events-header-actions">
              <button
                type="button"
                className="btn-upload-excel"
                onClick={handleRunDemoScan}
                disabled={runningScan}
              >
                {runningScan ? 'Scanning...' : 'Run Signal Scan'}
              </button>
              <button
                type="button"
                className="btn-upload-excel"
                onClick={() => setShowPreferences((prev) => !prev)}
              >
                {showPreferences ? 'Hide Preferences' : 'Notification Preferences'}
              </button>
            </div>
          </div>

          {/* Informational Disclaimer Banner */}
          <div className="health-info-banner" style={{ marginTop: 14 }}>
            {disclaimer}
          </div>

          {/* 4 Summary Cards matching US12 Dashboard */}
          <div className="stat-cards-row">
            <div className="stat-card">
              <div className="stat-card-label">Events detected</div>
              <div className="stat-card-value">{summary.totalEvents ?? 0}</div>
              <div className="stat-card-sub">{summary.unreadCount ?? 0} unread signal(s)</div>
            </div>

            <div className="stat-card">
              <div className="stat-card-label">High severity</div>
              <div className="stat-card-value">{summary.highSeverityCount ?? 0}</div>
              <div className="stat-card-sub">High &amp; critical alerts</div>
            </div>

            <div className="stat-card">
              <div className="stat-card-label">Price movement signals</div>
              <div className="stat-card-value">{summary.priceMovementCount ?? 0}</div>
              <div className="stat-card-sub">Rolling price deviations</div>
            </div>

            <div className="stat-card">
              <div className="stat-card-label">Volume signals</div>
              <div className="stat-card-value">{summary.volumeSignalCount ?? 0}</div>
              <div className="stat-card-sub">
                Volatility signals: {summary.volatilityCount ?? 0}
              </div>
            </div>
          </div>

          {/* Notification Preferences Card */}
          {showPreferences && (
            <div className="portfolio-main-card" style={{ marginBottom: 18 }}>
              <div className="portfolio-card-top" style={{ marginBottom: 14 }}>
                <div>
                  <div className="section-title">Notification preferences</div>
                  <div className="section-sub">
                    Configure event categories, minimum severity, email delivery, and duplicate cooldown
                  </div>
                </div>
              </div>

              <form onSubmit={handleSavePreferences} className="market-pref-form">
                <div className="market-pref-grid">
                  <label className="market-pref-check">
                    <input
                      type="checkbox"
                      checked={Boolean(prefs.priceMovementEnabled)}
                      onChange={(e) => setPrefs((p) => ({ ...p, priceMovementEnabled: e.target.checked }))}
                    />
                    <span>Price Movement Events</span>
                  </label>

                  <label className="market-pref-check">
                    <input
                      type="checkbox"
                      checked={Boolean(prefs.volumeSpikeEnabled)}
                      onChange={(e) => setPrefs((p) => ({ ...p, volumeSpikeEnabled: e.target.checked }))}
                    />
                    <span>Volume Spike Signals</span>
                  </label>

                  <label className="market-pref-check">
                    <input
                      type="checkbox"
                      checked={Boolean(prefs.volatilityEnabled)}
                      onChange={(e) => setPrefs((p) => ({ ...p, volatilityEnabled: e.target.checked }))}
                    />
                    <span>Volatility Alerts</span>
                  </label>

                  <label className="market-pref-check">
                    <input
                      type="checkbox"
                      checked={Boolean(prefs.inAppEnabled)}
                      onChange={(e) => setPrefs((p) => ({ ...p, inAppEnabled: e.target.checked }))}
                    />
                    <span>In-App Notifications</span>
                  </label>

                  <label className="market-pref-check">
                    <input
                      type="checkbox"
                      checked={Boolean(prefs.pushStreamEnabled)}
                      onChange={(e) => setPrefs((p) => ({ ...p, pushStreamEnabled: e.target.checked }))}
                    />
                    <span>Real-time SSE Updates</span>
                  </label>

                  <label className="market-pref-check">
                    <input
                      type="checkbox"
                      checked={Boolean(prefs.emailEnabled)}
                      onChange={(e) => setPrefs((p) => ({ ...p, emailEnabled: e.target.checked }))}
                    />
                    <span>Email Notifications</span>
                  </label>

                  <label className="market-pref-check">
                    <input
                      type="checkbox"
                      checked={Boolean(prefs.portfolioOnly)}
                      onChange={(e) => setPrefs((p) => ({ ...p, portfolioOnly: e.target.checked }))}
                    />
                    <span>Portfolio Holdings Only</span>
                  </label>
                </div>

                <div className="market-pref-inputs">
                  <div className="alert-field">
                    <label className="alert-field-label" htmlFor="pref-min-severity">
                      Minimum Severity
                    </label>
                    <select
                      id="pref-min-severity"
                      className="alert-input"
                      value={prefs.minSeverity || 'LOW'}
                      onChange={(e) => setPrefs((p) => ({ ...p, minSeverity: e.target.value }))}
                    >
                      <option value="LOW">LOW (All signals)</option>
                      <option value="MEDIUM">MEDIUM &amp; above</option>
                      <option value="HIGH">HIGH &amp; CRITICAL</option>
                      <option value="CRITICAL">CRITICAL only</option>
                    </select>
                  </div>

                  <div className="alert-field">
                    <label className="alert-field-label" htmlFor="pref-cooldown">
                      Duplicate Cooldown (seconds)
                    </label>
                    <input
                      id="pref-cooldown"
                      type="number"
                      min="0"
                      max="86400"
                      className="alert-input"
                      value={prefs.cooldownSeconds ?? 60}
                      onChange={(e) => setPrefs((p) => ({ ...p, cooldownSeconds: e.target.value }))}
                    />
                  </div>

                  <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                    <button type="submit" className="btn-add-stock" disabled={savingPrefs}>
                      {savingPrefs ? 'Saving...' : 'Save preferences'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}

          {/* Main Market Event Detection Card */}
          <div className="portfolio-main-card">
            <div className="portfolio-card-top" style={{ flexWrap: 'wrap', gap: 12 }}>
              <div>
                <div className="section-title">Market event detection</div>
                <div className="section-sub">Detected events for stocks in your portfolio</div>
              </div>

              <div className="market-events-filters">
                <select
                  aria-label="Filter by category"
                  className="market-filter-select"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="ALL">All events</option>
                  <option value="PRICE_MOVEMENT">Price movement</option>
                  <option value="VOLUME_SPIKE">Volume spike</option>
                  <option value="VOLATILITY">Volatility</option>
                </select>

                <select
                  aria-label="Filter by severity"
                  className="market-filter-select"
                  value={severityFilter}
                  onChange={(e) => setSeverityFilter(e.target.value)}
                >
                  <option value="ALL">All severities</option>
                  <option value="CRITICAL">CRITICAL</option>
                  <option value="HIGH">HIGH</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="LOW">LOW</option>
                </select>

                <select
                  aria-label="Filter by stock"
                  className="market-filter-select"
                  value={stockFilter}
                  onChange={(e) => setStockFilter(e.target.value)}
                >
                  <option value="">All stocks</option>
                  {stockOptions.map((sym) => (
                    <option key={sym} value={sym}>
                      {sym}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by status"
                  className="market-filter-select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="ALL">All status</option>
                  <option value="UNREAD">Unread (New)</option>
                  <option value="READ">Read</option>
                  <option value="ACKNOWLEDGED">Acknowledged</option>
                </select>

                <button
                  type="button"
                  className="btn-upload-excel"
                  onClick={handleMarkAllRead}
                  disabled={summary.unreadCount === 0}
                >
                  Mark all read
                </button>

                <button
                  type="button"
                  className="btn-upload-excel"
                  onClick={handleClearAll}
                  disabled={events.length === 0}
                >
                  Clear events
                </button>
              </div>
            </div>

            {loading ? (
              <div className="empty-state" style={{ padding: '40px 16px' }}>
                Loading market events...
              </div>
            ) : events.length === 0 ? (
              <div className="empty-state" style={{ padding: '40px 16px' }}>
                No market events detected matching the selected filters. Click &ldquo;Run Signal Scan&rdquo; or wait for live market updates.
              </div>
            ) : (
              <div className="market-event-list">
                {events.map((item) => (
                  <div
                    key={item.id}
                    className={`market-event-row${item.status === 'UNREAD' ? ' is-unread' : ''}`}
                  >
                    <div className="market-event-left" onClick={() => handleOpenDetail(item)} role="button" tabIndex={0}>
                      <CategoryIcon category={item.category} />

                      <div className="market-event-body">
                        <div className="market-event-title-line">
                          <span className="market-event-title">
                            {item.tickerSymbol} &middot; {item.title}
                          </span>
                          <span className={`market-sev-badge sev-${(item.severity || 'LOW').toLowerCase()}`}>
                            {item.severity}
                          </span>
                          {item.status === 'UNREAD' && (
                            <span className="market-state-badge is-new">New</span>
                          )}
                          {item.status === 'READ' && (
                            <span className="market-state-badge is-read">Read</span>
                          )}
                          {item.status === 'ACKNOWLEDGED' && (
                            <span className="market-state-badge is-ack">Acknowledged</span>
                          )}
                          {item.portfolioLinked && (
                            <span className="market-state-badge is-linked">Portfolio holding</span>
                          )}
                        </div>

                        <div className="market-event-desc">{item.description}</div>
                        <div className="market-event-time">{item.displayTimestamp || item.detectedAt}</div>
                      </div>
                    </div>

                    <div className="market-event-actions">
                      <button
                        type="button"
                        className="market-action-btn"
                        onClick={() => handleOpenDetail(item)}
                      >
                        Details
                      </button>

                      {item.status === 'UNREAD' && (
                        <button
                          type="button"
                          className="market-action-btn"
                          onClick={() => handleMarkRead(item)}
                          disabled={busyId === item.id}
                        >
                          Mark read
                        </button>
                      )}

                      {item.status !== 'ACKNOWLEDGED' && (
                        <button
                          type="button"
                          className="market-action-btn"
                          onClick={() => handleAcknowledge(item)}
                          disabled={busyId === item.id}
                        >
                          Acknowledge
                        </button>
                      )}

                      <button
                        type="button"
                        className="alert-history-close"
                        onClick={() => handleDismissOne(item)}
                        disabled={busyId === item.id}
                        aria-label="Clear event"
                        title="Clear event"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Event Detail Modal */}
          {selectedEvent && (
            <div className="market-detail-backdrop" onClick={() => setSelectedEvent(null)}>
              <div className="market-detail-modal" onClick={(e) => e.stopPropagation()}>
                <div className="market-detail-header">
                  <div>
                    <div className="market-detail-kicker">
                      {selectedEvent.categoryLabel || selectedEvent.category} &middot; {selectedEvent.severity}
                    </div>
                    <h2 className="market-detail-title">
                      {selectedEvent.tickerSymbol} — {selectedEvent.title}
                    </h2>
                  </div>
                  <button
                    type="button"
                    className="alert-history-close"
                    onClick={() => setSelectedEvent(null)}
                    aria-label="Close detail view"
                  >
                    ✕
                  </button>
                </div>

                <p className="market-detail-desc">{selectedEvent.description}</p>

                <div className="market-detail-grid">
                  <div className="whatif-metric">
                    <div className="whatif-metric-label">Observed Value</div>
                    <div className="whatif-metric-value" style={{ fontSize: '1.05rem' }}>
                      {formatValueWithUnit(selectedEvent.observedValue, selectedEvent.metricUnit)}
                    </div>
                  </div>
                  <div className="whatif-metric">
                    <div className="whatif-metric-label">Comparison Baseline</div>
                    <div className="whatif-metric-value" style={{ fontSize: '1.05rem' }}>
                      {formatValueWithUnit(selectedEvent.baselineValue, selectedEvent.metricUnit)}
                    </div>
                  </div>
                  <div className="whatif-metric">
                    <div className="whatif-metric-label">Deviation</div>
                    <div className="whatif-metric-value" style={{ fontSize: '1.05rem' }}>
                      {selectedEvent.deviationPercent != null ? `${Number(selectedEvent.deviationPercent).toFixed(2)}%` : 'N/A'}
                    </div>
                  </div>
                  <div className="whatif-metric">
                    <div className="whatif-metric-label">Current Price</div>
                    <div className="whatif-metric-value" style={{ fontSize: '1.05rem' }}>
                      {selectedEvent.currentPrice != null ? `₹${Number(selectedEvent.currentPrice).toFixed(2)}` : 'N/A'}
                    </div>
                  </div>
                  <div className="whatif-metric">
                    <div className="whatif-metric-label">Portfolio Holding Link</div>
                    <div className="whatif-metric-value" style={{ fontSize: '0.95rem' }}>
                      {selectedEvent.portfolioLinked
                        ? `Linked (Holding #${selectedEvent.holdingId ?? 'Active'})`
                        : 'Watchlist / Market'}
                    </div>
                  </div>
                  <div className="whatif-metric">
                    <div className="whatif-metric-label">Notification Delivery</div>
                    <div className="whatif-metric-value" style={{ fontSize: '0.95rem' }}>
                      {selectedEvent.notificationStatus || (selectedEvent.emailSent ? 'IN_APP_AND_EMAIL_SENT' : 'IN_APP_SENT')}
                    </div>
                  </div>
                </div>

                <div className="market-detail-footer">
                  <span className="market-event-time">
                    Detected: {selectedEvent.displayTimestamp || selectedEvent.detectedAt}
                  </span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {selectedEvent.status === 'UNREAD' && (
                      <button
                        type="button"
                        className="btn-upload-excel"
                        onClick={() => handleMarkRead(selectedEvent)}
                      >
                        Mark read
                      </button>
                    )}
                    {selectedEvent.status !== 'ACKNOWLEDGED' && (
                      <button
                        type="button"
                        className="btn-add-stock"
                        onClick={() => handleAcknowledge(selectedEvent)}
                      >
                        Acknowledge
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MarketEvents;