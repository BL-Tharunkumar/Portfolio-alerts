import React, { useState, useEffect, useCallback } from 'react';
import Sidebar from '../components/Sidebar';
import Topbar from '../components/Topbar';
import { getAuthHeaders } from '../utils/marketFeed';

const HOST = '10.7.7.106';
const HOST1 = '10.7.7.216';
// Simulator service base URL (port 8084)
// const SIM_API_BASE = import.meta.env.VITE_SIMULATOR_API_BASE_URL || `http://${HOST}:8084`;
// // User service base URL (port 8082)
// const USER_API_BASE = import.meta.env.VITE_USER_API_BASE_URL || `http://${HOST}:8082`;

const SIM_API_BASE = import.meta.env.VITE_SIMULATOR_API_BASE_URL;
// User service base URL (port 8082)
const USER_API_BASE = import.meta.env.VITE_USER_API_BASE_URL;

const SCENARIO_OPTIONS = [
  'NORMAL',
  'GRADUAL_INCREASE',
  'GRADUAL_DECREASE',
  'SUDDEN_SPIKE',
  'SUDDEN_DROP',
  'DATA_INTERRUPTION',
  'CUSTOM',
];

const normalizeRole = (role) => {
  if (!role) return 'USER';
  return String(role).trim().toUpperCase().replace(/^ROLE_/, '');
};

export default function AdminHome({ userName, userEmail: propEmail, userRole: propRole, onLogout }) {
  const userEmail = propEmail || localStorage.getItem('userEmail') || '';
  const userRole = normalizeRole(propRole || localStorage.getItem('userRole'));

  const [prices, setPrices] = useState([]);
  const [autoEnabled, setAutoEnabled] = useState(true);
  const [priceInputs, setPriceInputs] = useState({});
  const [eventType, setEventType] = useState('BULL_RALLY');
  const [eventReason, setEventReason] = useState('');
  const [percentageMove, setPercentageMove] = useState('5');
  const [statusMsg, setStatusMsg] = useState('');
  const [statusIsError, setStatusIsError] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [editingUser, setEditingUser] = useState(null);
  const [activeTab, setActiveTab] = useState('market');
  const [stockSearch, setStockSearch] = useState('');
  const [stockPage, setStockPage] = useState(1);
  const [userPage, setUserPage] = useState(1);
  const ITEMS_PER_PAGE = 10;
  const [serviceHealth, setServiceHealth] = useState([
    { name: 'User Service', port: 8082, status: 'CHECKING' },
    { name: 'Portfolio Service', port: 8083, status: 'CHECKING' },
    { name: 'Market Simulator', port: 8084, status: 'CHECKING' },
    { name: 'Market Alert Service', port: 8085, status: 'CHECKING' },
  ]);

  // Create Admin form state (only for SUPER_ADMIN)
  const [users, setUsers] = useState([]);
  const [newAdmin, setNewAdmin] = useState({
    username: '',
    email: '',
    password: '',
    role: 'SUPER_ADMIN',
    active: true,
  });

  // IoT Simulator state
  const [devices, setDevices] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [runs, setRuns] = useState([]);

  const [newDevice, setNewDevice] = useState({
    deviceId: '',
    deviceName: '',
    deviceType: 'STOCK_FEED',
    status: 'ACTIVE',
  });

  const [newProfile, setNewProfile] = useState({
    profileName: '',
    deviceId: '',
    scenarioType: 'NORMAL',
    intervalMs: 2000,
    minValue: 100,
    maxValue: 500,
    stepSize: 2.5,
  });

  const [selectedProfileId, setSelectedProfileId] = useState('');

  const showStatus = (msg, isError = false) => {
    setStatusMsg(msg);
    setStatusIsError(isError);
  };

  const getHeaders = useCallback(
    () => ({
      ...getAuthHeaders(userEmail),
      'Content-Type': 'application/json',
    }),
    [userEmail]
  );

  const fetchSimulatorData = useCallback(async () => {
    try {
      const headers = getHeaders();
      const [statusRes, pricesRes] = await Promise.all([
        fetch(`${SIM_API_BASE}/api/simulator/status`, { headers }),
        fetch(`${SIM_API_BASE}/api/simulator/prices`, { headers }),
      ]);
      if (statusRes.ok) {
        const statusData = await statusRes.json();
        setAutoEnabled(Boolean(statusData.autoSimulationEnabled));
      }
      if (pricesRes.ok) {
        const pricesData = await pricesRes.json();
        setPrices(Array.isArray(pricesData) ? pricesData : []);
      }
    } catch (err) {
      console.error('Failed to fetch simulator data', err);
    }
  }, [getHeaders]);

  const fetchIotData = useCallback(async () => {
    try {
      const headers = getHeaders();
      const [devRes, profRes, runRes] = await Promise.all([
        fetch(`${SIM_API_BASE}/api/devices`, { headers }),
        fetch(`${SIM_API_BASE}/api/simulation-profiles`, { headers }),
        fetch(`${SIM_API_BASE}/api/simulation-runs`, { headers }),
      ]);
      if (devRes.ok) {
        const devData = await devRes.json();
        setDevices(Array.isArray(devData) ? devData : []);
      }
      if (profRes.ok) {
        const profData = await profRes.json();
        setProfiles(Array.isArray(profData) ? profData : []);
      }
      if (runRes.ok) {
        const runData = await runRes.json();
        setRuns(Array.isArray(runData) ? runData : []);
      }
      const usersRes = await fetch(`${SIM_API_BASE}/api/users`, { headers });
      if (usersRes.ok) {
        const usersData = await usersRes.json();
        setUsers(Array.isArray(usersData) ? usersData : []);
      }
    } catch (err) {
      console.error('Failed to fetch IoT simulator data', err);
    }
  }, [getHeaders]);

  useEffect(() => {
    fetchSimulatorData();
    fetchIotData();
    const interval = setInterval(() => {
      fetchSimulatorData();
      fetchIotData();
    }, 5000);
    return () => clearInterval(interval);
  }, [fetchSimulatorData, fetchIotData]);

  // 1. Toggle Auto-Simulation
  const handleToggleAuto = async () => {
    try {
      const nextState = !autoEnabled;
      const res = await fetch(`${SIM_API_BASE}/api/simulator/auto?enabled=${nextState}`, {
        method: 'PATCH',
        headers: getHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        setAutoEnabled(Boolean(data.autoSimulationEnabled));
        showStatus(`Auto-simulation ${data.autoSimulationEnabled ? 'resumed' : 'paused'}.`);
      } else {
        showStatus('Failed to update auto-simulation status.', true);
      }
    } catch {
      showStatus('Unable to reach simulator service.', true);
    }
  };

  // 2. Trigger Manual Tick
  const handleManualTick = async () => {
    try {
      const res = await fetch(`${SIM_API_BASE}/api/simulator/tick`, {
        method: 'POST',
        headers: getHeaders(),
      });
      if (res.ok) {
        showStatus('Manual market tick triggered!');
        fetchSimulatorData();
      } else {
        showStatus('Failed to trigger manual tick.', true);
      }
    } catch {
      showStatus('Unable to reach simulator service.', true);
    }
  };

  // 3. Trigger Market-Wide Event
  const handleTriggerEvent = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${SIM_API_BASE}/api/simulator/events`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          eventType,
          reason: eventReason || `Admin triggered ${eventType}`,
          percentageMove: parseFloat(percentageMove) || 5.0,
        }),
      });
      if (res.ok) {
        showStatus(`Market event ${eventType} applied!`);
        setEventReason('');
        fetchSimulatorData();
      } else {
        showStatus('Failed to trigger market event.', true);
      }
    } catch {
      showStatus('Unable to reach simulator service.', true);
    }
  };

  // 4. Override Single Stock Price
  const handleOverridePrice = async (symbol, customPrice = null) => {
    const newPrice = customPrice !== null ? parseFloat(customPrice) : parseFloat(priceInputs[symbol]);
    if (isNaN(newPrice) || newPrice <= 0) {
      showStatus(`Enter a valid positive price for ${symbol}`, true);
      return;
    }
    try {
      const res = await fetch(`${SIM_API_BASE}/api/simulator/prices/${symbol}?price=${newPrice}`, {
        method: 'PUT',
        headers: getHeaders(),
      });
      if (res.ok) {
        showStatus(`Updated ${symbol} price to ₹${newPrice}`);
        setPriceInputs((prev) => ({ ...prev, [symbol]: '' }));
        fetchSimulatorData();
      } else {
        showStatus(`Failed to update ${symbol}`, true);
      }
    } catch {
      showStatus('Unable to reach simulator service.', true);
    }
  };

  // 5. Create New Admin (SUPER_ADMIN only)
  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${USER_API_BASE}/api/users`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(newAdmin),
      });
      if (res.ok) {
        showStatus(`${newAdmin.role} user ${newAdmin.username} created!`);
        setNewAdmin({ username: '', email: '', password: '', role: 'SUPER_ADMIN', active: true });
        fetchIotData();
      } else {
        const errText = await res.text();
        showStatus(errText || 'Failed to create admin user.', true);
      }
    } catch {
      showStatus('Unable to reach user service.', true);
    }
  };

  const handleToggleUserRole = async (u) => {
    const nextRole = normalizeRole(u.role) === 'SUPER_ADMIN' ? 'USER' : 'SUPER_ADMIN';
    try {
      const res = await fetch(`${SIM_API_BASE}/api/users/${u.id}/role`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({ role: nextRole }),
      });
      if (res.ok) {
        showStatus(`Updated ${u.username || u.email} to ${nextRole}`);
        fetchIotData();
      } else {
        showStatus('Failed to update user role.', true);
      }
    } catch {
      showStatus('Unable to reach simulator service.', true);
    }
  };

  const handleEditUserSave = async () => {
    if (!editingUser) return;
    try {
      const res = await fetch(`${USER_API_BASE}/api/users/${editingUser.id}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({
          name: editingUser.name,
          email: editingUser.email,
          role: editingUser.role,
        }),
      });
      if (res.ok) {
        showStatus(`Updated user ${editingUser.name || editingUser.email}`);
        setEditingUser(null);
        fetchIotData();
      } else {
        const err = await res.json().catch(() => ({}));
        showStatus(err.message || 'Failed to update user.', true);
      }
    } catch {
      showStatus('Unable to reach user service.', true);
    }
  };

  const handleSoftDeleteUser = async (u) => {
    if (!window.confirm(`Soft delete user ${u.name || u.email}?`)) return;
    try {
      const res = await fetch(`${USER_API_BASE}/api/users/${u.id}`, {
        method: 'DELETE',
        headers: getHeaders(),
      });
      if (res.ok) {
        showStatus(`Deleted user ${u.name || u.email}`);
        fetchIotData();
      } else {
        showStatus('Failed to delete user.', true);
      }
    } catch {
      showStatus('Unable to reach user service.', true);
    }
  };

  // 6. IoT Device Create
  const handleCreateDevice = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${SIM_API_BASE}/api/devices`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(newDevice),
      });
      if (res.ok) {
        showStatus(`IoT Device ${newDevice.deviceName} created!`);
        setNewDevice({ deviceId: '', deviceName: '', deviceType: 'STOCK_FEED', status: 'ACTIVE' });
        fetchIotData();
      } else {
        showStatus('Failed to create IoT device.', true);
      }
    } catch {
      showStatus('Unable to reach simulator service.', true);
    }
  };

  // 7. IoT Simulation Profile Create
  const handleCreateProfile = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${SIM_API_BASE}/api/simulation-profiles`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          name: newProfile.profileName,
          eventType: newProfile.scenarioType || 'NORMAL',
          intervalMs: Number(newProfile.intervalMs) || 2000,
          generatorType: 'STOCK_PRICE',
          configurationJson: JSON.stringify({
            deviceId: newProfile.deviceId,
            minValue: Number(newProfile.minValue) || 0,
            maxValue: Number(newProfile.maxValue) || 100,
            stepSize: Number(newProfile.stepSize) || 1,
          }),
        }),
      });
      if (res.ok) {
        showStatus(`Simulation profile ${newProfile.profileName} created!`);
        setNewProfile({
          profileName: '',
          deviceId: '',
          scenarioType: 'NORMAL',
          intervalMs: 2000,
          minValue: 100,
          maxValue: 500,
          stepSize: 2.5,
        });
        fetchIotData();
      } else {
        showStatus('Failed to create simulation profile.', true);
      }
    } catch {
      showStatus('Unable to reach simulator service.', true);
    }
  };

  // 8. Start Simulation Run
  const handleStartRun = async (e) => {
    e.preventDefault();
    if (!selectedProfileId) {
      showStatus('Select a simulation profile to start.', true);
      return;
    }
    try {
      const profile = profiles.find((p) => String(p.id) === String(selectedProfileId));
      let deviceId = devices[0]?.id;
      if (profile?.configurationJson) {
        try {
          const cfg = JSON.parse(profile.configurationJson);
          if (cfg.deviceId) deviceId = Number(cfg.deviceId);
        } catch {
          // ignore parse error and use fallback deviceId
        }
      }
      const res = await fetch(`${SIM_API_BASE}/api/simulation-runs`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          deviceId: Number(deviceId),
          profileId: Number(selectedProfileId),
          scenario: profile?.eventType || 'NORMAL',
        }),
      });
      if (res.ok) {
        showStatus('Simulation run started!');
        fetchIotData();
      } else {
        showStatus('Failed to start simulation run.', true);
      }
    } catch {
      showStatus('Unable to reach simulator service.', true);
    }
  };

  // 9. Pause / Resume / Stop Run
  const handleRunAction = async (runId, action) => {
    try {
      const res = await fetch(`${SIM_API_BASE}/api/simulation-runs/${runId}/${action}`, {
        method: 'POST',
        headers: getHeaders(),
      });
      if (res.ok) {
        showStatus(`Simulation run ${action}d.`);
        fetchIotData();
      } else {
        showStatus(`Failed to ${action} run.`, true);
      }
    } catch {
      showStatus('Unable to reach simulator service.', true);
    }
  };

  const checkServiceHealth = useCallback(async () => {
    const targets = [
      { name: 'User Service', port: 8082, url: `${USER_API_BASE}/api/users`, headers: getAuthHeaders() },
      { name: 'Portfolio Service', port: 8083, url: `http://${HOST}:8083/api/stocks`, headers: {} },
      { name: 'Market Simulator', port: 8084, url: `${SIM_API_BASE}/api/simulator/status`, headers: getAuthHeaders() },
      { name: 'Market Alert Service', port: 8085, url: `http://${HOST}:8085/actuator/health`, headers: {} },
    ];
    const results = await Promise.all(
      targets.map(async (svc) => {
        try {
          const res = await fetch(svc.url, {
            headers: svc.headers,
            signal: AbortSignal.timeout(2500),
          });
          return { name: svc.name, port: svc.port, status: res.ok ? 'UP' : 'DOWN' };
        } catch {
          return { name: svc.name, port: svc.port, status: 'DOWN' };
        }
      })
    );
    setServiceHealth(results);
  }, []);

  useEffect(() => {
    checkServiceHealth();
  }, [checkServiceHealth]);

  return (
    <div className="dashboard-layout">
      <Sidebar userName={userName} userEmail={userEmail} userRole={userRole} onLogout={onLogout} />
      <div className="main-content">
        <Topbar title="Admin Market Simulator" />

        <div className="admin-container" style={{ padding: '24px' }}>
          {statusMsg && (
            <div
              className={`admin-status-banner ${statusIsError ? 'error' : 'success'}`}
              style={{
                position: 'fixed',
                top: '20px',
                right: '24px',
                zIndex: 9999,
                padding: '12px 18px',
                borderRadius: '10px',
                boxShadow: '0 8px 24px rgba(15, 23, 42, 0.18)',
                backgroundColor: statusIsError ? '#fee2e2' : '#dcfce7',
                color: statusIsError ? '#991b1b' : '#166534',
                border: `1px solid ${statusIsError ? '#fca5a5' : '#86efac'}`,
                fontWeight: 600,
              }}
            >
              {statusMsg}
            </div>
          )}

          {/* Top KPI Summary Strip */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px', marginBottom: '20px' }}>
            <div className="admin-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>AUTO-SIMULATION</span>
              <span style={{ fontSize: '20px', fontWeight: 700, color: autoEnabled ? '#16a34a' : '#d97706' }}>
                {autoEnabled ? '● RUNNING' : '❚❚ PAUSED'}
              </span>
            </div>
            <div className="admin-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>TRACKED STOCKS</span>
              <span style={{ fontSize: '20px', fontWeight: 700 }}>{prices.length}</span>
            </div>
            <div className="admin-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>REGISTERED USERS</span>
              <span style={{ fontSize: '20px', fontWeight: 700 }}>{users.length}</span>
            </div>
            <div className="admin-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>SERVICES UP</span>
              <span style={{ fontSize: '20px', fontWeight: 700, color: '#2563eb' }}>
                {Object.values(serviceHealth).filter((s) => s.status === 'UP').length} / 4
              </span>
            </div>
          </div>

          {/* Modern Segmented Tab Bar */}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '20px', background: '#f1f5f9', padding: '6px', borderRadius: '12px', width: 'fit-content' }}>
            {[
              { id: 'market', label: 'Market & Prices' },
              { id: 'iot', label: 'IoT Simulator' },
              { id: 'users', label: 'Users & Access' },
              { id: 'health', label: 'System Health' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  border: 'none',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: '13px',
                  backgroundColor: activeTab === tab.id ? '#2563eb' : 'transparent',
                  color: activeTab === tab.id ? '#ffffff' : '#475569',
                  transition: 'all 0.15s ease',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'health' && (
            <div className="admin-card" style={{ marginBottom: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h3 className="admin-card-title" style={{ margin: 0 }}>Microservice Health</h3>
                <button type="button" className="admin-btn-secondary" onClick={checkServiceHealth}>
                  Refresh Health
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
                {serviceHealth.map((svc) => {
                  const isUp = svc.status === 'UP';
                  return (
                    <div
                      key={svc.port}
                      style={{
                        padding: '12px 14px',
                        borderRadius: 8,
                        border: '1px solid #e2e8f0',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 14 }}>{svc.name}</div>
                        <div style={{ fontSize: 12, color: '#64748b' }}>Port {svc.port}</div>
                      </div>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: 999,
                          backgroundColor: isUp ? '#dcfce7' : '#fee2e2',
                          color: isUp ? '#166534' : '#991b1b',
                        }}
                      >
                        {svc.status}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

          )}
          {activeTab === 'market' && (
            <>
              {/* Simulator Controls */}
              <div className="admin-card" style={{ marginBottom: '24px' }}>
                <h3>Market Simulator Controls</h3>
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginTop: '12px' }}>
                  <button onClick={handleToggleAuto} className="admin-btn-primary">
                    {autoEnabled ? 'Pause Auto-Simulation' : 'Resume Auto-Simulation'}
                  </button>
                  <button onClick={handleManualTick} className="admin-btn-secondary">
                    Trigger Manual Tick
                  </button>
                </div>
              </div>

              {/* Market-Wide Event */}
              <form onSubmit={handleTriggerEvent} className="admin-card" style={{ marginBottom: '24px' }}>
                <h3>Trigger Market-Wide Event</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginTop: '12px' }}>
                  <div>
                    <label className="alert-field-label" htmlFor="event-type">Event Type</label>
                    <select
                      id="event-type"
                      value={eventType}
                      onChange={(e) => setEventType(e.target.value)}
                      className="alert-input"
                    >
                      <option value="BULL_RALLY">BULL_RALLY</option>
                      <option value="MARKET_CRASH">MARKET_CRASH</option>
                      <option value="VOLATILITY_SPIKE">VOLATILITY_SPIKE</option>
                    </select>
                  </div>
                  <div>
                    <label className="alert-field-label" htmlFor="event-move">Percentage Move (%)</label>
                    <input
                      id="event-move"
                      type="number"
                      step="0.1"
                      value={percentageMove}
                      onChange={(e) => setPercentageMove(e.target.value)}
                      className="alert-input"
                    />
                  </div>
                  <div>
                    <label className="alert-field-label" htmlFor="event-reason">Reason</label>
                    <input
                      id="event-reason"
                      type="text"
                      placeholder="Optional reason"
                      value={eventReason}
                      onChange={(e) => setEventReason(e.target.value)}
                      className="alert-input"
                    />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                    <button type="submit" className="admin-btn-primary">Trigger Event</button>
                  </div>
                </div>
              </form>

              {/* Live Prices Override - Modern Searchable Table */}
              <div className="admin-card" style={{ marginBottom: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
                  <div>
                    <h3 style={{ margin: 0 }}>Stock Price Control</h3>
                    <span style={{ fontSize: '12px', color: '#64748b' }}>Quick-adjust by percentage or set an exact simulated price</span>
                  </div>
                  <input
                    type="text"
                    placeholder="Search symbol (e.g. RELIANCE)..."
                    value={stockSearch}
                    onChange={(e) => { setStockSearch(e.target.value); setStockPage(1); }}
                    className="alert-input"
                    style={{ maxWidth: '260px' }}
                  />
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table className="dash-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ textAlign: 'left', borderBottom: '1px solid #e2e8f0', fontSize: '12px', color: '#64748b' }}>
                        <th style={{ padding: '10px 8px' }}>SYMBOL</th>
                        <th style={{ padding: '10px 8px' }}>CURRENT PRICE</th>
                        <th style={{ padding: '10px 8px' }}>QUICK ADJUST</th>
                        <th style={{ padding: '10px 8px' }}>CUSTOM OVERRIDE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        const filteredStocks = prices.filter(
                          (item) => !stockSearch || item.symbol.toLowerCase().includes(stockSearch.toLowerCase())
                        );
                        const startIdx = (stockPage - 1) * ITEMS_PER_PAGE;
                        return filteredStocks.slice(startIdx, startIdx + ITEMS_PER_PAGE);
                      })().map((item) => (
                        <tr key={item.symbol} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '10px 8px', fontWeight: 700 }}>{item.symbol}</td>
                          <td style={{ padding: '10px 8px', fontWeight: 600, color: '#0f172a' }}>₹{Number(item.price).toFixed(2)}</td>
                          <td style={{ padding: '10px 8px' }}>
                            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                              {[-5, -1, 1, 5].map((pct) => (
                                <button
                                  key={pct}
                                  type="button"
                                  onClick={() => handleOverridePrice(item.symbol, (Number(item.price) * (1 + pct / 100)).toFixed(2))}
                                  style={{
                                    padding: '4px 9px',
                                    borderRadius: '6px',
                                    border: '1px solid',
                                    borderColor: pct < 0 ? '#fecaca' : '#bbf7d0',
                                    backgroundColor: pct < 0 ? '#fef2f2' : '#f0fdf4',
                                    color: pct < 0 ? '#dc2626' : '#16a34a',
                                    fontSize: '12px',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                  }}
                                >
                                  {pct > 0 ? `+${pct}%` : `${pct}%`}
                                </button>
                              ))}
                            </div>
                          </td>
                          <td style={{ padding: '10px 8px' }}>
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', maxWidth: '220px' }}>
                              <input
                                type="number"
                                step="0.01"
                                placeholder="New price"
                                value={priceInputs[item.symbol] || ''}
                                onChange={(e) => setPriceInputs({ ...priceInputs, [item.symbol]: e.target.value })}
                                className="alert-input"
                                style={{ padding: '6px 10px' }}
                              />
                              <button type="button" onClick={() => handleOverridePrice(item.symbol)} className="admin-btn-primary" style={{ padding: '6px 12px', whiteSpace: 'nowrap' }}>
                                Apply
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {(() => {
                  const totalStocks = prices.filter(
                    (item) => !stockSearch || item.symbol.toLowerCase().includes(stockSearch.toLowerCase())
                  ).length;
                  const totalPages = Math.max(1, Math.ceil(totalStocks / ITEMS_PER_PAGE));
                  if (totalPages <= 1) return null;
                  return (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px', fontSize: '13px', color: '#64748b' }}>
                      <span>Showing {Math.min((stockPage - 1) * ITEMS_PER_PAGE + 1, totalStocks)}–{Math.min(stockPage * ITEMS_PER_PAGE, totalStocks)} of {totalStocks}</span>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <button
                          type="button"
                          className="admin-btn-secondary"
                          disabled={stockPage <= 1}
                          onClick={() => setStockPage((p) => Math.max(1, p - 1))}
                        >
                          Previous
                        </button>
                        <span>Page {stockPage} of {totalPages}</span>
                        <button
                          type="button"
                          className="admin-btn-secondary"
                          disabled={stockPage >= totalPages}
                          onClick={() => setStockPage((p) => Math.min(totalPages, p + 1))}
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </>
          )}

          {/* IoT Simulator Section */}
          {activeTab === 'iot' && (
            <div className="admin-card" style={{ marginBottom: '24px' }}>
              <h3>IoT Simulator Management</h3>

              {/* Create Device */}
              <form onSubmit={handleCreateDevice} style={{ marginTop: '16px', marginBottom: '20px' }}>
                <h4>1. Register IoT Device ({devices.length})</h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px', marginTop: '8px' }}>
                  <input
                    type="text"
                    required
                    placeholder="Device ID (e.g. dev-01)"
                    value={newDevice.deviceId}
                    onChange={(e) => setNewDevice({ ...newDevice, deviceId: e.target.value })}
                    className="alert-input"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Device Name"
                    value={newDevice.deviceName}
                    onChange={(e) => setNewDevice({ ...newDevice, deviceName: e.target.value })}
                    className="alert-input"
                  />
                  <select
                    value={newDevice.deviceType}
                    onChange={(e) => setNewDevice({ ...newDevice, deviceType: e.target.value })}
                    className="alert-input"
                  >
                    <option value="STOCK_FEED">STOCK_FEED</option>
                    <option value="SENSOR">SENSOR</option>
                    <option value="CUSTOM">CUSTOM</option>
                  </select>
                  <button type="submit" className="admin-btn-primary">Add Device</button>
                </div>
              </form>

              {/* Create Profile */}
              <form onSubmit={handleCreateProfile} style={{ marginBottom: '20px' }}>
                <h4>2. Create Simulation Profile ({profiles.length})</h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', marginTop: '8px' }}>
                  <input
                    type="text"
                    required
                    placeholder="Profile Name"
                    value={newProfile.profileName}
                    onChange={(e) => setNewProfile({ ...newProfile, profileName: e.target.value })}
                    className="alert-input"
                  />
                  <select
                    required
                    value={newProfile.deviceId}
                    onChange={(e) => setNewProfile({ ...newProfile, deviceId: e.target.value })}
                    className="alert-input"
                  >
                    <option value="">Select Device</option>
                    {devices.map((d) => (
                      <option key={d.id ?? d.deviceCode ?? d.deviceId} value={d.id ?? d.deviceCode ?? d.deviceId}>
                        {d.name || d.deviceName} ({d.deviceCode || d.deviceId})
                      </option>
                    ))}
                  </select>
                  <select
                    value={newProfile.scenarioType}
                    onChange={(e) => setNewProfile({ ...newProfile, scenarioType: e.target.value })}
                    className="alert-input"
                  >
                    {SCENARIO_OPTIONS.map((sc) => (
                      <option key={sc} value={sc}>{sc}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    placeholder="Interval (ms)"
                    value={newProfile.intervalMs}
                    onChange={(e) => setNewProfile({ ...newProfile, intervalMs: e.target.value })}
                    className="alert-input"
                  />
                  <button type="submit" className="admin-btn-primary">Create Profile</button>
                </div>
              </form>

              {/* Start & Manage Runs */}
              <form onSubmit={handleStartRun} style={{ marginBottom: '16px' }}>
                <h4>3. Simulation Runs ({runs.length})</h4>
                <div style={{ display: 'flex', gap: '10px', marginTop: '8px', flexWrap: 'wrap' }}>
                  <select
                    value={selectedProfileId}
                    onChange={(e) => setSelectedProfileId(e.target.value)}
                    className="alert-input"
                    style={{ maxWidth: '280px' }}
                  >
                    <option value="">Select Profile to Start</option>
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name || p.profileName} ({p.eventType || p.scenarioType})
                      </option>
                    ))}
                  </select>
                  <button type="submit" className="admin-btn-primary">Start Run</button>
                </div>
              </form>

              {runs.length > 0 && (
                <div style={{ display: 'grid', gap: '8px' }}>
                  {runs.map((run) => (
                    <div
                      key={run.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 12px',
                        border: '1px solid #e5e7eb',
                        borderRadius: '8px',
                      }}
                    >
                      <div>
                        <strong>Run #{run.id}</strong> — Status: <span>{run.status}</span>
                      </div>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        {run.status === 'RUNNING' && (
                          <button type="button" onClick={() => handleRunAction(run.id, 'pause')} className="admin-btn-secondary">
                            Pause
                          </button>
                        )}
                        {run.status === 'PAUSED' && (
                          <button type="button" onClick={() => handleRunAction(run.id, 'resume')} className="admin-btn-primary">
                            Resume
                          </button>
                        )}
                        {(run.status === 'RUNNING' || run.status === 'PAUSED') && (
                          <button type="button" onClick={() => handleRunAction(run.id, 'stop')} className="admin-btn-secondary">
                            Stop
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Create Admin (SUPER_ADMIN only) */}
          {activeTab === 'users' && (
            <>
              {userRole === 'SUPER_ADMIN' && (
                <form onSubmit={handleCreateAdmin} className="admin-card">
                  <h3>Create New Admin (Super Admin Only)</h3>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginTop: '12px' }}>
                    <div>
                      <label className="alert-field-label" htmlFor="admin-new-username">Username</label>
                      <input
                        id="admin-new-username"
                        type="text"
                        required
                        placeholder="Username"
                        value={newAdmin.username}
                        onChange={(e) => setNewAdmin({ ...newAdmin, username: e.target.value })}
                        className="alert-input"
                      />
                    </div>
                    <div>
                      <label className="alert-field-label" htmlFor="admin-new-email">Email</label>
                      <input
                        id="admin-new-email"
                        type="email"
                        required
                        placeholder="Email"
                        value={newAdmin.email}
                        onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })}
                        className="alert-input"
                      />
                    </div>
                    <div>
                      <label className="alert-field-label" htmlFor="admin-new-password">Password</label>
                      <input
                        id="admin-new-password"
                        type="password"
                        required
                        placeholder="Password"
                        value={newAdmin.password}
                        onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })}
                        className="alert-input"
                      />
                    </div>
                    <div>
                      <label className="alert-field-label" htmlFor="admin-new-role">Role</label>
                      <select
                        id="admin-new-role"
                        value={newAdmin.role}
                        onChange={(e) => setNewAdmin({ ...newAdmin, role: e.target.value })}
                        className="alert-input"
                      >
                        <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                      <button type="submit" className="admin-btn-primary">
                        Create {newAdmin.role === 'SUPER_ADMIN' ? 'Super Admin' : 'Admin'}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {userRole === 'SUPER_ADMIN' && (
                <div className="admin-card" style={{ marginTop: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
                    <h3 className="admin-card-title" style={{ margin: 0 }}>Registered Users ({users.length})</h3>
                    <input
                      type="text"
                      placeholder="Search by name or email..."
                      value={userSearch}
                      onChange={(e) => { setUserSearch(e.target.value); setUserPage(1); }}
                      style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid #cbd5e1', minWidth: 220 }}
                    />
                  </div>
                  <div style={{ overflowX: 'auto' }}>
                    <table className="dash-table">
                      <thead>
                        <tr>
                          <th>NAME</th>
                          <th>EMAIL</th>
                          <th>ROLE</th>
                          <th>ACTION</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(() => {
                          const q = userSearch.trim().toLowerCase();
                          const filteredUsers = users.filter((u) => {
                            if (!q) return true;
                            return (u.name || u.username || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q);
                          });
                          const startIdx = (userPage - 1) * ITEMS_PER_PAGE;
                          return filteredUsers.slice(startIdx, startIdx + ITEMS_PER_PAGE);
                        })().map((u) => {
                          const role = normalizeRole(u.role);
                          const isEditing = editingUser && editingUser.id === u.id;
                          return (
                            <tr key={u.id}>
                              <td>
                                {isEditing ? (
                                  <input
                                    type="text"
                                    className="admin-input"
                                    value={editingUser.name}
                                    onChange={(e) => setEditingUser({ ...editingUser, name: e.target.value })}
                                    style={{ minWidth: '120px' }}
                                  />
                                ) : (
                                  u.name || u.username || (u.email ? u.email.split('@')[0] : '-')
                                )}
                              </td>
                              <td>
                                {isEditing ? (
                                  <input
                                    type="email"
                                    className="admin-input"
                                    value={editingUser.email}
                                    onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })}
                                    style={{ minWidth: '160px' }}
                                  />
                                ) : (
                                  u.email
                                )}
                              </td>
                              <td>
                                {isEditing ? (
                                  <select
                                    className="admin-input"
                                    value={editingUser.role}
                                    onChange={(e) => setEditingUser({ ...editingUser, role: e.target.value })}
                                  >
                                    <option value="USER">USER</option>
                                    <option value="ADMIN">ADMIN</option>
                                    <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                                  </select>
                                ) : (
                                  role
                                )}
                              </td>
                              <td>
                                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                  {isEditing ? (
                                    <>
                                      <button
                                        type="button"
                                        className="admin-btn-primary"
                                        onClick={handleEditUserSave}
                                      >
                                        Save
                                      </button>
                                      <button
                                        type="button"
                                        className="admin-btn-secondary"
                                        onClick={() => setEditingUser(null)}
                                      >
                                        Cancel
                                      </button>
                                    </>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        className="admin-btn-secondary"
                                        onClick={() => setEditingUser({ id: u.id, name: u.name || '', email: u.email || '', role })}
                                      >
                                        Edit
                                      </button>
                                      <button
                                        type="button"
                                        className="admin-btn-primary"
                                        onClick={() => handleToggleUserRole(u)}
                                      >
                                        {role === 'SUPER_ADMIN' ? 'Demote to USER' : 'Make SUPER_ADMIN'}
                                      </button>
                                      <button
                                        type="button"
                                        className="admin-btn-secondary"
                                        style={{ color: '#ef4444', borderColor: '#ef4444' }}
                                        onClick={() => handleSoftDeleteUser(u)}
                                      >
                                        Delete
                                      </button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {(() => {
                    const q = userSearch.trim().toLowerCase();
                    const totalUsers = users.filter((u) => {
                      if (!q) return true;
                      return (u.name || u.username || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q);
                    }).length;
                    const totalPages = Math.max(1, Math.ceil(totalUsers / ITEMS_PER_PAGE));
                    if (totalPages <= 1) return null;
                    return (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px', fontSize: '13px', color: '#64748b' }}>
                        <span>Showing {Math.min((userPage - 1) * ITEMS_PER_PAGE + 1, totalUsers)}–{Math.min(userPage * ITEMS_PER_PAGE, totalUsers)} of {totalUsers}</span>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <button
                            type="button"
                            className="admin-btn-secondary"
                            disabled={userPage <= 1}
                            onClick={() => setUserPage((p) => Math.max(1, p - 1))}
                          >
                            Previous
                          </button>
                          <span>Page {userPage} of {totalPages}</span>
                          <button
                            type="button"
                            className="admin-btn-secondary"
                            disabled={userPage >= totalPages}
                            onClick={() => setUserPage((p) => Math.min(totalPages, p + 1))}
                          >
                            Next
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}