import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { subscribeToAlertStream, resolveUserId } from '../utils/alertHistory';

const ALERT_SOUND_PATH = '/sounds/alert.mp3';
const VIEWED_STORAGE_KEY = 'viewedAlertIds';

const getViewedIds = () => {
  try {
    const raw = sessionStorage.getItem(VIEWED_STORAGE_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
};

const saveViewedIds = (set) => {
  try {
    sessionStorage.setItem(VIEWED_STORAGE_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // Ignore storage errors
  }
};

const BellIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
  </svg>
);

const Topbar = ({ title, feedLabel = 'NSE Live Feed', onAddStock }) => {
  const navigate = useNavigate();
  const [showAlerts, setShowAlerts] = useState(false);
  const [alerts, setAlerts] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const bellWrapperRef = useRef(null);
  const seenIdsRef = useRef(null);
  const dismissedIdsRef = useRef(new Set());

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (bellWrapperRef.current && !bellWrapperRef.current.contains(e.target)) {
        setShowAlerts(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    const resolvedUserId = resolveUserId();
    if (!resolvedUserId) return;

    return subscribeToAlertStream(resolvedUserId, {
      onInitialAlerts: (items) => {
        seenIdsRef.current = new Set(items.map((i) => i.id));
        const visible = items
          .filter((i) => !dismissedIdsRef.current.has(i.id))
          .slice(0, 2);
        const viewed = getViewedIds();
        setAlerts(visible);
        setUnreadCount(visible.filter((i) => !viewed.has(i.id)).length);
      },
      onNewAlert: (item) => {
        if (dismissedIdsRef.current.has(item.id)) return;
        const isBrandNew = !seenIdsRef.current || !seenIdsRef.current.has(item.id);
        if (!seenIdsRef.current) seenIdsRef.current = new Set();
        seenIdsRef.current.add(item.id);

        if (isBrandNew) {
          const audio = new Audio(ALERT_SOUND_PATH);
          audio.play().catch(() => { });
        }

        setAlerts((prev) => {
          const deduped = [item, ...prev.filter((p) => p.id !== item.id)].slice(0, 2);
          const viewed = getViewedIds();
          setUnreadCount(deduped.filter((i) => !viewed.has(i.id)).length);
          return deduped;
        });
      },
    });
  }, []);

  const handleToggleBell = () => {
    setShowAlerts((prev) => {
      const next = !prev;
      if (next && alerts.length > 0) {
        const viewed = getViewedIds();
        alerts.forEach((a) => viewed.add(a.id));
        saveViewedIds(viewed);
        setUnreadCount(0);
      }
      return next;
    });
  };

  const handleAddClick = () => {
    if (onAddStock) {
      onAddStock();
    } else {
      navigate('/my-portfolio', { state: { openAddModal: true } });
    }
  };

  const dismissAlert = (id) => {
    dismissedIdsRef.current.add(id);
    setAlerts((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="dashboard-topbar">
      <div className="dashboard-breadcrumb">
        Portfolio workspace / <span>{title}</span>
      </div>

      <div className="topbar-right-actions">
        <div className="market-feed-badge">
          <div className="market-feed-dot" />
          {feedLabel}
        </div>

        <div className="topbar-bell-wrapper" ref={bellWrapperRef}>
          <button
            type="button"
            className="topbar-bell-btn"
            onClick={handleToggleBell}
            aria-label="Toggle alert notifications"
            title="Alert notifications"
          >
            <BellIcon />
            {unreadCount > 0 && (
              <span className="topbar-bell-badge">{unreadCount}</span>
            )}
          </button>

          {showAlerts && (
            <div className="topbar-bell-card">
              <div className="topbar-bell-card-header">
                <span className="topbar-bell-card-title">Alert History</span>
                <button
                  type="button"
                  className="view-all-btn"
                  onClick={() => {
                    setShowAlerts(false);
                    navigate('/alert-history');
                  }}
                >
                  View all
                </button>
              </div>

              {alerts.length === 0 ? (
                <div className="topbar-bell-empty">No recent alerts.</div>
              ) : (
                <div className="topbar-bell-list">
                  {alerts.map((item) => (
                    <div key={item.id} className="topbar-bell-item">
                      <div className="alert-history-content">
                        <div className="alert-history-msg">{item.message}</div>
                        <div className="alert-history-time">{item.time}</div>
                      </div>
                      <button
                        type="button"
                        className="alert-history-close"
                        onClick={() => dismissAlert(item.id)}
                        aria-label="Dismiss alert"
                        title="Dismiss"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <button type="button" className="btn-add-stock" onClick={handleAddClick}>
          + Add stock
        </button>
      </div>
    </div>
  );
};

export default React.memo(Topbar);
