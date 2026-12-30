import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import { API_BASE, getAuthHeaders, subscribeToPriceStream } from '../utils/marketFeed';
import { ALERTS_API_URL, resolveUserId } from '../utils/alertHistory';

const SIMULATOR_API =
  import.meta.env.VITE_SIMULATOR_API_BASE_URL || import.meta.env.VITE_SIMULATOR_API_URL || '';

const fmt = (val) => {
  if (val == null || isNaN(val)) return '₹0.00';
  return '₹' + Number(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const formatRelativeTime = (ts) => {
  if (!ts) return 'Waiting...';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 5) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  return `${mins}m ago`;
};

const LiveMonitor = ({ userName, userEmail, onLogout, holdings = [], setHoldings }) => {
  const navigate = useNavigate();
  const [isPaused, setIsPaused] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [priceUpdates, setPriceUpdates] = useState(0);
  const [thresholdsBySymbol, setThresholdsBySymbol] = useState({});
  const [simPrices, setSimPrices] = useState({});
  const [tickMeta, setTickMeta] = useState({});
  const [, setClockTick] = useState(0);

  const isPausedRef = useRef(isPaused);
  const latestPricesRef = useRef({});

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    document.body.style.overflow = 'auto';
    document.documentElement.style.overflow = 'auto';
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, []);

  useEffect(() => {
    const id = setInterval(() => setClockTick((c) => c + 1), 5000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let active = true;
    const fetchSim = async () => {
      try {
        const res = await fetch(`${SIMULATOR_API}/api/simulator/prices`);
        if (!res.ok || !active) return;
        const data = await res.json().catch(() => null);
        if (Array.isArray(data) && active) {
          const map = {};
          data.forEach((s) => {
            const sym = (s.symbol || s.tickerSymbol || '').toUpperCase();
            const p = Number(s.price ?? s.currentPrice ?? 0);
            if (sym && p > 0) map[sym] = p;
          });
          setSimPrices(map);
        }
      } catch {
        // ignore
      }
    };
    fetchSim();
    const timer = setInterval(fetchSim, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const resolvedUserId = resolveUserId(userEmail);

  // Load holdings, initial live prices, and user's alert thresholds
  useEffect(() => {
    const controller = new AbortController();

    const loadInitialData = async () => {
      try {
        const [pricesRes, holdingsRes, alertsRes] = await Promise.all([
          fetch(`${API_BASE}/api/stocks/prices`, { signal: controller.signal }).catch(() => null),
          fetch(`${API_BASE}/api/portfolio/holdings`, {
            headers: getAuthHeaders(resolvedUserId),
            signal: controller.signal,
          }).catch(() => null),
          resolvedUserId
            ? fetch(
              `${ALERTS_API_URL}/api/v1/alerts/thresholds/users/${encodeURIComponent(resolvedUserId)}`,
              { headers: getAuthHeaders(resolvedUserId), signal: controller.signal }
            ).catch(() => null)
            : Promise.resolve(null),
        ]);

        const priceMap = {};
        if (pricesRes?.ok) {
          const pricesData = await pricesRes.json().catch(() => null);
          if (Array.isArray(pricesData)) {
            pricesData.forEach((s) => {
              const sym = (s.symbol || s.tickerSymbol || '').toUpperCase();
              const price = Number(s.price ?? s.currentPrice ?? 0);
              if (sym && price > 0) priceMap[sym] = price;
            });
            latestPricesRef.current = { ...latestPricesRef.current, ...priceMap };
            setIsConnected(pricesData.length > 0);
          }
        }

        if (holdingsRes?.ok) {
          const holdingsData = await holdingsRes.json().catch(() => null);
          if (Array.isArray(holdingsData?.holdings)) {
            const now = Date.now();
            const initialMeta = {};
            const mapped = holdingsData.holdings.map((h) => {
              const sym = (h.ticker || h.tickerSymbol || '').toUpperCase();
              const live = priceMap[sym] ?? Number(h.livePrice ?? h.currentPrice ?? h.buyPrice);
              initialMeta[sym] = { prevPrice: live, updatedAt: now };
              return {
                id: h.id,
                company: h.company || h.companyName,
                ticker: sym,
                quantity: Number(h.quantity),
                buyPrice: Number(h.buyPrice),
                livePrice: live,
              };
            });
            setHoldings(mapped);
            setTickMeta((prev) => ({ ...initialMeta, ...prev }));
          }
        }

        if (alertsRes?.ok) {
          const alertsData = await alertsRes.json().catch(() => null);
          if (Array.isArray(alertsData?.thresholds)) {
            const map = {};
            alertsData.thresholds.forEach((t) => {
              const sym = (t.tickerSymbol || t.symbol || '').toUpperCase();
              if (sym) {
                map[sym] = {
                  upper: t.upperThresholdPercent ?? null,
                  lower: t.lowerThresholdPercent ?? null,
                  status: (t.status || 'ACTIVE').toUpperCase(),
                };
              }
            });
            setThresholdsBySymbol(map);
          }
        }
      } catch {
        // Ignore abort errors
      }
    };

    loadInitialData();
    return () => controller.abort();
  }, [resolvedUserId, setHoldings]);

  // Subscribe to Kafka SSE stream for real-time price updates
  useEffect(() => {
    return subscribeToPriceStream(({ symbol, price }) => {
      if (isPausedRef.current) return;

      const prevKnown = latestPricesRef.current[symbol];
      latestPricesRef.current[symbol] = price;
      setIsConnected(true);
      setPriceUpdates((c) => c + 1);

      setTickMeta((prev) => ({
        ...prev,
        [symbol]: {
          prevPrice: prevKnown ?? prev[symbol]?.prevPrice ?? price,
          updatedAt: Date.now(),
        },
      }));

      setHoldings((prev) =>
        (prev || []).map((h) => {
          if ((h.ticker || h.tickerSymbol || '').toUpperCase() !== symbol) return h;
          const qty = Number(h.quantity || 0);
          const bp = Number(h.buyPrice || 0);
          const mv = qty * price;
          return { ...h, livePrice: price, marketValue: mv, gainLoss: mv - qty * bp };
        })
      );
    });
  }, [setHoldings]);

  const rows = useMemo(() => {
    const safeHoldings = (holdings || []).filter(
      (h) => (h.ticker || h.tickerSymbol) && Number(h.quantity) > 0
    );
    return safeHoldings.map((h) => {
      const sym = (h.ticker || h.tickerSymbol || '').toUpperCase();
      const qty = Number(h.quantity || 0);
      const buyPrice = Number(h.buyPrice || 0);
      const livePrice = Number(h.livePrice ?? latestPricesRef.current[sym] ?? buyPrice);
      const invested = qty * buyPrice;
      const valuation = qty * livePrice;
      const gainLoss = valuation - invested;
      const gainLossPct = invested > 0 ? (gainLoss / invested) * 100 : 0;

      const threshold = thresholdsBySymbol[sym];
      let alertState = 'NO_THRESHOLD';
      let alertLabel = 'No Threshold';
      if (threshold) {
        if (threshold.status === 'INACTIVE') {
          alertState = 'INACTIVE';
          alertLabel = 'Inactive';
        } else {
          const upperHit = threshold.upper != null && gainLossPct >= Number(threshold.upper);
          const lowerHit = threshold.lower != null && gainLossPct <= Number(threshold.lower);
          if (upperHit) {
            alertState = 'TRIGGERED';
            alertLabel = `Crossed Upper (+${threshold.upper}%)`;
          } else if (lowerHit) {
            alertState = 'TRIGGERED';
            alertLabel = `Crossed Lower (${threshold.lower}%)`;
          } else {
            alertState = 'MONITORING';
            alertLabel = 'Monitoring';
          }
        }
      }

      return {
        id: h.id || sym,
        symbol: sym,
        company: h.company || h.companyName || sym,
        qty,
        buyPrice,
        livePrice,
        valuation,
        invested,
        gainLoss,
        gainLossPct,
        alertState,
        alertLabel,
        updatedAt: tickMeta[sym]?.updatedAt,
      };
    });
  }, [holdings, thresholdsBySymbol, tickMeta]);

  const overall = useMemo(() => {
    const totalValuation = rows.reduce((sum, r) => sum + r.valuation, 0);
    const totalInvested = rows.reduce((sum, r) => sum + r.invested, 0);
    const totalGainLoss = totalValuation - totalInvested;
    const totalGainLossPct = totalInvested > 0 ? (totalGainLoss / totalInvested) * 100 : 0;
    const triggeredCount = rows.filter((r) => r.alertState === 'TRIGGERED').length;
    return { totalValuation, totalInvested, totalGainLoss, totalGainLossPct, triggeredCount };
  }, [rows]);

  return (
    <div className="dashboard-layout">
      <Sidebar userName={userName} userEmail={userEmail} onLogout={onLogout} />

      <div className="dashboard-main">
        <Topbar
          title="Live Monitor"
          feedLabel={isPaused ? 'Stream Paused' : isConnected ? 'NSE Live Feed' : 'Connecting...'}
        />

        <div className="dashboard-content">
          <h1 className="page-heading">Live Monitor</h1>

          {/* 4 KPI Stat Cards */}
          <div className="stat-cards-row">
            <div className="stat-card">
              <div className="stat-card-label">Connection status</div>
              <div
                className="stat-card-value"
                style={{
                  color: isPaused ? '#d97706' : isConnected ? '#16a34a' : '#64748b',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: '1.35rem',
                }}
              >
                <span style={{ fontSize: '0.85rem' }}>●</span>
                {isPaused ? 'Paused' : isConnected ? 'Connected' : 'Connecting'}
              </div>
              <div className="stat-card-sub">{priceUpdates} price updates this session</div>
            </div>

            <div className="stat-card">
              <div className="stat-card-label">Overall valuation</div>
              <div className="stat-card-value">{fmt(overall.totalValuation)}</div>
              <div className="stat-card-sub">
                {rows.length} {rows.length === 1 ? 'stock' : 'stocks'} in your portfolio
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-card-label">Overall gain / loss</div>
              <div
                className={`stat-card-value ${overall.totalGainLoss < 0 ? 'is-loss' : ''}`}
                style={{ color: overall.totalGainLoss >= 0 ? '#16a34a' : '#dc2626' }}
              >
                {overall.totalGainLoss >= 0 ? '+' : ''}{fmt(overall.totalGainLoss)}
              </div>
              <div className="stat-card-sub">
                {overall.totalGainLossPct >= 0 ? '+' : ''}{overall.totalGainLossPct.toFixed(2)}% vs invested ({fmt(overall.totalInvested)})
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-card-label">Triggered thresholds</div>
              <div className="stat-card-value">{overall.triggeredCount}</div>
              <div className="stat-card-sub">Active alert thresholds crossed</div>
            </div>
          </div>

          {/* Real-time Monitor Table Card */}
          <div className="portfolio-main-card">
            <div className="portfolio-card-top">
              <div>
                <div className="section-title">Real-time portfolio monitor</div>
                <div className="section-sub">
                  Live stock valuation, gain/loss &amp; threshold crossing via Kafka price stream
                </div>
              </div>
              <button
                type="button"
                className="btn-upload-excel"
                onClick={() => setIsPaused((p) => !p)}
              >
                {isPaused ? 'Resume updates' : 'Pause updates'}
              </button>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table className="dash-table">
                <thead>
                  <tr>
                    <th>STOCK</th>
                    <th>QTY</th>
                    <th>AVG. BUY PRICE</th>
                    <th>LIVE PRICE</th>
                    <th>SIMULATOR PRICE</th>
                    <th>VALUATION</th>
                    <th>GAIN / LOSS</th>
                    <th>ALERT STATUS</th>
                    <th>LAST UPDATED</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="empty-state">
                        No stocks in your portfolio yet.{' '}
                        <button
                          className="view-all-btn"
                          onClick={() => navigate('/my-portfolio', { state: { openAddModal: true } })}
                        >
                          + Add your first stock
                        </button>
                      </td>
                    </tr>
                  ) : (
                    rows.map((r) => {
                      const pillClass =
                        r.alertState === 'TRIGGERED'
                          ? 'triggered'
                          : r.alertState === 'MONITORING'
                            ? 'active'
                            : 'inactive';
                      return (
                        <tr key={r.id}>
                          <td>
                            <div className="stock-cell">
                              <div className="stock-logo">{r.symbol.slice(0, 2)}</div>
                              <div>
                                <div className="stock-name">{r.symbol}</div>
                                <div className="stock-symbol">{r.company}</div>
                              </div>
                            </div>
                          </td>
                          <td>{r.qty}</td>
                          <td className="price-text">{fmt(r.buyPrice)}</td>
                          <td style={{ fontWeight: 700 }}>{fmt(r.livePrice)}</td>
                          <td style={{ fontWeight: 700, color: '#2563eb' }}>
                            {simPrices[r.symbol] != null ? fmt(simPrices[r.symbol]) : '—'}
                          </td>
                          <td style={{ fontWeight: 700 }}>{fmt(r.valuation)}</td>
                          <td className={r.gainLoss >= 0 ? 'gain-text' : 'loss-text'}>
                            {r.gainLoss >= 0 ? '+' : ''}{fmt(r.gainLoss)} ({r.gainLossPct >= 0 ? '+' : ''}{r.gainLossPct.toFixed(2)}%)
                          </td>
                          <td>
                            <span className={`status-pill ${pillClass}`}>{r.alertLabel}</span>
                          </td>
                          <td style={{ color: '#64748b', fontSize: '0.8rem' }}>
                            {formatRelativeTime(r.updatedAt)}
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

export default LiveMonitor;