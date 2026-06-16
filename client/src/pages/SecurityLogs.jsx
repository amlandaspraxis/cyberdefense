import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { Search, FolderLock, Plus, RefreshCw, Layers, Terminal } from 'lucide-react';

const SecurityLogs = () => {
  const { token } = useAuth();
  
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState('');
  const [level, setLevel] = useState('');
  const [source, setSource] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalLogs, setTotalLogs] = useState(0);
  
  const [loading, setLoading] = useState(true);
  
  // Log Correlation Data
  const [correlationData, setCorrelationData] = useState([]);
  
  // Ingest Form
  const [showIngestForm, setShowIngestForm] = useState(false);
  const [ingestLog, setIngestLog] = useState({
    source: 'firewall',
    level: 'warning',
    message: 'Outbound TCP port scan detected from workstation 192.168.1.200',
    ip: '192.168.1.200',
    user: 'sysadmin'
  });

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const queryParams = new URLSearchParams({
        page,
        limit: 15,
        search,
        level,
        source
      }).toString();

      const res = await fetch(`/api/logs?${queryParams}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      
      if (data.success) {
        setLogs(data.data || []);
        setTotalPages(data.pagination.pages || 1);
        setTotalLogs(data.pagination.total || 0);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCorrelations = async () => {
    try {
      const res = await fetch('/api/logs/correlation', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setCorrelationData(data.data || []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [token, page, level, source]);

  useEffect(() => {
    fetchCorrelations();
  }, [token]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchLogs();
  };

  const handleIngest = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/logs/ingest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(ingestLog)
      });
      const data = await res.json();
      if (data.success) {
        setShowIngestForm(false);
        setPage(1);
        fetchLogs();
        fetchCorrelations();
        setIngestLog({
          source: 'firewall',
          level: 'warning',
          message: '',
          ip: '',
          user: ''
        });
      }
    } catch (err) {
      console.error('Failed to ingest log', err);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Search and filter controls */}
      <div className="glass-panel p-5 rounded-xl border border-slate-800 flex flex-col md:flex-row gap-4 items-center justify-between text-xs">
        
        {/* Search */}
        <form onSubmit={handleSearchSubmit} className="flex gap-2 w-full md:w-auto flex-1">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search message payloads, IPs, or users..."
              className="w-full pl-9 pr-3 py-2 bg-[#0f172a]/60 border border-slate-750 rounded-lg text-slate-200 focus:outline-none focus:border-cyan-500"
            />
          </div>
          <button type="submit" className="px-4 py-2 bg-[#1e293b] hover:bg-slate-800 border border-slate-700 rounded-lg font-bold text-slate-300 transition cursor-pointer">
            Filter
          </button>
        </form>

        {/* Filters */}
        <div className="flex gap-3 w-full md:w-auto">
          <select
            value={level}
            onChange={(e) => { setLevel(e.target.value); setPage(1); }}
            className="px-3 py-2 bg-[#0f172a]/60 border border-slate-750 rounded-lg text-slate-300"
          >
            <option value="">All Severity Levels</option>
            <option value="info">INFO</option>
            <option value="warning">WARNING</option>
            <option value="error">ERROR</option>
            <option value="critical">CRITICAL</option>
          </select>

          <select
            value={source}
            onChange={(e) => { setSource(e.target.value); setPage(1); }}
            className="px-3 py-2 bg-[#0f172a]/60 border border-slate-750 rounded-lg text-slate-300"
          >
            <option value="">All Event Sources</option>
            <option value="firewall">Firewall</option>
            <option value="auth-service">Authentication Service</option>
            <option value="endpoint-protection">Endpoint protection</option>
            <option value="web-app">Web-application</option>
          </select>
          
          <button
            onClick={() => setShowIngestForm(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-cyan-500 hover:bg-cyan-600 text-[#0b0f19] font-bold rounded-lg transition cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Ingest Log
          </button>
        </div>

      </div>

      {/* Grid: Correlated Events and Ingested logs Table */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Logs Table (takes 2 cols) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="glass-panel rounded-xl border border-slate-800 overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0f172a]/45 text-slate-400 font-semibold uppercase tracking-wider">
                  <th className="p-4">Timestamp</th>
                  <th className="p-4">Source</th>
                  <th className="p-4">Severity</th>
                  <th className="p-4">Message Payload</th>
                  <th className="p-4">Target IP/User</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850">
                {logs.map((log) => (
                  <tr key={log._id} className="hover:bg-slate-800/15 transition text-slate-300">
                    <td className="p-4 font-mono text-[10px] text-slate-500 whitespace-nowrap">
                      {new Date(log.timestamp).toISOString().replace('T', ' ').substring(0, 19)}
                    </td>
                    <td className="p-4">
                      <span className="px-2 py-0.5 bg-slate-800 text-slate-300 rounded font-mono text-[10px]">
                        {log.source}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${
                        log.level === 'critical' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                        log.level === 'warning' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                        'bg-slate-800 text-slate-400 border-slate-750'
                      }`}>
                        {log.level}
                      </span>
                    </td>
                    <td className="p-4 font-mono text-slate-300 break-all leading-normal max-w-sm">
                      {log.message}
                    </td>
                    <td className="p-4 font-mono text-[10px] text-slate-400">
                      {log.ip || log.user ? `${log.ip || ''} ${log.user || ''}` : 'N/A'}
                    </td>
                  </tr>
                ))}
                {logs.length === 0 && !loading && (
                  <tr>
                    <td colSpan="5" className="p-8 text-center text-slate-500 italic">
                      No matching log events returned in the current window.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex justify-between items-center text-xs text-slate-400 px-2">
            <span>Showing {logs.length} of {totalLogs} events</span>
            <div className="flex gap-2">
              <button
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page === 1}
                className="px-3 py-1 bg-slate-900 border border-slate-800 hover:border-slate-700 disabled:opacity-50 text-slate-300 rounded cursor-pointer"
              >
                Previous
              </button>
              <span className="px-3 py-1 font-mono text-slate-200">Page {page} / {totalPages}</span>
              <button
                onClick={() => setPage(Math.min(totalPages, page + 1))}
                disabled={page === totalPages}
                className="px-3 py-1 bg-slate-900 border border-slate-800 hover:border-slate-700 disabled:opacity-50 text-slate-300 rounded cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </div>

        {/* Correlations List (takes 1 col) */}
        <div className="glass-panel p-5 rounded-xl border border-slate-800 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <Layers className="h-4.5 w-4.5 text-cyan-400" />
            <h2 className="text-sm font-semibold tracking-wider uppercase text-slate-300">Automated Correlations</h2>
          </div>
          
          <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
            {correlationData.map((c, i) => (
              <div key={i} className="p-4 bg-rose-950/10 border border-rose-500/20 rounded-xl space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-rose-300 font-mono text-[11px]">{c._id.ip}</span>
                  <span className="px-2 py-0.5 bg-rose-500/20 text-rose-400 border border-rose-500/35 rounded text-[9px] font-bold">
                    {c.count} Events Correlated
                  </span>
                </div>
                <p className="text-[10px] text-slate-400">Matched source: <span className="font-mono text-slate-300">{c._id.source}</span></p>
                <div className="space-y-1 mt-2 border-t border-rose-950/40 pt-2 text-[10px] text-slate-400 font-mono">
                  {c.messages.slice(0, 3).map((m, idx) => (
                    <div key={idx} className="truncate">
                      - {m}
                    </div>
                  ))}
                  {c.messages.length > 3 && <div className="text-slate-500 text-[9px]">+ {c.messages.length - 3} more logs</div>}
                </div>
              </div>
            ))}
            {correlationData.length === 0 && (
              <p className="text-xs text-slate-500 text-center py-10">No active network correlations detected.</p>
            )}
          </div>
        </div>

      </div>

      {/* INGEST MODAL */}
      {showIngestForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="glass-panel w-full max-w-md rounded-2xl border border-slate-800 p-6 flex flex-col space-y-4 shadow-2xl">
            
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Terminal className="h-5 w-5 text-cyan-400" />
                <h3 className="text-sm font-bold tracking-wider uppercase text-slate-200">Ingest Telemetry Log</h3>
              </div>
              <button onClick={() => setShowIngestForm(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleIngest} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Source Node</label>
                  <select
                    value={ingestLog.source}
                    onChange={(e) => setIngestLog({ ...ingestLog, source: e.target.value })}
                    className="w-full p-2 bg-[#0f172a]/60 border border-slate-700 rounded-lg text-slate-200 focus:outline-none"
                  >
                    <option value="firewall">Firewall</option>
                    <option value="auth-service">Authentication Service</option>
                    <option value="endpoint-protection">Endpoint protection</option>
                    <option value="web-app">Web-application</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Severity Level</label>
                  <select
                    value={ingestLog.level}
                    onChange={(e) => setIngestLog({ ...ingestLog, level: e.target.value })}
                    className="w-full p-2 bg-[#0f172a]/60 border border-slate-700 rounded-lg text-slate-200 focus:outline-none"
                  >
                    <option value="info">INFO</option>
                    <option value="warning">WARNING</option>
                    <option value="error">ERROR</option>
                    <option value="critical">CRITICAL</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">Log Message Payload</label>
                <textarea
                  rows="3"
                  required
                  value={ingestLog.message}
                  onChange={(e) => setIngestLog({ ...ingestLog, message: e.target.value })}
                  placeholder="e.g. Blocked outbound traffic: Connection payload matched known C2 signature to IP 185.23.44.11"
                  className="w-full p-2 bg-[#0f172a] border border-slate-750 rounded-lg text-slate-200 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Source/Target IP Address</label>
                  <input
                    type="text"
                    placeholder="e.g. 185.23.44.11"
                    value={ingestLog.ip}
                    onChange={(e) => setIngestLog({ ...ingestLog, ip: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0f172a]/60 border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Affected Username (User)</label>
                  <input
                    type="text"
                    placeholder="e.g. admin"
                    value={ingestLog.user}
                    onChange={(e) => setIngestLog({ ...ingestLog, user: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0f172a]/60 border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowIngestForm(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-cyan-500 hover:bg-cyan-600 text-[#0b0f19] font-bold rounded-lg cursor-pointer animate-pulse"
                >
                  Publish Log Event
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default SecurityLogs;
