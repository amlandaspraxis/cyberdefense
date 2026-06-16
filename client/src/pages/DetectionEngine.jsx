import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { Terminal, Shield, Play, Plus, X, Trash2, Check, AlertCircle } from 'lucide-react';

const DetectionEngine = () => {
  const { token, user } = useAuth();
  
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Rule Creation Form
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newRule, setNewRule] = useState({
    name: '',
    description: '',
    severity: 'medium',
    mitreTactic: 'Execution',
    mitreTechnique: 'Command and Scripting Interpreter (T1059)',
    sigmaYaml: `title: Suspicious Process Creation
status: experimental
description: Detects powershell or CMD executing anomalous command strings.
logsource:
    service: endpoint-protection
detection:
    selection:
        source: endpoint-protection
        level: warning
    condition: selection
falsepositives:
    - Administrative maintenance script
level: medium`
  });
  
  const [formError, setFormError] = useState('');
  const [runResult, setRunResult] = useState('');
  const [runningEngine, setRunningEngine] = useState(false);

  const fetchRules = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/detection/rules', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setRules(data.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRules();
  }, [token]);

  const handleToggle = async (ruleId) => {
    try {
      const res = await fetch(`/api/detection/rules/${ruleId}/toggle`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        fetchRules();
      }
    } catch (err) {
      console.error('Failed to toggle rule state', err);
    }
  };

  const handleDelete = async (ruleId) => {
    if (!window.confirm('Are you sure you want to delete this detection rule?')) return;
    
    try {
      const res = await fetch(`/api/detection/rules/${ruleId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        fetchRules();
      }
    } catch (err) {
      console.error('Failed to delete rule', err);
    }
  };

  const handleCreateRule = async (e) => {
    e.preventDefault();
    setFormError('');

    try {
      const res = await fetch('/api/detection/rules', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(newRule)
      });
      const data = await res.json();

      if (data.success) {
        setShowCreateModal(false);
        setNewRule({
          name: '',
          description: '',
          severity: 'medium',
          mitreTactic: 'Execution',
          mitreTechnique: 'Command and Scripting Interpreter (T1059)',
          sigmaYaml: ''
        });
        fetchRules();
      } else {
        setFormError(data.error || 'Failed to create detection rule.');
      }
    } catch (err) {
      setFormError('Network connection failed.');
    }
  };

  const handleRunEngine = async () => {
    setRunResult('');
    setRunningEngine(true);
    try {
      const res = await fetch('/api/detection/run', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setRunResult(data.message);
        fetchRules(); // reload rules to update trigger counts
      } else {
        setRunResult(`Error: ${data.error}`);
      }
    } catch (err) {
      setRunResult('Failed to contact detection service.');
    } finally {
      setRunningEngine(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Controls & Run Panel */}
      <div className="flex justify-between items-center">
        <div>
          <p className="text-slate-400 text-sm">Compile and manage Sigma detection rules mapped to the MITRE ATT&CK matrix framework.</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={handleRunEngine}
            disabled={runningEngine}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-700 text-[#0b0f19] font-bold text-xs rounded-lg transition cursor-pointer shadow-lg shadow-emerald-500/10"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            {runningEngine ? 'Analyzing Log Pipeline...' : 'Run Detection Pass'}
          </button>
          
          {user?.role !== 'viewer' && (
            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-cyan-500 hover:bg-cyan-600 text-[#0b0f19] font-bold text-xs rounded-lg transition cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Rule (Sigma)
            </button>
          )}
        </div>
      </div>

      {/* Execution Results Alert */}
      {runResult && (
        <div className={`p-4 rounded-xl border flex items-center gap-3 text-sm font-mono ${
          runResult.includes('Generated 0') 
            ? 'bg-slate-900/50 border-slate-800 text-slate-300' 
            : 'bg-emerald-950/20 border-emerald-500/30 text-emerald-300'
        }`}>
          <Check className="h-5 w-5 flex-shrink-0" />
          <span>{runResult}</span>
        </div>
      )}

      {/* Rules Table */}
      <div className="glass-panel rounded-xl border border-slate-800 overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-800 bg-[#0f172a]/45 text-slate-400 font-semibold uppercase tracking-wider">
              <th className="p-4">Rule Name</th>
              <th className="p-4">Mitre Tactic / Technique</th>
              <th className="p-4">Severity</th>
              <th className="p-4">Alerts Triggered</th>
              <th className="p-4">Status</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-850">
            {rules.map((rule) => (
              <tr key={rule._id} className="hover:bg-slate-800/15 transition text-slate-300">
                <td className="p-4">
                  <div className="space-y-0.5">
                    <span className="font-semibold block text-slate-200">{rule.name}</span>
                    <span className="text-slate-400 block max-w-sm truncate">{rule.description}</span>
                  </div>
                </td>
                <td className="p-4">
                  <div className="space-y-1">
                    <span className="px-2 py-0.5 bg-slate-800/60 border border-slate-700/60 rounded text-[9px] font-mono text-slate-400 uppercase">
                      {rule.mitreTactic}
                    </span>
                    <span className="text-[10px] block text-slate-400 truncate max-w-44">{rule.mitreTechnique}</span>
                  </div>
                </td>
                <td className="p-4">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                    rule.severity === 'critical' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                    rule.severity === 'high' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                    'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20'
                  }`}>
                    {rule.severity}
                  </span>
                </td>
                <td className="p-4 font-mono font-bold text-slate-200">
                  {rule.alertCount || 0} event(s)
                </td>
                <td className="p-4">
                  <button
                    onClick={() => handleToggle(rule._id)}
                    disabled={user?.role === 'viewer'}
                    className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase transition border cursor-pointer ${
                      rule.enabled
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-950/20'
                        : 'bg-slate-800 text-slate-400 border-slate-750 hover:bg-slate-700'
                    }`}
                  >
                    {rule.enabled ? 'Enabled' : 'Disabled'}
                  </button>
                </td>
                <td className="p-4 text-right">
                  {user?.role === 'admin' && (
                    <button
                      onClick={() => handleDelete(rule._id)}
                      className="p-1.5 bg-slate-800 hover:bg-rose-950/20 text-slate-400 hover:text-rose-400 rounded border border-slate-700 hover:border-rose-900/30 transition cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {rules.length === 0 && !loading && (
              <tr>
                <td colSpan="6" className="p-8 text-center text-slate-500 italic">
                  No detection rules configured. Add a custom Sigma rule above to initiate testing.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* CREATE MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="glass-panel w-full max-w-lg rounded-2xl border border-slate-800 p-6 flex flex-col space-y-4 shadow-2xl">
            
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Terminal className="h-5 w-5 text-cyan-400" />
                <h3 className="text-sm font-bold tracking-wider uppercase text-slate-200">Compile Custom Sigma Rule</h3>
              </div>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <p className="p-2 bg-rose-950/20 border border-rose-500/20 text-rose-300 text-xs font-mono rounded text-center">
                ⚠️ {formError}
              </p>
            )}

            <form onSubmit={handleCreateRule} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Rule Identifier</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Brute Force Attempt"
                    value={newRule.name}
                    onChange={(e) => setNewRule({ ...newRule, name: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0f172a]/60 border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Severity</label>
                  <select
                    value={newRule.severity}
                    onChange={(e) => setNewRule({ ...newRule, severity: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0f172a]/60 border border-slate-700 rounded-lg text-slate-200 focus:outline-none"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">Description Summary</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Identifies unauthorized administrative authentication actions."
                  value={newRule.description}
                  onChange={(e) => setNewRule({ ...newRule, description: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0f172a]/60 border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Mitre Tactic</label>
                  <input
                    type="text"
                    required
                    value={newRule.mitreTactic}
                    onChange={(e) => setNewRule({ ...newRule, mitreTactic: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0f172a]/60 border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Mitre Technique Mapping</label>
                  <input
                    type="text"
                    required
                    value={newRule.mitreTechnique}
                    onChange={(e) => setNewRule({ ...newRule, mitreTechnique: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0f172a]/60 border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">Sigma Definition (YAML)</label>
                <textarea
                  rows="6"
                  required
                  value={newRule.sigmaYaml}
                  onChange={(e) => setNewRule({ ...newRule, sigmaYaml: e.target.value })}
                  className="w-full p-2.5 bg-[#0f172a] border border-slate-700 rounded-lg text-slate-200 font-mono text-[11px] focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-cyan-500 hover:bg-cyan-600 text-[#0b0f19] font-bold rounded-lg cursor-pointer"
                >
                  Compile & Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      
    </div>
  );
};

export default DetectionEngine;
