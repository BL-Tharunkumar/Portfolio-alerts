import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import { API_BASE, getAuthHeaders, uploadPortfolioExcel } from '../utils/marketFeed';
import { showSuccessAlert, showErrorAlert, showWarningAlert } from '../utils/alert';

const UploadArrowIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);

const SAMPLE_FORMAT_ROWS = [
  { symbol: 'RELIANCE', quantity: 10, averagePrice: 2450 },
  { symbol: 'TCS', quantity: 5, averagePrice: 3820 },
];

const UploadPortfolio = ({ userName, userEmail, onLogout, setHoldings }) => {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    document.body.style.overflow = 'auto';
    document.documentElement.style.overflow = 'auto';
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, []);

  const refreshHoldings = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/portfolio/holdings`, {
        headers: getAuthHeaders(userEmail),
      });
      if (!res.ok) return;
      const data = await res.json();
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
    } catch (err) {
      console.error('Portfolio refresh error:', err);
    }
  };

  const handleUploadSubmit = async () => {
    if (!selectedFile) {
      showWarningAlert('No File Selected', 'Please choose an Excel file (.xlsx or .xls) to upload.');
      return;
    }

    setUploading(true);
    try {
      const ok = await uploadPortfolioExcel({
        file: selectedFile,
        headers: getAuthHeaders(userEmail),
        onSuccess: refreshHoldings,
        showError: showErrorAlert,
        showSuccess: showSuccessAlert,
      });
      if (ok) {
        setSelectedFile(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    } catch (err) {
      console.error('Excel upload error:', err);
      showErrorAlert('Import Failed', 'Could not upload the file to backend.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="dashboard-layout">
      <Sidebar userName={userName} userEmail={userEmail} onLogout={onLogout} />

      <div className="dashboard-main">
        {/* Top Bar */}
        <div className="dashboard-topbar">
          <div className="dashboard-breadcrumb">
            Portfolio workspace / <span>Upload Portfolio</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div className="market-feed-badge">
              <div className="market-feed-dot" />
              Market feed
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
          <h1 className="page-heading">Upload Portfolio</h1>

          {/* Upload Card */}
          <div className="portfolio-main-card" style={{ marginBottom: 20 }}>
            <div className="section-title">Upload portfolio using Excel</div>
            <div className="section-sub">Import multiple stock holdings in one step.</div>

            <div className="upload-info-banner">
              Upload an Excel file (<code>.xlsx</code>, <code>.xls</code>) with these columns:{' '}
              <strong>symbol, quantity, averagePrice</strong>. The backend validates the file and adds recognized stocks to your portfolio.
            </div>

            <div className="upload-dropzone">
              <div className="upload-dropzone-icon">
                <UploadArrowIcon />
              </div>
              <div className="upload-dropzone-title">Choose your portfolio file</div>
              <div className="upload-dropzone-sub">
                Excel file (.xlsx, .xls) &bull; Example: symbol, quantity, averagePrice
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                className="upload-file-input"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                disabled={uploading}
              />
            </div>

            <div className="upload-actions-row">
              <button
                type="button"
                className="btn-add-stock"
                onClick={handleUploadSubmit}
                disabled={uploading}
              >
                {uploading ? 'Uploading...' : 'Upload portfolio'}
              </button>
            </div>
          </div>

          {/* Expected Format Card */}
          <div className="portfolio-main-card">
            <div className="section-title" style={{ marginBottom: 12 }}>Expected file format</div>
            <div style={{ overflowX: 'auto' }}>
              <table className="dash-table">
                <thead>
                  <tr>
                    <th style={{ textTransform: 'none' }}>symbol</th>
                    <th style={{ textTransform: 'none' }}>quantity</th>
                    <th style={{ textTransform: 'none' }}>averagePrice</th>
                  </tr>
                </thead>
                <tbody>
                  {SAMPLE_FORMAT_ROWS.map((row) => (
                    <tr key={row.symbol}>
                      <td>{row.symbol}</td>
                      <td>{row.quantity}</td>
                      <td>{row.averagePrice}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UploadPortfolio;
