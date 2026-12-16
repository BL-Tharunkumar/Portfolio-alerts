import { getAuthHeaders } from './marketFeed';
import { ALERTS_API_URL, resolveUserId } from './alertHistory';

const MARKET_EVENTS_BASE = `${ALERTS_API_URL}/api/v1/market-events`;

export const fetchMarketEventsDashboard = async (userId, filters = {}, signal) => {
  const resolved = resolveUserId(userId);
  if (!resolved) return null;

  const params = new URLSearchParams();
  if (filters.category && filters.category !== 'ALL') params.set('category', filters.category);
  if (filters.severity && filters.severity !== 'ALL') params.set('severity', filters.severity);
  if (filters.ticker && filters.ticker.trim()) params.set('ticker', filters.ticker.trim().toUpperCase());
  if (filters.status && filters.status !== 'ALL') params.set('status', filters.status);

  const qs = params.toString() ? `?${params.toString()}` : '';
  const res = await fetch(
    `${MARKET_EVENTS_BASE}/users/${encodeURIComponent(resolved)}${qs}`,
    {
      headers: getAuthHeaders(resolved),
      signal,
    }
  );
  if (!res.ok) {
    throw new Error('Failed to load market events.');
  }
  return res.json();
};

export const fetchMarketEventDetail = async (userId, eventId) => {
  const resolved = resolveUserId(userId);
  if (!resolved || !eventId) throw new Error('Missing user or event ID.');

  const res = await fetch(
    `${MARKET_EVENTS_BASE}/users/${encodeURIComponent(resolved)}/${eventId}`,
    { headers: getAuthHeaders(resolved) }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error(err?.message || 'Failed to load event details.');
  }
  return res.json();
};

export const markMarketEventRead = async (userId, eventId) => {
  const resolved = resolveUserId(userId);
  if (!resolved || !eventId) throw new Error('Missing user or event ID.');

  const res = await fetch(
    `${MARKET_EVENTS_BASE}/users/${encodeURIComponent(resolved)}/${eventId}/read`,
    {
      method: 'PATCH',
      headers: getAuthHeaders(resolved),
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error(err?.message || 'Failed to mark event as read.');
  }
  return res.json();
};

export const acknowledgeMarketEvent = async (userId, eventId) => {
  const resolved = resolveUserId(userId);
  if (!resolved || !eventId) throw new Error('Missing user or event ID.');

  const res = await fetch(
    `${MARKET_EVENTS_BASE}/users/${encodeURIComponent(resolved)}/${eventId}/acknowledge`,
    {
      method: 'PATCH',
      headers: getAuthHeaders(resolved),
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error(err?.message || 'Failed to acknowledge event.');
  }
  return res.json();
};

export const markAllMarketEventsRead = async (userId) => {
  const resolved = resolveUserId(userId);
  if (!resolved) throw new Error('Missing user ID.');

  const res = await fetch(
    `${MARKET_EVENTS_BASE}/users/${encodeURIComponent(resolved)}/read-all`,
    {
      method: 'PUT',
      headers: getAuthHeaders(resolved),
    }
  );
  if (!res.ok) {
    throw new Error('Failed to mark all events as read.');
  }
  return res.json();
};

export const clearAllMarketEvents = async (userId) => {
  const resolved = resolveUserId(userId);
  if (!resolved) throw new Error('Missing user ID.');

  const res = await fetch(
    `${MARKET_EVENTS_BASE}/users/${encodeURIComponent(resolved)}`,
    {
      method: 'DELETE',
      headers: getAuthHeaders(resolved),
    }
  );
  if (!res.ok) {
    throw new Error('Failed to clear market events.');
  }
  return res.json();
};

export const clearMarketEventById = async (userId, eventId) => {
  const resolved = resolveUserId(userId);
  if (!resolved || !eventId) throw new Error('Missing user or event ID.');

  const res = await fetch(
    `${MARKET_EVENTS_BASE}/users/${encodeURIComponent(resolved)}/${eventId}`,
    {
      method: 'DELETE',
      headers: getAuthHeaders(resolved),
    }
  );
  if (!res.ok) {
    throw new Error('Failed to dismiss market event.');
  }
  return res.json();
};

export const updateMarketEventPreferences = async (userId, preferences) => {
  const resolved = resolveUserId(userId);
  if (!resolved) throw new Error('Missing user ID.');

  const res = await fetch(
    `${MARKET_EVENTS_BASE}/users/${encodeURIComponent(resolved)}/preferences`,
    {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(resolved),
      },
      body: JSON.stringify(preferences),
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error(err?.message || 'Failed to save preferences.');
  }
  return res.json();
};

export const triggerMarketEventDemo = async (userId) => {
  const resolved = resolveUserId(userId);
  if (!resolved) throw new Error('Missing user ID.');

  const res = await fetch(
    `${MARKET_EVENTS_BASE}/users/${encodeURIComponent(resolved)}/demo-seed`,
    {
      method: 'POST',
      headers: getAuthHeaders(resolved),
    }
  );
  if (!res.ok) {
    throw new Error('Failed to run market signal scan.');
  }
  return res.json();
};

export const subscribeToMarketEventStream = (
  userId,
  { onConnected, onInitialDashboard, onNewEvent, onError } = {}
) => {
  const resolved = resolveUserId(userId);
  if (!resolved) return () => {};

  let es;
  try {
    const url = `${MARKET_EVENTS_BASE}/users/${encodeURIComponent(resolved)}/stream`;
    es = new EventSource(url);

    es.onopen = () => onConnected?.(true);

    es.addEventListener('initial-events', (evt) => {
      try {
        onConnected?.(true);
        const data = JSON.parse(evt.data);
        onInitialDashboard?.(data);
      } catch {
        // Ignore malformed initial payload
      }
    });

    es.addEventListener('market-event', (evt) => {
      try {
        onConnected?.(true);
        const item = JSON.parse(evt.data);
        if (item && item.id != null) {
          onNewEvent?.(item);
        }
      } catch {
        // Ignore malformed live event
      }
    });

    es.onerror = () => {
      onConnected?.(false);
      onError?.();
    };
  } catch {
    onConnected?.(false);
    onError?.();
  }

  return () => es?.close();
};
