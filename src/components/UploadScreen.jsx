import React, { useState, useRef } from 'react';
import * as XLSX from 'xlsx';

// Helper for Indian Currency formatting (₹ 1,90,549.18)
const formatCurrency = (val) => {
  if (val === undefined || val === null || isNaN(val)) return '₹0.00';
  return (
    '₹' +
    Number(val).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
};

const UploadScreen = () => {
  // Initial holdings matching the UI design
  const [holdings, setHoldings] = useState([
    {
      id: 1,
      company: 'Reliance Industries Ltd.',
      ticker: 'RELIANCE',
      quantity: 50,
      buyPrice: 100.0,
      ltp: 1094.17,
    },
    {
      id: 2,
      company: 'Tata Consultancy Services Ltd.',
      ticker: 'TCS',
      quantity: 100,
      buyPrice: 25.0,
      ltp: 1905.49,
    },
  ]);

  // Form input state
  const [companyName, setCompanyName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [buyPrice, setBuyPrice] = useState('');
  const [editingId, setEditingId] = useState(null);

  const fileInputRef = useRef(null);

  // Derive simple ticker from company name
  const deriveTicker = (name) => {
    const clean = name.trim().toUpperCase();
    if (clean.includes('TATA') || clean.includes('TCS')) return 'TCS';
    if (clean.includes('RELIANCE')) return 'RELIANCE';
    if (clean.includes('INFOSYS') || clean.includes('INFY')) return 'INFY';
    if (clean.includes('HDFC')) return 'HDFCBANK';
    if (clean.includes('ITC')) return 'ITC';
    if (clean.includes('STATE BANK') || clean.includes('SBI')) return 'SBIN';

    const words = clean.split(' ').filter(Boolean);
    return words.length > 1
      ? words.map((w) => w[0]).join('').slice(0, 6)
      : clean.slice(0, 6);
  };

  // Add or Update stock
  const handleSubmit = (e) => {
    e.preventDefault();
    if (!companyName.trim() || !quantity || !buyPrice) {
      alert('Please fill in Company Name, Quantity, and Buy Price.');
      return;
    }

    const qtyNum = Number(quantity);
    const priceNum = Number(buyPrice);

    if (qtyNum <= 0 || priceNum <= 0) {
      alert('Quantity and Buy Price must be positive values.');
      return;
    }

    if (editingId) {
      // Edit existing holding
      setHoldings((prev) =>
        prev.map((item) =>
          item.id === editingId
            ? {
                ...item,
                company: companyName.trim(),
                ticker: deriveTicker(companyName),
                quantity: qtyNum,
                buyPrice: priceNum,
              }
            : item
        )
      );
      setEditingId(null);
    } else {
      // Add new holding
      const newStock = {
        id: Date.now(),
        company: companyName.trim(),
        ticker: deriveTicker(companyName),
        quantity: qtyNum,
        buyPrice: priceNum,
        // Default initial LTP to buy price or simulate a slight market change
        ltp: priceNum * (1 + (Math.random() * 0.08 - 0.03)),
      };
      setHoldings((prev) => [...prev, newStock]);
    }

    // Reset inputs
    setCompanyName('');
    setQuantity('');
    setBuyPrice('');
  };

  // Trigger editing a row
  const handleEdit = (item) => {
    setEditingId(item.id);
    setCompanyName(item.company);
    setQuantity(item.quantity.toString());
    setBuyPrice(item.buyPrice.toString());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Cancel edit mode
  const handleCancelEdit = () => {
    setEditingId(null);
    setCompanyName('');
    setQuantity('');
    setBuyPrice('');
  };

  // Delete holding
  const handleDelete = (id) => {
    if (window.confirm('Are you sure you want to delete this stock from your watchlist?')) {
      setHoldings((prev) => prev.filter((item) => item.id !== id));
      if (editingId === id) handleCancelEdit();
    }
  };

  // Handle Excel / CSV File Import
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = new Uint8Array(event.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const rows = XLSX.utils.sheet_to_json(worksheet);

        if (!rows || rows.length === 0) {
          alert('Uploaded file is empty.');
          return;
        }

        const importedItems = rows.map((row, index) => {
          const comp = row.Company || row.company || row.Name || row.name || row.Ticker || 'Unknown';
          const tick = row.Ticker || row.ticker || deriveTicker(comp);
          const qty = Number(row.Quantity || row.quantity || row.Qty || row.qty || 1);
          const bp = Number(row['Buy Price'] || row.BuyPrice || row.buyPrice || row.price || 100);
          const ltpVal = Number(row.LTP || row.ltp || row['Current Price'] || bp * 1.05);

          return {
            id: Date.now() + index,
            company: comp,
            ticker: tick,
            quantity: qty,
            buyPrice: bp,
            ltp: ltpVal,
          };
        });

        setHoldings((prev) => [...prev, ...importedItems]);
        alert(`Successfully imported ${importedItems.length} stocks!`);
      } catch (err) {
        console.error('File parsing error:', err);
        alert('Could not parse the file. Please ensure it is a valid .xlsx or .csv with Company, Quantity, and Buy Price columns.');
      }
    };

    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  return (
    <main className="upload-screen-container py-4">
      <div className="container">
        {/* ============ TOP INPUT / UPLOAD CARD ============ */}
        <div className="card shadow-sm border-0 rounded-4 p-4 p-md-5 mb-4 mx-auto form-card">
          <div className="text-center mb-4">
            <h3 className="fw-bold text-dark mb-1">Add companies to Core Watchlist</h3>
            <p className="text-muted small mb-0">
              Keep track of latest announcements, insider trades and credit ratings of your portfolio.
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="row g-3 align-items-end justify-content-center">
              {/* Company Name */}
              <div className="col-12 col-md-5">
                <label className="form-label small fw-semibold text-secondary mb-1">Company Name</label>
                <input
                  type="text"
                  className="form-control custom-input"
                  placeholder="e.g. Tata Consultancy Services Ltd."
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                />
              </div>

              {/* Quantity */}
              <div className="col-6 col-md-3">
                <label className="form-label small fw-semibold text-secondary mb-1">Quantity</label>
                <input
                  type="number"
                  min="1"
                  className="form-control custom-input"
                  placeholder="e.g. 50"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>

              {/* Buy Price */}
              <div className="col-6 col-md-3">
                <label className="form-label small fw-semibold text-secondary mb-1">Buy Price (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="form-control custom-input"
                  placeholder="e.g. 1500"
                  value={buyPrice}
                  onChange={(e) => setBuyPrice(e.target.value)}
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="d-flex justify-content-center align-items-center gap-3 mt-4">
              <button type="submit" className="btn btn-primary px-4 py-2 fw-semibold btn-add text-uppercase">
                {editingId ? 'UPDATE' : 'ADD'}
              </button>

              {editingId && (
                <button
                  type="button"
                  className="btn btn-secondary px-3 py-2 fw-semibold text-uppercase"
                  onClick={handleCancelEdit}
                >
                  Cancel
                </button>
              )}

              <button
                type="button"
                className="btn btn-outline-secondary px-4 py-2 fw-semibold btn-import text-uppercase"
                onClick={() => fileInputRef.current && fileInputRef.current.click()}
              >
                IMPORT (.XLSX)
              </button>

              {/* Hidden File Input */}
              <input
                type="file"
                ref={fileInputRef}
                style={{ display: 'none' }}
                accept=".xlsx, .xls, .csv"
                onChange={handleFileUpload}
              />
            </div>
          </form>
        </div>

        {/* ============ BOTTOM HOLDINGS TABLE CARD ============ */}
        <div className="card shadow-sm border-0 rounded-4 overflow-hidden mx-auto table-card mb-5">
          <div className="table-responsive">
            <table className="table align-middle mb-0 holdings-table">
              <thead className="table-light">
                <tr>
                  <th scope="col" className="ps-4">Company</th>
                  <th scope="col">Ticker</th>
                  <th scope="col">Quantity</th>
                  <th scope="col">Avg Buy Price</th>
                  <th scope="col">LTP (Live)</th>
                  <th scope="col">Current Value</th>
                  <th scope="col">Gain/Loss</th>
                  <th scope="col" className="text-center pe-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {holdings.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="text-center py-5 text-muted">
                      No holdings added yet. Fill the form above or import an Excel file.
                    </td>
                  </tr>
                ) : (
                  holdings.map((item) => {
                    const investedVal = item.quantity * item.buyPrice;
                    const currentVal = item.quantity * item.ltp;
                    const gainLoss = currentVal - investedVal;
                    const gainLossPercent = investedVal > 0 ? (gainLoss / investedVal) * 100 : 0;
                    const isProfit = gainLoss >= 0;

                    return (
                      <tr key={item.id}>
                        {/* Company Name */}
                        <td className="ps-4 fw-medium text-dark text-break" style={{ maxWidth: '240px' }}>
                          {item.company}
                        </td>

                        {/* Ticker */}
                        <td className="text-secondary fw-semibold">{item.ticker}</td>

                        {/* Quantity */}
                        <td>{item.quantity}</td>

                        {/* Avg Buy Price */}
                        <td>{formatCurrency(item.buyPrice)}</td>

                        {/* LTP (Live) */}
                        <td className="text-primary fw-semibold">{formatCurrency(item.ltp)}</td>

                        {/* Current Value */}
                        <td className="fw-bold">{formatCurrency(currentVal)}</td>

                        {/* Gain / Loss */}
                        <td>
                          <div className={isProfit ? 'text-success fw-semibold' : 'text-danger fw-semibold'}>
                            {isProfit ? `+${formatCurrency(gainLoss)}` : formatCurrency(gainLoss)}
                            <div className="small">
                              ({isProfit ? '+' : ''}{gainLossPercent.toFixed(2)}%)
                            </div>
                          </div>
                        </td>

                        {/* Actions */}
                        <td className="text-center pe-4 text-nowrap">
                          <button
                            className="btn btn-link text-primary text-decoration-none p-0 me-3 btn-action"
                            onClick={() => handleEdit(item)}
                          >
                            Edit
                          </button>
                          <button
                            className="btn btn-link text-danger text-decoration-none p-0 btn-action"
                            onClick={() => handleDelete(item.id)}
                          >
                            Delete
                          </button>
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
    </main>
  );
};

export default UploadScreen;
