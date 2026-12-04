import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import Pagination from './Pagination';
import { STOCK_MASTER } from '../data/stocks';
import { API_BASE, subscribeToPriceStream } from '../utils/marketFeed';
import { showSuccessAlert } from '../utils/alert';

const fmt = (val) => {
  if (val == null || isNaN(val)) return '₹0.00';
  return '₹' + Number(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const StockMarket = ({ userName, userEmail, onLogout, holdings, setHoldings }) => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [stocks, setStocks] = useState(STOCK_MASTER);
  const [isLiveFeed, setIsLiveFeed] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const PAGE_SIZE = 10;

  useEffect(() => {
    document.body.style.overflow = 'auto';
    document.documentElement.style.overflow = 'auto';
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, []);

  // Fetch real-time NSE stocks once on mount
  useEffect(() => {
    const controller = new AbortController();

    const loadStocks = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/stocks/prices`, { signal: controller.signal });
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          setStocks(data);
          setIsLiveFeed(true);
        }
      } catch {
        // Ignore abort or transient network errors
      }
    };

    loadStocks();
    return () => controller.abort();
  }, []);

  // Real-time SSE stream listener for all NSE stocks
  useEffect(() => {
    return subscribeToPriceStream(({ symbol, price, change }) => {
      setIsLiveFeed(true);
      setStocks((prev) =>
        prev.map((s) =>
          (s.symbol || s.tickerSymbol || '').toUpperCase() === symbol
            ? { ...s, price, change: change ?? s.change }
            : s
        )
      );
    });
  }, []);

  const filteredStocks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return stocks;
    return stocks.filter(
      (s) =>
        s.company?.toLowerCase().includes(q) ||
        s.symbol?.toLowerCase().includes(q)
    );
  }, [searchQuery, stocks]);

  const totalPages = Math.max(1, Math.ceil(filteredStocks.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedStocks = useMemo(
    () => filteredStocks.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredStocks, safePage]
  );

  const handleAddToPortfolio = (stock) => {
    const existing = holdings.find((h) => h.ticker === stock.symbol);
    if (existing) {
      setHoldings((prev) =>
        prev.map((h) =>
          h.ticker === stock.symbol ? { ...h, quantity: h.quantity + 1 } : h
        )
      );
      showSuccessAlert(
        'Quantity Updated',
        `Added 1 more share of ${stock.company} (${stock.symbol}) to your portfolio.`
      );
      return;
    }

    setHoldings((prev) => [
      ...prev,
      {
        id: Date.now(),
        company: stock.company,
        ticker: stock.symbol,
        quantity: 1,
        buyPrice: stock.price,
        livePrice: stock.price,
      },
    ]);
    showSuccessAlert(
      'Added to Portfolio',
      `${stock.company} (${stock.symbol}) has been added to your portfolio.`
    );
  };

  return (
    <div className="dashboard-layout">
      <Sidebar userName={userName} userEmail={userEmail} onLogout={onLogout} />

      <div className="dashboard-main">
        {/* Top Bar */}
        <div className="dashboard-topbar">
          <div className="dashboard-breadcrumb">
            Portfolio workspace / <span>Stock Market</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div className="market-feed-badge">
              <div className="market-feed-dot" />
              {isLiveFeed ? 'NSE Live Feed' : 'Market feed demo'}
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
          <h1 className="page-heading">Stock Market</h1>

          <div className="portfolio-main-card">
            <div className="stock-market-card-top">
              <div>
                <div className="section-title">Stock market</div>
                <div className="section-sub">
                  {isLiveFeed
                    ? `Live NSE stock master and market prices (${stocks.length} stocks)`
                    : 'Sample NSE stock master and market prices'}
                </div>
              </div>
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
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table className="dash-table">
                <thead>
                  <tr>
                    <th>COMPANY</th>
                    <th>SYMBOL</th>
                    <th>EXCHANGE</th>
                    <th>LAST PRICE</th>
                    <th>CHANGE</th>
                    <th>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStocks.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', padding: '32px 12px', color: '#94a3b8' }}>
                        No stocks match "{searchQuery}".
                      </td>
                    </tr>
                  ) : (
                    paginatedStocks.map((stock) => {
                      const chg = parseFloat(String(stock.change ?? 0).replace('%', '')) || 0;
                      return (
                        <tr key={stock.symbol}>
                          <td className="stock-market-company">{stock.company}</td>
                          <td className="stock-market-symbol">{stock.symbol}</td>
                          <td className="stock-market-exchange">{stock.exchange || 'NSE'}</td>
                          <td className="stock-market-price">{fmt(stock.price)}</td>
                          <td className={chg >= 0 ? 'gain-text' : 'loss-text'}>
                            {chg >= 0 ? '+' : ''}{chg.toFixed(2)}%
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn-add-portfolio-row"
                              onClick={() => handleAddToPortfolio(stock)}
                            >
                              + Add to portfolio
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <Pagination
              currentPage={safePage}
              totalItems={filteredStocks.length}
              pageSize={PAGE_SIZE}
              onPageChange={setCurrentPage}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default StockMarket;
