import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { Cpu, Check, AlertTriangle, AlertCircle, RefreshCw, FolderSearch } from 'lucide-react';

const DevSecOps = () => {
  const { token } = useAuth();
  
  const [scanResult, setScanResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRunScan = async () => {
    setLoading(true);
    setError('');
    setScanResult(null);

    try {
      const res = await fetch('/api/devsecops/scan', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setScanResult(data);
      } else {
        setError(data.error || 'Security scan failed.');
      }
    } catch (err) {
      setError('Connection failed. Server might be offline.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Run Scan Banner */}
      <div className="glass-panel p-6 rounded-xl border border-slate-800 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="space-y-1 text-center md:text-left">
          <h2 className="text-sm font-semibold tracking-wider uppercase text-slate-200">DevSecOps Code Integrity Scanner</h2>
          <p className="text-slate-400 text-xs">Analyze local files for hardcoded secrets, database credentials, and vulnerable node package dependencies in project lockfiles.</p>
        </div>
        <button
          onClick={handleRunScan}
          disabled={loading}
          className="flex items-center gap-2 px-6 py-2.5 bg-cyan-500 hover:bg-cyan-600 disabled:bg-slate-750 text-[#0b0f19] font-bold rounded-lg transition-all cursor-pointer shadow-lg shadow-cyan-500/10"
        >
          <Cpu className="h-4.5 w-4.5" />
          {loading ? 'Scanning files...' : 'Execute Security Scan'}
        </button>
      </div>

      {error && (
        <div className="p-4 bg-rose-950/20 border border-rose-500/20 text-rose-300 text-xs font-mono rounded-xl text-center">
          ⚠️ {error}
        </div>
      )}

      {scanResult ? (
        <div className="space-y-6">
          
          {/* Summary stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-4 bg-slate-900/60 border border-slate-800 rounded-xl text-center text-xs">
              <span className="text-slate-400 block mb-1">Files Inspected</span>
              <span className="text-2xl font-bold text-slate-100">{scanResult.summary.totalFilesScanned}</span>
            </div>
            
            <div className="p-4 bg-rose-950/15 border border-rose-500/20 rounded-xl text-center text-xs">
              <span className="text-rose-300 block mb-1">Hardcoded Credentials Detected</span>
              <span className="text-2xl font-bold text-rose-400 glow-rose">{scanResult.summary.secretsFound}</span>
            </div>

            <div className="p-4 bg-amber-950/15 border border-amber-500/20 rounded-xl text-center text-xs">
              <span className="text-amber-300 block mb-1">Outdated Dependencies (CVEs)</span>
              <span className="text-2xl font-bold text-amber-400 glow-amber">{scanResult.summary.vulnerabilitiesFound}</span>
            </div>
          </div>

          {/* Secret Findings */}
          <div className="glass-panel p-5 rounded-xl border border-slate-800 space-y-4">
            <h2 className="text-sm font-semibold tracking-wider uppercase text-rose-400 flex items-center gap-2">
              <AlertCircle className="h-4.5 w-4.5" />
              Credentials Findings Report ({scanResult.secrets.length})
            </h2>

            <div className="space-y-3">
              {scanResult.secrets.map((s, idx) => (
                <div key={idx} className="p-4 bg-rose-950/10 border border-rose-500/15 rounded-xl space-y-2 text-xs">
                  <div className="flex justify-between text-slate-400">
                    <span className="font-bold text-rose-300">{s.ruleName}</span>
                    <span className="font-mono text-[10px]">{s.file} : line {s.line}</span>
                  </div>
                  <div className="bg-black/40 p-2.5 rounded font-mono text-[11px] text-slate-300 break-all border border-slate-850">
                    {s.snippet}
                  </div>
                  <p className="text-[10px] text-rose-200">
                    <span className="font-bold uppercase">Remediation:</span> {s.remediation}
                  </p>
                </div>
              ))}
              {scanResult.secrets.length === 0 && (
                <div className="flex items-center gap-2 text-emerald-400 text-xs py-4 justify-center bg-emerald-950/10 border border-emerald-500/20 rounded-xl">
                  <Check className="h-4 w-4" />
                  <span>No hardcoded secrets detected in active files.</span>
                </div>
              )}
            </div>
          </div>

          {/* Dependency Findings */}
          <div className="glass-panel p-5 rounded-xl border border-slate-800 space-y-4">
            <h2 className="text-sm font-semibold tracking-wider uppercase text-amber-400 flex items-center gap-2">
              <AlertTriangle className="h-4.5 w-4.5" />
              Vulnerable Library Packages ({scanResult.dependencies.length})
            </h2>

            <div className="space-y-3">
              {scanResult.dependencies.map((d, idx) => (
                <div key={idx} className="p-4 bg-amber-950/10 border border-amber-500/15 rounded-xl space-y-2 text-xs">
                  <div className="flex justify-between items-center text-slate-400">
                    <span className="font-bold text-amber-300">{d.package} ({d.currentVersion})</span>
                    <span className="font-mono text-[10px] bg-amber-500/10 text-amber-400 px-1.5 py-0.5 rounded border border-amber-500/20 font-bold uppercase">{d.id}</span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Path: <span className="font-mono text-slate-300">{d.file}</span></span>
                    <span className="text-amber-400 font-bold uppercase">{d.severity} priority</span>
                  </div>
                  <p className="text-[10px] text-amber-200 border-t border-amber-950/40 pt-2">
                    <span className="font-bold uppercase">Remediation:</span> {d.remediation}
                  </p>
                </div>
              ))}
              {scanResult.dependencies.length === 0 && (
                <div className="flex items-center gap-2 text-emerald-400 text-xs py-4 justify-center bg-emerald-950/10 border border-emerald-500/20 rounded-xl">
                  <Check className="h-4 w-4" />
                  <span>All third-party node packages are secure and fully patched.</span>
                </div>
              )}
            </div>
          </div>

        </div>
      ) : (
        <div className="glass-panel p-16 rounded-xl border border-slate-800 text-center text-slate-500">
          <Cpu className="h-12 w-12 text-slate-700 mx-auto mb-3 animate-pulse" />
          <p className="text-sm font-medium">No active security scan report.</p>
          <p className="text-xs text-slate-600 mt-1">Execute a scan pass to analyze current files and node packages against vulnerability catalogs.</p>
        </div>
      )}

    </div>
  );
};

export default DevSecOps;
