import { getAuthHeaders } from './marketFeed';

export const ALERTS_API_URL =
  import.meta.env.VITE_ALERTS_API_URL2 || 'http://10.7.21.93:8085';

/**
 * Resolves userId from prop, localStorage, or JWT payload (`email` / `sub`).
 */
export const resolveUserId = (userEmail) => {
  if (userEmail) return userEmail;
  const stored = localStorage.getItem('userEmail');
  if (stored) return stored;

  const token = localStorage.getItem('token') || sessionStorage.getItem('token');
  if (!token) return '';
  try {
    const base64 = token.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/');
    if (!base64) return '';
    const decoded = JSON.parse(atob(base64));
    return decoded?.email || decoded?.sub || '';
  } catch {
    return '';
  }
};

export const mapAlertItem = (a) => ({
  id: a.id ?? `${a.tickerSymbol || 'ALERT'}-${Date.now()}`,
  tickerSymbol: (a.tickerSymbol || a.symbol || '').toUpperCase(),
  alertType: (a.alertType || (String(a.message || '').toUpperCase().includes('LOWER') ? 'LOWER' : 'UPPER')).toUpperCase(),
  message: a.message || `${a.tickerSymbol || 'Stock'} threshold triggered`,
  time: a.displayTimestamp || a.triggeredAt || '',
});

const dedupeAlerts = (items) => {
  const seen = new Set();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
};

/**
 * Fetches triggered alert history for the authenticated user (REST fallback).
 */
export const fetchAlertHistory = async (userId, signal) => {
  const resolved = resolveUserId(userId);
  if (!resolved) return [];

  const res = await fetch(
    `${ALERTS_API_URL}/api/v3/alerts/history/users/${encodeURIComponent(resolved)}`,
    {
      headers: getAuthHeaders(resolved),
      signal,
    }
  );
  if (!res.ok) return [];
  const data = await res.json().catch(() => null);

  if (!Array.isArray(data?.alerts)) return [];

  return dedupeAlerts(data.alerts.map(mapAlertItem));
};

/**
 * Subscribes to the real-time Kafka SSE alert stream for a user:
 * `/api/v3/alerts/history/users/{userId}/stream`
 * Handles `connected`, `initial-alerts`, and live alert events.
 */
export const subscribeToAlertStream = (userId, { onInitialAlerts, onNewAlert, onError } = {}) => {
  const resolved = resolveUserId(userId);
  if (!resolved) return () => { };

  let es;
  try {
    const url = `${ALERTS_API_URL}/api/v3/alerts/history/users/${encodeURIComponent(resolved)}/stream`;
    es = new EventSource(url);

    es.addEventListener('initial-alerts', (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log(data, "data");
        const list = Array.isArray(data?.alerts)
          ? data.alerts
          : Array.isArray(data)
            ? data
            : [];
        onInitialAlerts?.(dedupeAlerts(list.map(mapAlertItem)));
      } catch {
        // Ignore malformed initial-alerts payload
      }
    });

    const handleLiveAlert = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (Array.isArray(data?.alerts)) {
          data.alerts.map(mapAlertItem).forEach((item) => onNewAlert?.(item));
          return;
        }
        if (data && (data.id != null || data.message || data.tickerSymbol)) {
          onNewAlert?.(mapAlertItem(data));
        }
      } catch {
        // Ignore non-JSON keepalive/comment messages
      }
    };

    ['alert', 'new-alert', 'alert-triggered', 'dispatched-alert', 'alert-update'].forEach(
      (evtName) => es.addEventListener(evtName, handleLiveAlert)
    );
    es.onmessage = handleLiveAlert;

    es.onerror = () => {
      onError?.();
    };
  } catch {
    onError?.();
  }

  return () => es?.close();
};

/**
 * Deletes a triggered alert record from backend history:
 * DELETE /api/v3/alerts/history/users/{userId}/{tickerSymbol}/{alertType}
 */
export const deleteAlertHistoryItem = async (userId, tickerSymbol, alertType) => {
  const resolved = resolveUserId(userId);
  if (!resolved || !tickerSymbol || !alertType) {
    throw new Error('Missing user, symbol, or alert type for deletion.');
  }

  const res = await fetch(
    `${ALERTS_API_URL}/api/v3/alerts/history/users/${encodeURIComponent(resolved)}/${encodeURIComponent(tickerSymbol)}/${encodeURIComponent(alertType)}`,
    {
      method: 'DELETE',
      headers: getAuthHeaders(resolved),
    }
  );

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.message || data?.error || 'Failed to delete alert history.');
  }
};
