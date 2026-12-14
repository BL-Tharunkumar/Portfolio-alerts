// import React, { useState, useEffect, useRef } from 'react';
// import Sidebar from './Sidebar';
// import Topbar from './Topbar';
// import { subscribeToAlertStream, resolveUserId, deleteAlertHistoryItem } from '../utils/alertHistory';
// import { showErrorAlert } from '../utils/alert';

// const AlertHistory = ({ userName, userEmail, onLogout }) => {
//   const [history, setHistory] = useState([]);
//   const [loading, setLoading] = useState(true);
//   const [deletingId, setDeletingId] = useState(null);
//   const dismissedIdsRef = useRef(new Set());

//   const removeHistoryItem = async (item) => {
//     setDeletingId(item.id);
//     try {
//       await deleteAlertHistoryItem(userEmail, item.tickerSymbol, item.alertType);
//       dismissedIdsRef.current.add(item.id);
//       setHistory((prev) => prev.filter((x) => x.id !== item.id));
//     } catch (err) {
//       showErrorAlert('Delete Failed', err.message || 'Could not delete alert history.');
//     } finally {
//       setDeletingId(null);
//     }
//   };

//   const clearAllHistory = () => {
//     history.forEach((item) => dismissedIdsRef.current.add(item.id));
//     setHistory([]);
//   };

//   useEffect(() => {
//     const resolvedUserId = resolveUserId(userEmail);
//     if (!resolvedUserId) {
//       setLoading(false);
//       return;
//     }

//     return subscribeToAlertStream(resolvedUserId, {
//       onInitialAlerts: (items) => {
//         setHistory(items.filter((item) => !dismissedIdsRef.current.has(item.id)));
//         setLoading(false);
//       },
//       onNewAlert: (item) => {
//         if (dismissedIdsRef.current.has(item.id)) return;
//         setHistory((prev) => [item, ...prev.filter((p) => p.id !== item.id)]);
//         setLoading(false);
//       },
//       onError: () => {
//         setLoading(false);
//       },
//     });
//   }, [userEmail]);

//   const formatTime = (time) => {
//     if (!time) return '';

//     const [datePart, timePart] = time.split(', ');

//     if (!datePart || !timePart) return time;

//     const [hours, minutes, seconds] = timePart.split(':');

//     const date = new Date();
//     date.setHours(Number(hours), Number(minutes), Number(seconds || 0));

//     const formattedTime = date.toLocaleTimeString('en-US', {
//       hour: '2-digit',
//       minute: '2-digit',
//       hour12: true,
//     });

//     return `${datePart}, ${formattedTime}`;
//   };

//   useEffect(() => {
//     document.body.style.overflow = 'auto';
//     document.documentElement.style.overflow = 'auto';
//     return () => {
//       document.body.style.overflow = '';
//       document.documentElement.style.overflow = '';
//     };
//   }, []);



//   return (
//     <div className="dashboard-layout">
//       <Sidebar userName={userName} userEmail={userEmail} onLogout={onLogout} />

//       <div className="dashboard-main">
//         <Topbar title="Alert History" />

//         <div className="dashboard-content">
//           <h1 className="page-heading">Alert History</h1>

//           <div className="portfolio-main-card">
//             <div className="portfolio-card-top">
//               <div>
//                 <div className="section-title">Alert history</div>
//                 <div className="section-sub">Price threshold events and notification records</div>
//               </div>
//               <button
//                 type="button"
//                 className="btn-upload-excel"
//                 onClick={clearAllHistory}
//               >
//                 Clear history
//               </button>
//             </div>

//             {loading ? (
//               <div className="empty-state" style={{ padding: '40px 16px' }}>
//                 Loading alert history...
//               </div>
//             ) : history.length === 0 ? (
//               <div className="empty-state" style={{ padding: '40px 16px' }}>
//                 No triggered alerts yet. Events will appear here when a stock crosses a configured threshold.
//               </div>
//             ) : (
//               <div className="alert-history-list">
//                 {history.map((item) => (
//                   <div key={item.id} className="alert-history-card">
//                     <div className="alert-history-content">
//                       <div className="alert-history-msg">
//                         {item.message}
//                       </div>
//                       <div className="alert-history-time">
//                         {formatTime(item.time)}
//                       </div>
//                     </div>
//                     <button
//                       type="button"
//                       className="alert-history-close"
//                       onClick={() => removeHistoryItem(item)}
//                       disabled={deletingId === item.id}
//                       aria-label="Dismiss alert"
//                       title="Delete alert"
//                     >
//                       ✕
//                     </button>
//                   </div>
//                 ))}
//               </div>
//             )}
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// };

// export default AlertHistory;




import React, { useState, useEffect, useRef } from 'react';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import { subscribeToAlertStream, resolveUserId, deleteAlertHistoryItem, clearAllAlertHistory } from '../utils/alertHistory';
import { showErrorAlert } from '../utils/alert';

const AlertHistory = ({ userName, userEmail, onLogout }) => {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const dismissedIdsRef = useRef(new Set());

  const removeHistoryItem = async (item) => {
    setDeletingId(item.id);
    try {
      await deleteAlertHistoryItem(userEmail, item.tickerSymbol, item.alertType);
      dismissedIdsRef.current.add(item.id);
      setHistory((prev) => prev.filter((x) => x.id !== item.id));
    } catch (err) {
      showErrorAlert('Delete Failed', err.message || 'Could not delete alert history.');
    } finally {
      setDeletingId(null);
    }
  };

  const clearAllHistory = async () => {
    try {
      await clearAllAlertHistory(userEmail);
      history.forEach((item) => dismissedIdsRef.current.add(item.id));
      setHistory([]);
    } catch (err) {
      showErrorAlert('Clear Failed', err.message || 'Could not clear alert history.');
    }
  };

  useEffect(() => {
    const resolvedUserId = resolveUserId(userEmail);
    if (!resolvedUserId) {
      setLoading(false);
      return;
    }

    return subscribeToAlertStream(resolvedUserId, {
      onInitialAlerts: (items) => {
        setHistory(items.filter((item) => !dismissedIdsRef.current.has(item.id)));
        setLoading(false);
      },
      onNewAlert: (item) => {
        if (dismissedIdsRef.current.has(item.id)) return;
        setHistory((prev) => [item, ...prev.filter((p) => p.id !== item.id)]);
        setLoading(false);
      },
      onError: () => {
        setLoading(false);
      },
    });
  }, [userEmail]);

  const formatTime = (time) => {
    if (!time) return '';

    const [datePart, timePart] = time.split(', ');

    if (!datePart || !timePart) return time;

    const [hours, minutes, seconds] = timePart.split(':');

    const date = new Date();
    date.setHours(Number(hours), Number(minutes), Number(seconds || 0));

    const formattedTime = date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    return `${datePart}, ${formattedTime}`;
  };

  useEffect(() => {
    document.body.style.overflow = 'auto';
    document.documentElement.style.overflow = 'auto';
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, []);



  return (
    <div className="dashboard-layout">
      <Sidebar userName={userName} userEmail={userEmail} onLogout={onLogout} />

      <div className="dashboard-main">
        <Topbar title="Alert History" />

        <div className="dashboard-content">
          <h1 className="page-heading">Alert History</h1>

          <div className="portfolio-main-card">
            <div className="portfolio-card-top">
              <div>
                <div className="section-title">Alert history</div>
                <div className="section-sub">Price threshold events and notification records</div>
              </div>
              <button
                type="button"
                className="btn-upload-excel"
                onClick={clearAllHistory}
              >
                Clear history
              </button>
            </div>

            {loading ? (
              <div className="empty-state" style={{ padding: '40px 16px' }}>
                Loading alert history...
              </div>
            ) : history.length === 0 ? (
              <div className="empty-state" style={{ padding: '40px 16px' }}>
                No triggered alerts yet. Events will appear here when a stock crosses a configured threshold.
              </div>
            ) : (
              <div className="alert-history-list">
                {history.map((item) => (
                  <div key={item.id} className="alert-history-card">
                    <div className="alert-history-content">
                      <div className="alert-history-msg">
                        {item.message}
                      </div>
                      <div className="alert-history-time">
                        {formatTime(item.time)}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="alert-history-close"
                      onClick={() => removeHistoryItem(item)}
                      disabled={deletingId === item.id}
                      aria-label="Dismiss alert"
                      title="Delete alert"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AlertHistory;
