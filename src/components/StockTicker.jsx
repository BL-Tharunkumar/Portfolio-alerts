import React from 'react';

const tickerData = [
  { symbol: 'TCS', price: '767.31', change: '+0.2%' },
  { symbol: 'HDFCBANK', price: '1734.65', change: '+0.21%' },
  { symbol: 'INFY', price: '144.68', change: '-0.13%' },
  { symbol: 'ITC', price: '1326.87', change: '+0.08%' },
  { symbol: 'SBIN', price: '1619.24', change: '-0.31%' },
  { symbol: 'RELIANCE', price: '1975.31', change: '-0.16%' },
  { symbol: 'BHARTIARTL', price: '1288.40', change: '+0.45%' },
  { symbol: 'ICICIBANK', price: '1120.10', change: '+0.15%' },
  { symbol: 'LT', price: '3480.00', change: '-0.25%' },
  { symbol: 'WIPRO', price: '480.60', change: '+0.32%' },
];

const StockTicker = () => {
  // Duplicate data to achieve seamless infinite looping
  const duplicatedList = [...tickerData, ...tickerData];

  return (
    <footer className="fixed-bottom bg-white border-top py-2 ticker-bar shadow-sm">
      <div className="ticker-wrapper">
        <div className="ticker-track">
          {duplicatedList.map((item, index) => {
            const isUp = item.change.startsWith('+');
            return (
              <div key={index} className="ticker-item d-flex align-items-center gap-2">
                <span className="fw-bold text-dark">{item.symbol}</span>
                <span className="text-secondary">{item.price}</span>
                <span className={isUp ? 'text-success fw-semibold' : 'text-danger fw-semibold'}>
                  {isUp ? '▲' : '▼'} {item.change}
                </span>
                <span className="ticker-separator text-muted mx-2">•</span>
              </div>
            );
          })}
        </div>
      </div>
    </footer>
  );
};

export default StockTicker;
