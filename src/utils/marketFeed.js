export const API_BASE =
  import.meta.env.VITE_API_BASE_URL1 || import.meta.env.VITE_API_BASE_URL || '';

export const getAuthHeaders = (userEmail) => {
  const token = localStorage.getItem('token') || sessionStorage.getItem('token');
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (userEmail) headers['X-User-Id'] = userEmail;
  return headers;
};

/** Subscribes to backend Kafka SSE `price-update` events and returns cleanup fn. */
export const subscribeToPriceStream = (onPriceUpdate) => {
  let es;
  try {
    es = new EventSource(`${API_BASE}/api/stocks/prices/stream`);
    const handleEvent = (event) => {
      try {
        const updated = JSON.parse(event.data);
        const symbol = (updated.symbol || updated.tickerSymbol || '').toUpperCase();
        const price = Number(updated.price ?? updated.currentPrice);
        const change = updated.change ?? updated.changePercent ?? updated.pctChange;
        if (!symbol || isNaN(price) || price <= 0) return;
        onPriceUpdate({ symbol, price, change });
      } catch {
        // Ignore malformed event
      }
    };
    es.addEventListener('price-update', handleEvent);
    es.onmessage = handleEvent;
  } catch {
    // Ignore if EventSource unavailable
  }
  return () => es?.close();
};

/**
 * Uploads an Excel (.xls/.xlsx) portfolio file to `/api/portfolio/upload`
 * with conflict resolution (`ADD` vs `OVERWRITE`) and invokes `onSuccess` when done.
 */
export const uploadPortfolioExcel = async ({
  file,
  headers,
  onSuccess,
  showError,
  showSuccess,
  conflictMode = 'ASK',
}) => {
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch(
    `${API_BASE}/api/portfolio/upload?conflictMode=${conflictMode}`,
    {
      method: 'POST',
      headers,
      body: formData,
    }
  );

  const result = await res.json().catch(() => ({}));
  if (!res.ok) {
    showError('Import Failed', result.message || 'Could not upload Excel file.');
    return false;
  }

  if (result.requiresConsent && result.conflicts?.length > 0) {
    const names = result.conflicts.map((c) => c.tickerSymbol).join(', ');
    const overwrite = window.confirm(
      `Existing holdings found for: ${names}.\nClick OK to ADD to existing quantities, or Cancel to OVERWRITE them.`
    );
    return uploadPortfolioExcel({
      file,
      headers,
      onSuccess,
      showError,
      showSuccess,
      conflictMode: overwrite ? 'ADD' : 'OVERWRITE',
    });
  }

  if (onSuccess) await onSuccess();
  const invalidMsg =
    result.invalidEntries?.length > 0
      ? ` (${result.invalidEntries.length} invalid row(s) skipped)`
      : '';
  showSuccess(
    'Imported!',
    `Added: ${result.addedCount}, Updated: ${result.updatedCount}${invalidMsg}`
  );
  return true;
};
