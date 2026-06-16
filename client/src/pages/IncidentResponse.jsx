import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { 
  Layers, 
  ShieldAlert, 
  UserPlus, 
  CheckCircle2, 
  MessageSquare, 
  Sparkles, 
  ChevronRight, 
  AlertTriangle,
  History,
  TrendingUp
} from 'lucide-react';

const IncidentResponse = () => {
  const { token, user } = useAuth();
  
  const [incidents, setIncidents] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [selectedCase, setSelectedCase] = useState(null);
  
  const [activeTab, setActiveTab] = useState('cases'); // 'cases' or 'alerts'
  const [loading, setLoading] = useState(true);

  // Reassignment & Status states
  const [analystsList, setAnalystsList] = useState([]);
  const [newComment, setNewComment] = useState('');
  
  // AI Copilot state
  const [aiSummary, setAiSummary] = useState('');
  const [loadingAi, setLoadingAi] = useState(false);

  const fetchUsers = async () => {
    try {
      // Seed default accounts first to ensure we can list/reassign
      await fetch('/api/auth/seed');
      
      // Simple mock user list for reassignments (or dynamic check)
      setAnalystsList([
        { id: 'admin', name: 'Admin User', role: 'admin' },
        { id: 'analyst', name: 'SOC Analyst', role: 'analyst' },
        { id: 'viewer', name: 'Security Viewer', role: 'viewer' }
      ]);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      // Get incidents
      const incRes = await fetch('/api/incidents', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const incData = await incRes.json();
      if (incData.success) {
        setIncidents(incData.data || []);
      }

      // Get alerts
      const altRes = await fetch('/api/incidents/alerts', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const altData = await altRes.json();
      if (altData.success) {
        setAlerts(altData.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    fetchUsers();
  }, [token]);

  const loadCaseDetails = async (id) => {
    try {
      const res = await fetch(`/api/incidents/${id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setSelectedCase(data.data);
        setAiSummary(''); // Clear previous AI summary
      }
    } catch (err) {
      console.error('Failed to load incident detail', err);
    }
  };

  const handleEscalateAlert = async (alert) => {
    if (!window.confirm(`Escalate alert "${alert.title}" to a dedicated Security Case ticket?`)) return;

    try {
      const res = await fetch('/api/incidents', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          title: `Escalated Alert: ${alert.title}`,
          description: `Correlated alert escalated manually. Source: ${alert.source}. Matched indicator: ${alert.ioc || 'none'}.`,
          severity: alert.severity,
          alerts: [alert._id],
          mitreTactics: alert.mitreMapping?.tactic ? [alert.mitreMapping.tactic] : ['Execution'],
          mitreTechniques: alert.mitreMapping?.technique ? [alert.mitreMapping.technique] : ['T1059']
        })
      });
      const data = await res.json();
      if (data.success) {
        alert.status = 'triaged';
        fetchData();
        setActiveTab('cases');
        loadCaseDetails(data.data._id);
      }
    } catch (err) {
      console.error('Failed to escalate alert', err);
    }
  };

  const handleStatusChange = async (newStatus) => {
    if (!selectedCase) return;
    try {
      const res = await fetch(`/api/incidents/${selectedCase._id}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          status: newStatus,
          comment: `Manual status transition triggered via dashboard.`
        })
      });
      const data = await res.json();
      if (data.success) {
        loadCaseDetails(selectedCase._id);
        fetchData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim() || !selectedCase) return;

    try {
      const res = await fetch(`/api/incidents/${selectedCase._id}/timeline`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ comment: newComment })
      });
      const data = await res.json();
      if (data.success) {
        setNewComment('');
        loadCaseDetails(selectedCase._id);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAISummarize = async () => {
    if (!selectedCase) return;
    setLoadingAi(true);
    setAiSummary('');
    try {
      const res = await fetch(`/api/copilot/summarize/${selectedCase._id}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setAiSummary(data.data);
      }
    } catch (err) {
      setAiSummary('Error generating AI summary.');
    } finally {
      setLoadingAi(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Tab Selectors */}
      <div className="flex gap-4 border-b border-slate-800 pb-3">
        <button
          onClick={() => { setActiveTab('cases'); setSelectedCase(null); }}
          className={`flex items-center gap-2 pb-1.5 border-b-2 text-sm font-semibold tracking-wider uppercase transition cursor-pointer ${
            activeTab === 'cases' ? 'border-cyan-400 text-cyan-400' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Layers className="h-4.5 w-4.5" />
          Active Incidents ({incidents.length})
        </button>
        <button
          onClick={() => { setActiveTab('alerts'); setSelectedCase(null); }}
          className={`flex items-center gap-2 pb-1.5 border-b-2 text-sm font-semibold tracking-wider uppercase transition cursor-pointer ${
            activeTab === 'alerts' ? 'border-cyan-400 text-cyan-400' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <ShieldAlert className="h-4.5 w-4.5" />
          Ingested Alert Queue ({alerts.filter(a => a.status === 'unhandled').length})
        </button>
      </div>

      {/* Main Grid View */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* LEFT COLUMN: Incidents or Alerts lists */}
        <div className="lg:col-span-1 space-y-4">
          {activeTab === 'cases' ? (
            <div className="space-y-3">
              {incidents.map((c) => (
                <button
                  key={c._id}
                  onClick={() => loadCaseDetails(c._id)}
                  className={`w-full p-4 rounded-xl text-left border transition flex flex-col gap-3 cursor-pointer ${
                    selectedCase?._id === c._id
                      ? 'bg-cyan-500/10 border-cyan-400/50'
                      : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex justify-between items-start gap-2">
                    <span className="font-bold text-xs text-slate-200 block truncate max-w-44" title={c.title}>
                      {c.title}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase ${
                      c.severity === 'critical' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                      c.severity === 'high' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                      'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20'
                    }`}>
                      {c.severity}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-400 line-clamp-2">{c.description}</p>

                  <div className="flex items-center justify-between border-t border-slate-800/80 pt-2 text-[10px] text-slate-500">
                    <span className="font-mono uppercase text-slate-400 font-semibold">{c.status}</span>
                    <span>Assignee: {c.assigneeName}</span>
                  </div>
                </button>
              ))}
              {incidents.length === 0 && (
                <p className="text-xs text-slate-500 text-center py-10">No incident cases opened yet.</p>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {alerts.map((a) => (
                <div key={a._id} className="p-4 bg-slate-900/60 border border-slate-800 rounded-xl space-y-3 text-xs">
                  <div className="flex justify-between items-start gap-2">
                    <span className="font-semibold text-slate-200 block truncate max-w-44" title={a.title}>
                      {a.title}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase ${
                      a.severity === 'critical' ? 'bg-rose-500/10 text-rose-400' :
                      a.severity === 'high' ? 'bg-amber-500/10 text-amber-400' :
                      'bg-cyan-500/10 text-cyan-400'
                    }`}>
                      {a.severity}
                    </span>
                  </div>

                  <p className="text-slate-400 text-[11px]">{a.description}</p>

                  {a.ioc && (
                    <div className="font-mono text-[9px] bg-slate-800 p-1 rounded text-slate-300 break-all">
                      IOC: {a.ioc} ({a.iocType})
                    </div>
                  )}

                  <div className="flex items-center justify-between border-t border-slate-800/80 pt-2">
                    <span className="text-[10px] text-slate-500">Source: {a.source}</span>
                    {a.status === 'unhandled' && (
                      <button
                        onClick={() => handleEscalateAlert(a)}
                        className="px-2 py-0.5 bg-cyan-500 hover:bg-cyan-600 text-[#0b0f19] font-bold text-[9px] rounded cursor-pointer"
                      >
                        Escalate
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {alerts.length === 0 && (
                <p className="text-xs text-slate-500 text-center py-10">Unhandled alert queue is empty.</p>
              )}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Selected Incident Case detail and timeline */}
        <div className="lg:col-span-2">
          {selectedCase ? (
            <div className="glass-panel p-6 rounded-xl border border-slate-800 space-y-6">
              
              {/* Header Info */}
              <div className="flex flex-col sm:flex-row justify-between items-start gap-4 pb-4 border-b border-slate-800">
                <div className="space-y-1">
                  <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest block">Operational Ticket</span>
                  <h2 className="text-base font-bold text-slate-200">{selectedCase.title}</h2>
                  <div className="flex gap-2">
                    <span className="px-2 py-0.5 bg-slate-800 text-slate-400 rounded text-[9px] uppercase font-mono">{selectedCase.status}</span>
                    <span className="px-2 py-0.5 bg-slate-800 text-slate-400 rounded text-[9px] uppercase font-mono">{selectedCase.severity} severity</span>
                  </div>
                </div>
                
                {/* AI Review trigger */}
                <button
                  onClick={handleAISummarize}
                  disabled={loadingAi}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-cyan-500 hover:bg-cyan-600 text-[#0b0f19] font-bold text-xs rounded-lg transition cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {loadingAi ? 'AI Running Triage...' : 'AI Copilot Review'}
                </button>
              </div>

              {/* Description */}
              <div className="space-y-1.5 text-xs">
                <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider block">Case Description</span>
                <p className="p-3 bg-[#0f172a]/60 border border-slate-800 rounded-lg text-slate-300 leading-relaxed">
                  {selectedCase.description}
                </p>
              </div>

              {/* AI Copilot summary block */}
              {aiSummary && (
                <div className="p-4 bg-cyan-950/10 border border-cyan-500/20 rounded-xl space-y-2 text-xs">
                  <div className="flex items-center gap-2 border-b border-cyan-950 pb-1.5 text-cyan-400 font-bold">
                    <Sparkles className="h-4 w-4" />
                    <span>AI Security Summary Report</span>
                  </div>
                  <div className="text-slate-300 font-mono whitespace-pre-line leading-relaxed text-[11px]">
                    {aiSummary}
                  </div>
                </div>
              )}

              {/* Status workflow & Reassignment controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider text-[9px]">Case Phase Status</label>
                  <select
                    value={selectedCase.status}
                    onChange={(e) => handleStatusChange(e.target.value)}
                    className="w-full p-2 bg-[#0f172a]/60 border border-slate-750 rounded-lg text-slate-200"
                  >
                    <option value="new">New / Triaged</option>
                    <option value="investigating">Active Investigation</option>
                    <option value="contained">Host Contained</option>
                    <option value="resolved">Incident Resolved</option>
                    <option value="closed">Ticket Closed</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider text-[9px]">Case Lead Assignee</label>
                  <div className="p-2 bg-[#0f172a]/60 border border-slate-750 rounded-lg text-slate-300">
                    {selectedCase.assigneeName} ({selectedCase.assignee?.role || 'analyst'})
                  </div>
                </div>
              </div>

              {/* Linked Alerts */}
              <div className="space-y-2.5">
                <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider block">Linked Alerts Indicators ({selectedCase.alerts?.length || 0})</span>
                <div className="space-y-2">
                  {selectedCase.alerts?.map((a) => (
                    <div key={a._id} className="p-3 bg-[#0f172a]/45 border border-slate-850 rounded-lg flex items-center justify-between text-xs">
                      <div>
                        <span className="font-semibold block text-slate-200">{a.title}</span>
                        <span className="text-[10px] text-slate-500">Source: {a.source}</span>
                      </div>
                      {a.ioc && (
                        <span className="px-2 py-0.5 bg-slate-800 text-slate-300 rounded text-[9px] font-mono">
                          {a.ioc}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Timeline Events / Journal */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-850 pb-2">
                  <History className="h-4 w-4 text-cyan-400" />
                  <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Triage Journal Logs</span>
                </div>

                <div className="space-y-3">
                  {selectedCase.timeline?.map((t, i) => (
                    <div key={i} className="flex gap-3 text-xs leading-relaxed">
                      <div className="w-1.5 h-1.5 rounded-full bg-cyan-400 mt-1.5"></div>
                      <div className="space-y-0.5 flex-1 border-b border-slate-850/60 pb-2">
                        <div className="flex justify-between items-center text-[10px] text-slate-500">
                          <span className="font-bold text-slate-400">{t.action}</span>
                          <span>{new Date(t.timestamp).toLocaleTimeString()} ({t.performedBy})</span>
                        </div>
                        <p className="text-slate-300">{t.comment}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Journal add comment */}
                <form onSubmit={handleAddComment} className="flex gap-2">
                  <input
                    type="text"
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Add operational notes to chronological log..."
                    className="flex-1 px-3 py-2 bg-[#0f172a]/60 border border-slate-750 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 rounded-lg text-xs font-bold cursor-pointer"
                  >
                    Log comment
                  </button>
                </form>
              </div>

            </div>
          ) : (
            <div className="glass-panel p-16 rounded-xl border border-slate-800 text-center text-slate-500">
              <Layers className="h-12 w-12 text-slate-700 mx-auto mb-3" />
              <p className="text-sm font-medium">Select an Incident ticket from the left panel.</p>
              <p className="text-xs text-slate-600 mt-1">Review associated timeline logs and request AI-powered playbook assistance.</p>
            </div>
          )}
        </div>

      </div>

    </div>
  );
};

export default IncidentResponse;
