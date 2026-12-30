import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import Pagination from './Pagination';
import { API_BASE, subscribeToPriceStream, uploadPortfolioExcel } from '../utils/marketFeed';
import { showSuccessAlert, showErrorAlert, showWarningAlert } from '../utils/alert';

const SIMULATOR_API =
  import.meta.env.VITE_SIMULATOR_API_BASE_URL || import.meta.env.VITE_SIMULATOR_API_URL || '';


const fmt = (val) => {
  if (val == null || isNaN(val)) return '₹0.00';
  return '₹' + Number(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const TrashIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    <path d="M10 11v6" />
    <path d="M14 11v6" />
    <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
  </svg>
);


const EMPTY_FORM = {
  company: '',
  ticker: '',
  quantity: '1',
  buyPrice: '',
  livePrice: '',
};


const MyPortfolio = ({ userName, userEmail, onLogout, holdings, setHoldings }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const fileInputRef = useRef(null);
  const latestPricesRef = useRef({});


  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [stockOptions, setStockOptions] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);
  const [deletingSelected, setDeletingSelected] = useState(false);
  const [isLiveFeed, setIsLiveFeed] = useState(false);
  const [simPrices, setSimPrices] = useState({});

  useEffect(() => {
    let active = true;
    const fetchSimPrices = async () => {
      try {
        const res = await fetch(`${SIMULATOR_API}/api/simulator/prices`);
        if (!res.ok) return;
        const data = await res.json();
        if (!active || !Array.isArray(data)) return;
        const map = {};
        data.forEach((item) => {
          const sym = (item.symbol || item.tickerSymbol || '').toUpperCase();
          const price = Number(item.price ?? item.currentPrice);
          if (sym && !isNaN(price)) map[sym] = price;
        });
        setSimPrices(map);
      } catch {
        // ignore simulator fetch errors
      }
    };
    fetchSimPrices();
    const timer = setInterval(fetchSimPrices, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const q = searchQuery.trim().toLowerCase();
  const filteredHoldings = q
    ? holdings.filter(
      (h) =>
        h.company?.toLowerCase().includes(q) ||
        h.ticker?.toLowerCase().includes(q)
    )
    : holdings;

  const PAGE_SIZE = 5;
  const totalPages = Math.max(1, Math.ceil(filteredHoldings.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedHoldings = filteredHoldings.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const pageIds = paginatedHoldings.map((h) => h.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));

  const toggleRowSelection = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllOnPage = () => {
    setSelectedIds((prev) => {
      if (allPageSelected) {
        return prev.filter((id) => !pageIds.includes(id));
      }
      return Array.from(new Set([...prev, ...pageIds]));
    });
  };


  const getHeaders = useCallback((isJson = true) => {
    const token =
      localStorage.getItem('token') ||
      localStorage.getItem('jwt') ||
      localStorage.getItem('accessToken');


    const headers = {};
    if (isJson) headers['Content-Type'] = 'application/json';
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (userEmail) headers['X-User-Id'] = userEmail;
    return headers;
  }, [userEmail]);


  const mapHolding = (h) => {
    const sym = (h.ticker || h.tickerSymbol || '').toUpperCase();
    const live = latestPricesRef.current[sym] ?? Number(h.livePrice ?? h.currentPrice ?? h.buyPrice);
    return {
      id: h.id,
      company: h.company || h.companyName,
      ticker: sym,
      quantity: Number(h.quantity),
      buyPrice: Number(h.buyPrice),
      livePrice: live,
    };
  };


  // Load holdings from MySQL DB on mount / refresh
  const fetchPortfolio = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/portfolio/holdings`, {
        headers: getHeaders(false),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        console.error('Failed to load portfolio:', err);
        return;
      }
      const data = await res.json();
      const list = Array.isArray(data?.holdings) ? data.holdings.map(mapHolding) : [];
      setHoldings(list);
    } catch (err) {
      console.error('Portfolio fetch error:', err);
    }
  }, [getHeaders, setHoldings]);


  // Load valid NSE 50 stocks from backend DB (US4)
  useEffect(() => {
    const loadStocks = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/stocks/prices`);
        if (!res.ok) return;
        const data = await res.json();
        console.log("Data", data);

        if (Array.isArray(data) && data.length > 0) {
          const priceMap = {};
          const mapped = data.map((s) => {
            const sym = (s.symbol || s.tickerSymbol || '').toUpperCase();
            const price = Number(s.price ?? s.currentPrice ?? 0);
            if (sym && price > 0) priceMap[sym] = price;
            return {
              symbol: sym,
              company: s.company || s.companyName,
              price,
            };
          });
          latestPricesRef.current = { ...latestPricesRef.current, ...priceMap };
          setStockOptions(mapped);
          setIsLiveFeed(true);
          setHoldings((prev) =>
            (prev || []).map((h) => {
              const sym = (h.ticker || h.tickerSymbol || '').toUpperCase();
              const live = priceMap[sym];
              if (!live) return h;
              const qty = Number(h.quantity || 0);
              const bp = Number(h.buyPrice || 0);
              const mv = qty * live;
              return { ...h, livePrice: live, marketValue: mv, gainLoss: mv - qty * bp };
            })
          );
        }
      } catch (err) {
        console.error('Stock master fetch error:', err);
      }
    };
    loadStocks();
    fetchPortfolio();
  }, [fetchPortfolio]);

  // Real-time SSE stream listener for holdings and stock dropdown prices
  useEffect(() => {
    return subscribeToPriceStream(({ symbol, price }) => {
      latestPricesRef.current[symbol] = price;
      setIsLiveFeed(true);
      setStockOptions((prev) =>
        prev.map((s) =>
          (s.symbol || '').toUpperCase() === symbol ? { ...s, price } : s
        )
      );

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


  // Reset body overflow (overrides Auth.css)
  useEffect(() => {
    document.body.style.overflow = 'auto';
    document.documentElement.style.overflow = 'auto';
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, []);


  useEffect(() => {
    if (location.state?.openAddModal) {
      setForm(EMPTY_FORM);
      setEditingId(null);
      setShowModal(true);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state, location.pathname, navigate]);


  const openAdd = () => {
    const first = stockOptions[0];
    setForm(
      first
        ? {
          company: first.company,
          ticker: first.symbol,
          quantity: '1',
          buyPrice: String(first.price || ''),
          livePrice: String(first.price || ''),
        }
        : EMPTY_FORM
    );
    setEditingId(null);
    setShowModal(true);
  };


  const openEdit = (h) => {
    setForm({
      company: h.company,
      ticker: h.ticker,
      quantity: String(h.quantity),
      buyPrice: String(h.buyPrice),
      livePrice: String(h.livePrice),
    });
    setEditingId(h.id);
    setShowModal(true);
  };


  const closeModal = () => {
    setShowModal(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
  };


  const setField = (key, val) => setForm((f) => ({ ...f, [key]: val }));


  const handleStockSelect = (symbol) => {
    const selected = stockOptions.find((s) => s.symbol === symbol);
    if (!selected) return;
    setForm((f) => ({
      ...f,
      ticker: selected.symbol,
      company: selected.company,
      buyPrice: String(selected.price),
      livePrice: String(selected.price),
    }));
  };


  // Save Add / Edit to MySQL DB via backend API
  const handleSubmit = async (e) => {
    e.preventDefault();


    if (!form.company.trim() || !form.ticker.trim() || !form.quantity || !form.buyPrice) {
      showWarningAlert('Incomplete', 'Company name, symbol, quantity and buy price are required.');
      return;
    }


    const qty = Number(form.quantity);
    const bp = Number(form.buyPrice);


    if (qty <= 0 || bp <= 0) {
      showWarningAlert('Invalid values', 'Quantity and buy price must be positive numbers.');
      return;
    }


    setSubmitting(true);
    try {

      if (editingId) {
        const res = await fetch(`${API_BASE}/api/portfolio/holdings/${editingId}`, {
          method: 'PUT',
          headers: getHeaders(true),
          body: JSON.stringify({ quantity: qty, buyPrice: bp }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          showErrorAlert('Update Failed', data.message || 'Could not update holding.');
          return;
        }
        await fetchPortfolio();
        showSuccessAlert('Updated!', `${form.company.trim()} has been updated in DB.`);
      } else {
        const res = await fetch(`${API_BASE}/api/portfolio/holdings`, {
          method: 'POST',
          headers: getHeaders(true),
          body: JSON.stringify({
            tickerSymbol: form.ticker.trim().toUpperCase(),
            quantity: qty,
            buyPrice: bp,
          }),
        });
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          showErrorAlert('Add Failed', data.message || 'Could not save holding.');
          return;
        }
        await fetchPortfolio();
        showSuccessAlert('Stock Added!', `${form.company.trim()} saved to your portfolio.`);
      }
      closeModal();
    } catch (err) {
      console.error('Save holding error:', err);
      showErrorAlert('Network Error', 'Could not reach portfolio service.');
    } finally {
      setSubmitting(false);
    }
  };


  // Delete from MySQL DB
  const handleDelete = async (id) => {
    const h = holdings.find((x) => x.id === id);
    if (!window.confirm(`Remove ${h?.company} from your portfolio?`)) return;

    try {
      const res = await fetch(`${API_BASE}/api/portfolio/holdings/${id}`, {
        method: 'DELETE',
        headers: getHeaders(false),
      });
      if (!res.ok) {
        showErrorAlert('Delete Failed', 'Could not delete holding from DB.');
        return;
      }
      setHoldings((prev) => prev.filter((x) => x.id !== id));
      setSelectedIds((prev) => prev.filter((x) => x !== id));
      showSuccessAlert('Deleted!', `${h?.company} removed from your portfolio.`);
    } catch (err) {
      console.error('Delete holding error:', err);
      showErrorAlert('Network Error', 'Could not reach portfolio service.');
    }
  };

  // Bulk delete all selected holdings from MySQL DB
  const handleBulkDelete = async () => {
    if (selectedIds.length === 0 || deletingSelected) return;
    if (!window.confirm(`Delete ${selectedIds.length} selected holding(s) from your portfolio?`)) return;

    setDeletingSelected(true);
    try {
      const results = await Promise.allSettled(
        selectedIds.map(async (id) => {
          const res = await fetch(`${API_BASE}/api/portfolio/holdings/${id}`, {
            method: 'DELETE',
            headers: getHeaders(false),
          });
          if (!res.ok) throw new Error('Delete failed');
          return id;
        })
      );

      const deletedIds = results
        .filter((r) => r.status === 'fulfilled')
        .map((r) => r.value);

      if (deletedIds.length === 0) {
        showErrorAlert('Delete Failed', 'Could not delete selected holdings from DB.');
        return;
      }

      setHoldings((prev) => prev.filter((x) => !deletedIds.includes(x.id)));
      setSelectedIds((prev) => prev.filter((x) => !deletedIds.includes(x)));
      showSuccessAlert('Deleted!', `${deletedIds.length} holding(s) removed from your portfolio.`);
    } catch (err) {
      console.error('Bulk delete error:', err);
      showErrorAlert('Network Error', 'Could not reach portfolio service.');
    } finally {
      setDeletingSelected(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      await uploadPortfolioExcel({
        file,
        headers: getHeaders(false),
        onSuccess: fetchPortfolio,
        showError: showErrorAlert,
        showSuccess: showSuccessAlert,
      });
    } catch (err) {
      console.error('Excel upload error:', err);
      showErrorAlert('Import Failed', 'Could not upload the file to backend.');
    } finally {
      e.target.value = '';
    }
  };

  console.log(holdings, "holdings");

  return (
    <div className="dashboard-layout">
      <Sidebar userName={userName} userEmail={userEmail} onLogout={onLogout} />


      <div className="dashboard-main">
        <Topbar
          title="My Portfolio"
          feedLabel={isLiveFeed ? 'NSE Live Feed' : 'Live DB Connected'}
          onAddStock={openAdd}
        />


        <div className="dashboard-content">
          <h1 className="page-heading">My Portfolio</h1>


          {/* ── Main Portfolio Card ── */}
          <div className="portfolio-main-card">
            <div className="portfolio-card-top">
              <div>
                <div className="section-title">My portfolio</div>
                <div className="section-sub">Add, edit or remove your stock holdings</div>
              </div>
              <div className="portfolio-actions">
                <input
                  type="text"
                  className="stock-search-input"
                  placeholder="Search symbol or company"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  aria-label="Search symbol or company"
                />
                <button
                  type="button"
                  className="btn-bulk-delete"
                  onClick={handleBulkDelete}
                  disabled={selectedIds.length === 0 || deletingSelected}
                  title={
                    selectedIds.length > 0
                      ? `Delete ${selectedIds.length} selected`
                      : 'Select rows to delete'
                  }
                  aria-label="Delete selected holdings"
                >
                  <TrashIcon />
                  {selectedIds.length > 0 && <span>({selectedIds.length})</span>}
                </button>
                <button className="btn-upload-excel" onClick={() => fileInputRef.current?.click()}>
                  $ Upload Excel
                </button>
                <button className="btn-add-stock" onClick={openAdd}>
                  + Add stock
                </button>
                <input
                  type="file"
                  ref={fileInputRef}
                  style={{ display: 'none' }}
                  accept=".xlsx,.xls"
                  onChange={handleFileUpload}
                />
              </div>
            </div>


            {/* ── Holdings Table ── */}
            <table className="dash-table">
              <thead>
                <tr>
                  <th style={{ width: 38 }}>
                    <input
                      type="checkbox"
                      className="portfolio-checkbox"
                      checked={allPageSelected}
                      onChange={toggleSelectAllOnPage}
                      disabled={paginatedHoldings.length === 0}
                      aria-label="Select all rows on this page"
                    />
                  </th>
                  <th>STOCK</th>
                  <th>SYMBOL</th>
                  <th>QUANTITY</th>
                  <th>AVG. BUY PRICE</th>
                  <th>LIVE PRICE</th>
                  <th>SIMULATOR PRICE</th>
                  <th>MARKET VALUE</th>
                  <th>GAIN / LOSS</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {holdings.length === 0 ? (
                  <tr>
                    <td colSpan="10" className="empty-state">
                      No stocks added yet.{' '}
                      <button className="view-all-btn" onClick={openAdd}>
                        + Add your first stock
                      </button>
                    </td>
                  </tr>
                ) : filteredHoldings.length === 0 ? (
                  <tr>
                    <td colSpan="10" className="empty-state">
                      No holdings match "{searchQuery}".
                    </td>
                  </tr>
                ) : (
                  paginatedHoldings.map((h) => {
                    const invested = h.quantity * h.buyPrice;
                    const current = h.quantity * h.livePrice;
                    const gl = current - invested;
                    const simPrice = simPrices[(h.ticker || '').toUpperCase()];
                    return (
                      <tr key={h.id}>
                        <td>
                          <input
                            type="checkbox"
                            className="portfolio-checkbox"
                            checked={selectedIds.includes(h.id)}
                            onChange={() => toggleRowSelection(h.id)}
                            aria-label={`Select ${h.company}`}
                          />
                        </td>
                        <td>
                          <div className="stock-cell">
                            <div className="stock-logo">{h.ticker.slice(0, 2)}</div>
                            <div className="stock-name">{h.company}</div>
                          </div>
                        </td>
                        <td><span className="ticker-link">{h.ticker}</span></td>
                        <td>{h.quantity}</td>
                        <td className="price-text">{fmt(h.buyPrice)}</td>
                        <td>{fmt(h.livePrice)}</td>
                        <td style={{ fontWeight: 600, color: '#2563eb' }}>
                          {simPrice != null ? fmt(simPrice) : '—'}
                        </td>
                        <td style={{ fontWeight: 700 }}>{fmt(current)}</td>
                        <td className={gl >= 0 ? 'gain-text' : 'loss-text'}>{fmt(gl)}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <button className="action-edit" onClick={() => openEdit(h)}>Edit</button>
                          <button className="action-delete" onClick={() => handleDelete(h.id)}>Delete</button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>

            <Pagination
              currentPage={safePage}
              totalItems={filteredHoldings.length}
              pageSize={PAGE_SIZE}
              onPageChange={setCurrentPage}
            />
          </div>
        </div>
      </div>


      {/* ── Add / Edit Stock Modal ── */}
      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">{editingId ? 'Edit holding' : 'Add stock to portfolio'}</h3>
                <p className="modal-subtitle">Enter the holding details below.</p>
              </div>
              <button type="button" className="modal-close" onClick={closeModal}>✕</button>
            </div>


            <form onSubmit={handleSubmit}>
              <div className="modal-field">
                <label htmlFor="portfolio-stock-select">Stock</label>
                <select
                  id="portfolio-stock-select"
                  className="modal-input"
                  value={form.ticker}
                  onChange={(e) => handleStockSelect(e.target.value)}
                  disabled={Boolean(editingId)}
                >
                  {stockOptions.length === 0 && !form.ticker && (
                    <option value="">No stocks available in database</option>
                  )}
                  {!stockOptions.some((s) => s.symbol === form.ticker) && form.ticker && (
                    <option value={form.ticker}>
                      {form.ticker} — {form.company}
                    </option>
                  )}
                  {stockOptions.map((s) => (
                    <option key={s.symbol} value={s.symbol}>
                      {s.symbol} — {s.company}
                    </option>
                  ))}
                </select>
              </div>


              <div className="modal-row">
                <div className="modal-field">
                  <label htmlFor="portfolio-qty-input">Quantity *</label>
                  <input
                    id="portfolio-qty-input"
                    className="modal-input"
                    type="number"
                    placeholder="e.g. 10"
                    value={form.quantity}
                    onChange={(e) => setField('quantity', e.target.value)}
                    min="1"
                    required
                  />
                </div>
                <div className="modal-field">
                  <label htmlFor="portfolio-buy-price-input">Avg. buy price (₹) *</label>
                  <input
                    id="portfolio-buy-price-input"
                    className="modal-input"
                    type="number"
                    placeholder="e.g. 1469.11"
                    value={form.buyPrice}
                    onChange={(e) => setField('buyPrice', e.target.value)}
                    min="0.01"
                    step="0.01"
                    required
                  />
                </div>
              </div>


              <div className="modal-actions">
                <button type="button" className="modal-btn-cancel" onClick={closeModal}>Cancel</button>
                <button type="submit" className="modal-btn-submit" disabled={submitting}>
                  {submitting ? 'Saving...' : editingId ? 'Update Stock' : 'Add Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};


export default MyPortfolio;