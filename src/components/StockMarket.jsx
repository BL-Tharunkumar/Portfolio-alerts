import React, { useState, useEffect, useMemo } from 'react';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import Pagination from './Pagination';
import { API_BASE, getAuthHeaders, subscribeToPriceStream } from '../utils/marketFeed';
import { showSuccessAlert, showErrorAlert } from '../utils/alert';

const SIMULATOR_API =
  import.meta.env.VITE_SIMULATOR_API_BASE_URL || import.meta.env.VITE_SIMULATOR_API_URL || '';

const fmt = (val) => {
  if (val == null || isNaN(val)) return '₹0.00';
  return '₹' + Number(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const StockMarket = ({ userName, userEmail, onLogout, holdings, setHoldings }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [stocks, setStocks] = useState([]);
  const [simPrices, setSimPrices] = useState({});
  const [loadingStocks, setLoadingStocks] = useState(true);
  const [isLiveFeed, setIsLiveFeed] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [addingSymbol, setAddingSymbol] = useState(null);

  const PAGE_SIZE = 10;

  useEffect(() => {
    document.body.style.overflow = 'auto';
    document.documentElement.style.overflow = 'auto';
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, []);

  // Fetch real-time NSE stocks on mount + auto-refresh every 5 seconds (like Home.jsx)
  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const loadStocks = async () => {
      try {
        const [res, simRes] = await Promise.all([
          fetch(`${API_BASE}/api/stocks/prices`, { signal: controller.signal }),
          fetch(`${SIMULATOR_API}/api/simulator/prices`, { signal: controller.signal }).catch(() => null),
        ]);
        if (simRes?.ok && active) {
          const simData = await simRes.json().catch(() => null);
          if (Array.isArray(simData)) {
            const simMap = {};
            simData.forEach((s) => {
              const sym = (s.symbol || s.tickerSymbol || '').toUpperCase();
              const p = Number(s.price ?? s.currentPrice ?? 0);
              if (sym && p > 0) simMap[sym] = p;
            });
            setSimPrices(simMap);
          }
        }
        if (!res.ok || !active) return;
        const data = await res.json();

        if (active && Array.isArray(data)) {
          setStocks((prev) => {
            if (prev.length === 0) return data;
            const prevMap = new Map(
              prev.map((s) => [(s.symbol || s.tickerSymbol || '').toUpperCase(), s])
            );
            return data.map((item) => {
              const sym = (item.symbol || item.tickerSymbol || '').toUpperCase();
              const nextPrice = Number(item.price ?? item.currentPrice ?? 0);
              const old = prevMap.get(sym);
              const oldPrice = Number(old?.price ?? old?.currentPrice ?? 0);
              const nextChange =
                item.change != null
                  ? item.change
                  : oldPrice > 0 && nextPrice > 0 && oldPrice !== nextPrice
                    ? ((nextPrice - oldPrice) / oldPrice) * 100
                    : old?.change ?? item.change;
              return { ...item, change: nextChange };
            });
          });
          setIsLiveFeed(data.length > 0);
        }
      } catch {
        // Ignore abort or transient network errors
      } finally {
        if (active) setLoadingStocks(false);
      }
    };

    loadStocks();
    const timer = setInterval(loadStocks, 5000);

    return () => {
      active = false;
      controller.abort();
      clearInterval(timer);
    };
  }, []);

  // Real-time SSE stream listener for all NSE stocks (updates price & change)
  useEffect(() => {
    return subscribeToPriceStream(({ symbol, price, change }) => {
      setIsLiveFeed(true);
      setStocks((prev) =>
        prev.map((s) => {
          if ((s.symbol || s.tickerSymbol || '').toUpperCase() !== symbol) return s;
          const prevPrice = Number(s.price ?? s.currentPrice ?? 0);
          const computedChange =
            change != null
              ? change
              : prevPrice > 0 && prevPrice !== price
                ? ((price - prevPrice) / prevPrice) * 100
                : s.change;
          return { ...s, price, change: computedChange };
        })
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

  const handleAddToPortfolio = async (stock) => {
    const sym = (stock.symbol || '').toUpperCase();
    const buyPrice = Number(stock.price) || 0;
    if (!sym || buyPrice <= 0) return;

    setAddingSymbol(sym);
    try {
      const headers = {
        'Content-Type': 'application/json',
        ...getAuthHeaders(userEmail),
      };

      const res = await fetch(`${API_BASE}/api/portfolio/holdings`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          tickerSymbol: sym,
          quantity: 1,
          buyPrice,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showErrorAlert('Add Failed', data?.message || 'Could not save holding to portfolio.');
        return;
      }

      // Refresh holdings from DB so MyPortfolio & Home reflect the persisted data
      const listRes = await fetch(`${API_BASE}/api/portfolio/holdings`, {
        headers: getAuthHeaders(userEmail),
      });
      const listData = listRes.ok ? await listRes.json().catch(() => null) : null;
      if (Array.isArray(listData?.holdings)) {
        setHoldings(
          listData.holdings.map((h) => ({
            id: h.id,
            company: h.company || h.companyName,
            ticker: h.ticker || h.tickerSymbol,
            quantity: Number(h.quantity),
            buyPrice: Number(h.buyPrice),
            livePrice: Number(h.livePrice ?? h.currentPrice ?? h.buyPrice),
          }))
        );
      } else {
        const existing = holdings.find((h) => (h.ticker || '').toUpperCase() === sym);
        if (existing) {
          setHoldings((prev) =>
            prev.map((h) =>
              (h.ticker || '').toUpperCase() === sym ? { ...h, quantity: h.quantity + 1 } : h
            )
          );
        } else {
          setHoldings((prev) => [
            ...prev,
            {
              id: data?.id ?? Date.now(),
              company: stock.company,
              ticker: sym,
              quantity: 1,
              buyPrice,
              livePrice: buyPrice,
            },
          ]);
        }
      }

      showSuccessAlert(
        'Added to Portfolio',
        `${stock.company} (${sym}) has been saved to your portfolio.`
      );
    } catch {
      showErrorAlert('Network Error', 'Could not reach portfolio service.');
    } finally {
      setAddingSymbol(null);
    }
  };

  return (
    <div className="dashboard-layout">
      <Sidebar userName={userName} userEmail={userEmail} onLogout={onLogout} />

      <div className="dashboard-main">
        <Topbar
          title="Stock Market"
          feedLabel={isLiveFeed ? 'NSE Live Feed' : 'Loading...'}
        />

        <div className="dashboard-content">
          <h1 className="page-heading">Stock Market</h1>

          <div className="portfolio-main-card">
            <div className="stock-market-card-top">
              <div>
                <div className="section-title">Stock market</div>
                <div className="section-sub">
                  {isLiveFeed
                    ? `Live NSE stock master and market prices (${stocks.length} stocks)`
                    : 'NSE stock master and market prices'}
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
                    <th>SIMULATOR PRICE</th>
                    <th>CHANGE</th>
                    <th>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingStocks ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', padding: '32px 12px', color: '#94a3b8' }}>
                        Loading stocks from database...
                      </td>
                    </tr>
                  ) : stocks.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', padding: '32px 12px', color: '#94a3b8' }}>
                        No data available.
                      </td>
                    </tr>
                  ) : filteredStocks.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', padding: '32px 12px', color: '#94a3b8' }}>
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
                          <td className="stock-market-price" style={{ color: '#2563eb', fontWeight: 700 }}>
                            {simPrices[(stock.symbol || '').toUpperCase()] != null
                              ? fmt(simPrices[(stock.symbol || '').toUpperCase()])
                              : '—'}
                          </td>
                          <td className={chg >= 0 ? 'gain-text' : 'loss-text'}>
                            {chg >= 0 ? '+' : ''}{chg.toFixed(2)}%
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn-add-portfolio-row"
                              onClick={() => handleAddToPortfolio(stock)}
                              disabled={addingSymbol === stock.symbol}
                            >
                              {addingSymbol === stock.symbol ? 'Adding...' : '+ Add to portfolio'}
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