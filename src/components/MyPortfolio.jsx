import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import * as XLSX from 'xlsx';
import { showSuccessAlert, showErrorAlert, showWarningAlert } from '../utils/alert';

const fmt = (val) => {
  if (val == null || isNaN(val)) return '₹0.00';
  return '₹' + Number(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const EMPTY_FORM = { company: '', ticker: '', quantity: '', buyPrice: '', livePrice: '' };

const MyPortfolio = ({ userName, userEmail, onLogout, holdings, setHoldings }) => {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [showModal, setShowModal]   = useState(false);
  const [editingId, setEditingId]   = useState(null);
  const [form, setForm]             = useState(EMPTY_FORM);

  // Reset body overflow (overrides Auth.css)
  useEffect(() => {
    document.body.style.overflow = 'auto';
    document.documentElement.style.overflow = 'auto';
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, []);

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setShowModal(true);
  };

  const openEdit = (h) => {
    setForm({
      company:   h.company,
      ticker:    h.ticker,
      quantity:  String(h.quantity),
      buyPrice:  String(h.buyPrice),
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

  const setField = (key, val) => setForm(f => ({ ...f, [key]: val }));

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!form.company.trim() || !form.ticker.trim() || !form.quantity || !form.buyPrice) {
      showWarningAlert('Incomplete', 'Company name, symbol, quantity and buy price are required.');
      return;
    }

    const qty = Number(form.quantity);
    const bp  = Number(form.buyPrice);
    const lp  = form.livePrice ? Number(form.livePrice) : bp * (1 + (Math.random() * 0.06 - 0.02));

    if (qty <= 0 || bp <= 0) {
      showWarningAlert('Invalid values', 'Quantity and buy price must be positive numbers.');
      return;
    }

    if (editingId) {
      setHoldings(prev =>
        prev.map(h =>
          h.id === editingId
            ? { ...h, company: form.company.trim(), ticker: form.ticker.trim().toUpperCase(), quantity: qty, buyPrice: bp, livePrice: lp }
            : h
        )
      );
      showSuccessAlert('Updated!', `${form.company.trim()} has been updated.`);
    } else {
      const newHolding = {
        id:        Date.now(),
        company:   form.company.trim(),
        ticker:    form.ticker.trim().toUpperCase(),
        quantity:  qty,
        buyPrice:  bp,
        livePrice: lp,
      };
      setHoldings(prev => [...prev, newHolding]);
      showSuccessAlert('Stock Added!', `${form.company.trim()} added to your portfolio.`);
    }

    closeModal();
  };

  const handleDelete = (id) => {
    const h = holdings.find(x => x.id === id);
    if (window.confirm(`Remove ${h?.company} from your portfolio?`)) {
      setHoldings(prev => prev.filter(x => x.id !== id));
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data     = new Uint8Array(evt.target.result);
        const wb       = XLSX.read(data, { type: 'array' });
        const ws       = wb.Sheets[wb.SheetNames[0]];
        const rows     = XLSX.utils.sheet_to_json(ws);

        if (!rows.length) {
          showErrorAlert('Empty File', 'The uploaded file has no data rows.');
          return;
        }

        const imported = rows.map((row) => ({
          id:        Date.now() + Math.random(),
          company:   row.Company  || row.company  || row.Name   || 'Unknown',
          ticker:    (row.Ticker  || row.ticker   || row.Symbol || 'N/A').toUpperCase(),
          quantity:  Number(row.Quantity  || row.quantity  || 0),
          buyPrice:  Number(row['Buy Price'] || row.buyPrice  || row.Price || 0),
          livePrice: Number(row['Live Price'] || row.livePrice || 0) ||
                     Number(row['Buy Price'] || row.buyPrice || 0),
        }));

        setHoldings(prev => [...prev, ...imported]);
        showSuccessAlert('Imported!', `${imported.length} stock${imported.length !== 1 ? 's' : ''} imported from Excel.`);
      } catch (err) {
        console.error('Excel parse error:', err);
        showErrorAlert('Import Failed', 'Could not parse the uploaded file. Please use .xlsx or .csv format.');
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  return (
    <div className="dashboard-layout">
      <Sidebar userName={userName} userEmail={userEmail} onLogout={onLogout} />

      <div className="dashboard-main">
        {/* ── Top Bar ── */}
        <div className="dashboard-topbar">
          <div className="dashboard-breadcrumb">
            Portfolio workspace / <span>My Portfolio</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div className="market-feed-badge">
              <div className="market-feed-dot" />
              Market feed demo
            </div>
            <button className="btn-add-stock" onClick={openAdd}>
              + Add stock
            </button>
          </div>
        </div>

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
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileUpload}
                />
              </div>
            </div>

            {/* ── Holdings Table ── */}
            <table className="dash-table">
              <thead>
                <tr>
                  <th>STOCK</th>
                  <th>SYMBOL</th>
                  <th>QUANTITY</th>
                  <th>AVG. BUY PRICE</th>
                  <th>LIVE PRICE</th>
                  <th>MARKET VALUE</th>
                  <th>GAIN / LOSS</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {holdings.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="empty-state">
                      No stocks added yet.{' '}
                      <button className="view-all-btn" onClick={openAdd}>
                        + Add your first stock
                      </button>
                    </td>
                  </tr>
                ) : (
                  holdings.map((h) => {
                    const invested = h.quantity * h.buyPrice;
                    const current  = h.quantity * h.livePrice;
                    const gl       = current - invested;
                    return (
                      <tr key={h.id}>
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
          </div>
        </div>
      </div>

      {/* ── Add / Edit Stock Modal ── */}
      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{editingId ? 'Edit Stock' : 'Add Stock to Portfolio'}</h3>
              <button className="modal-close" onClick={closeModal}>✕</button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="modal-field">
                <label>Company Name *</label>
                <input
                  className="modal-input"
                  placeholder="e.g. Reliance Industries"
                  value={form.company}
                  onChange={e => setField('company', e.target.value)}
                  required
                />
              </div>

              <div className="modal-field">
                <label>Ticker / Symbol *</label>
                <input
                  className="modal-input"
                  placeholder="e.g. RELIANCE"
                  value={form.ticker}
                  onChange={e => setField('ticker', e.target.value.toUpperCase())}
                  required
                />
              </div>

              <div className="modal-row">
                <div className="modal-field">
                  <label>Quantity *</label>
                  <input
                    className="modal-input"
                    type="number"
                    placeholder="e.g. 10"
                    value={form.quantity}
                    onChange={e => setField('quantity', e.target.value)}
                    min="1"
                    required
                  />
                </div>
                <div className="modal-field">
                  <label>Avg Buy Price (₹) *</label>
                  <input
                    className="modal-input"
                    type="number"
                    placeholder="e.g. 2000.00"
                    value={form.buyPrice}
                    onChange={e => setField('buyPrice', e.target.value)}
                    min="0.01"
                    step="0.01"
                    required
                  />
                </div>
              </div>

              <div className="modal-field">
                <label>Current Live Price (₹) <span style={{ color: '#94a3b8', fontWeight: 400 }}>— optional</span></label>
                <input
                  className="modal-input"
                  type="number"
                  placeholder="Leave blank to auto-estimate"
                  value={form.livePrice}
                  onChange={e => setField('livePrice', e.target.value)}
                  min="0"
                  step="0.01"
                />
              </div>

              <div className="modal-actions">
                <button type="button" className="modal-btn-cancel" onClick={closeModal}>Cancel</button>
                <button type="submit" className="modal-btn-submit">
                  {editingId ? 'Update Stock' : 'Add Stock'}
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
