import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { Search, History, ShieldAlert, Globe, Server, CheckCircle2, AlertOctagon, Mail, ShieldCheck } from 'lucide-react';

const ThreatIntelligence = () => {
  const { token } = useAuth();
  
  const [activeTab, setActiveTab] = useState('ioc'); // 'ioc' or 'email'
  
  // IOC Search State
  const [iocInput, setIocInput] = useState('');
  const [searchResult, setSearchResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [iocLoading, setIocLoading] = useState(false);
  const [iocError, setIocError] = useState('');

  // Email Search State
  const [emailInput, setEmailInput] = useState('');
  const [emailResult, setEmailResult] = useState(null);
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailError, setEmailError] = useState('');

  const fetchHistory = async () => {
    try {
      const res = await fetch('/api/threats/history', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setHistory(data.data || []);
      }
    } catch (err) {
      console.error('Failed to load lookup history', err);
    }
  };

  useEffect(() => {
    if (token) {
      fetchHistory();
    }
  }, [token]);

  const handleLookup = async (e, directIoc = null) => {
    if (e) e.preventDefault();
    setIocError('');
    
    const queryIoc = directIoc || iocInput.trim();
    if (!queryIoc) return;

    setIocLoading(true);
    try {
      const res = await fetch('/api/threats/lookup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ ioc: queryIoc })
      });
      const data = await res.json();

      if (data.success) {
        setSearchResult(data.data);
        fetchHistory();
      } else {
        setIocError(data.error || 'Lookup failed.');
      }
    } catch (err) {
      setIocError('Connection failed. Verify server state.');
    } finally {
      setIocLoading(false);
    }
  };

  const handleEmailScan = async (e) => {
    e.preventDefault();
    setEmailError('');
    setEmailResult(null);

    const queryEmail = emailInput.trim();
    if (!queryEmail) return;

    setEmailLoading(true);
    try {
      const res = await fetch('/api/threats/email-lookup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ email: queryEmail })
      });
      const data = await res.json();

      if (data.success) {
        setEmailResult(data);
      } else {
        setEmailError(data.error || 'Breach scan failed.');
      }
    } catch (err) {
      setEmailError('Connection failed. Verify server state.');
    } finally {
      setEmailLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Tabs Selector */}
      <div className="flex border-b border-slate-800">
        <button
          onClick={() => setActiveTab('ioc')}
          className={`px-5 py-3 text-sm font-semibold tracking-wide border-b-2 transition-all cursor-pointer ${
            activeTab === 'ioc'
              ? 'border-cyan-500 text-cyan-400 bg-cyan-500/5'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4" />
            IOC Reputation Lookup
          </div>
        </button>
        <button
          onClick={() => setActiveTab('email')}
          className={`px-5 py-3 text-sm font-semibold tracking-wide border-b-2 transition-all cursor-pointer ${
            activeTab === 'email'
              ? 'border-cyan-500 text-cyan-400 bg-cyan-500/5'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4" />
            Email Breach Scanner
          </div>
        </button>
      </div>

      {/* IOC Lookup Tab */}
      {activeTab === 'ioc' && (
        <div className="space-y-6">
          {/* Search Console */}
          <div className="glass-panel p-6 rounded-xl border border-slate-800 space-y-4">
            <div>
              <h2 className="text-sm font-semibold tracking-wider uppercase text-slate-300">Reputation Search Console</h2>
              <p className="text-slate-400 text-xs mt-0.5">Lookup IP address, domain names, URLs, or file hashes (MD5/SHA256) to query global threat feeds.</p>
            </div>

            <form onSubmit={(e) => handleLookup(e)} className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-3 h-5 w-5 text-slate-500" />
                <input
                  type="text"
                  value={iocInput}
                  onChange={(e) => setIocInput(e.target.value)}
                  placeholder="e.g. 185.23.44.11, malicious-domain.com, a8c8e... (hash)"
                  className="w-full pl-10 pr-3 py-2.5 bg-[#0f172a]/60 border border-slate-700 rounded-lg text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                />
              </div>
              <button
                type="submit"
                disabled={iocLoading}
                className="px-6 py-2.5 bg-cyan-500 hover:bg-cyan-600 disabled:bg-slate-700 text-[#0b0f19] font-bold rounded-lg transition-all cursor-pointer"
              >
                {iocLoading ? 'Querying feeds...' : 'Enrich Indicator'}
              </button>
            </form>

            {iocError && (
              <p className="text-xs font-mono text-rose-400">⚠️ {iocError}</p>
            )}
          </div>

          {/* Grid: Search Result & Lookup History */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Results (takes 2 cols) */}
            <div className="lg:col-span-2 space-y-6">
              {searchResult ? (
                <div className="glass-panel p-6 rounded-xl border border-slate-800 space-y-6">
                  
                  {/* Score Header */}
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
                    <div>
                      <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest block">Indicator Target</span>
                      <span className="text-lg font-bold text-slate-200 font-mono">{searchResult.ioc}</span>
                      <div className="flex gap-2 mt-1">
                        <span className="px-2 py-0.5 bg-slate-800 text-slate-400 rounded text-[9px] font-mono uppercase">{searchResult.type}</span>
                        <span className={`px-2 py-0.5 rounded text-[9px] font-semibold uppercase ${
                          searchResult.severity === 'critical' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                          searchResult.severity === 'high' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                          'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        }`}>
                          {searchResult.severity} Threat
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <span className="text-[10px] font-mono text-slate-500 uppercase block">Malicious Confidence</span>
                        <span className={`text-2xl font-extrabold block ${
                          searchResult.reputationScore > 50 ? 'text-rose-400 glow-rose' : 'text-emerald-400 glow-emerald'
                        }`}>{searchResult.reputationScore}%</span>
                      </div>
                    </div>
                  </div>

                  {/* Vendor Reports */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    
                    {/* VirusTotal Details */}
                    {searchResult.vendorResults?.virusTotal && (
                      <div className="p-4 bg-[#0f172a]/55 border border-slate-800 rounded-lg space-y-3">
                        <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
                          <ShieldAlert className="h-4 w-4 text-cyan-400" />
                          <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">VirusTotal Intelligence</span>
                        </div>

                        <div className="space-y-2 text-xs">
                          {searchResult.vendorResults.virusTotal.attributes?.last_analysis_stats ? (
                            <>
                              <div className="flex justify-between">
                                <span className="text-slate-400">Malicious Detections:</span>
                                <span className="text-rose-400 font-bold">
                                  {searchResult.vendorResults.virusTotal.attributes.last_analysis_stats.malicious}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-400">Suspicious Signatures:</span>
                                <span className="text-amber-400 font-bold">
                                  {searchResult.vendorResults.virusTotal.attributes.last_analysis_stats.suspicious}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-400">Harmless/Clean:</span>
                                <span className="text-emerald-400 font-bold">
                                  {searchResult.vendorResults.virusTotal.attributes.last_analysis_stats.harmless}
                                </span>
                              </div>
                              {searchResult.vendorResults.virusTotal.attributes.reputation !== undefined && (
                                <div className="flex justify-between border-t border-slate-800/80 pt-1.5">
                                  <span className="text-slate-400">Net Reputation Score:</span>
                                  <span className={searchResult.vendorResults.virusTotal.attributes.reputation < 0 ? 'text-rose-400' : 'text-emerald-400'}>
                                    {searchResult.vendorResults.virusTotal.attributes.reputation}
                                  </span>
                                </div>
                              )}
                            </>
                          ) : (
                            <p className="text-slate-500 italic text-center py-4">No VirusTotal records matches.</p>
                          )}
                        </div>
                      </div>
                    )}

                    {/* AbuseIPDB Details */}
                    {searchResult.vendorResults?.abuseIPDB && (
                      <div className="p-4 bg-[#0f172a]/55 border border-slate-800 rounded-lg space-y-3">
                        <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
                          <Globe className="h-4 w-4 text-cyan-400" />
                          <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">AbuseIPDB IP telemetry</span>
                        </div>

                        <div className="space-y-2 text-xs">
                          <div className="flex justify-between">
                            <span className="text-slate-400">Country Origin:</span>
                            <span className="text-slate-200">
                              {searchResult.vendorResults.abuseIPDB.countryName} ({searchResult.vendorResults.abuseIPDB.countryCode})
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">ISP Provider:</span>
                            <span className="text-slate-200 truncate max-w-44" title={searchResult.vendorResults.abuseIPDB.isp}>
                              {searchResult.vendorResults.abuseIPDB.isp}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Domain Registrant:</span>
                            <span className="text-slate-200 font-mono">{searchResult.vendorResults.abuseIPDB.domain || 'none'}</span>
                          </div>
                          <div className="flex justify-between border-t border-slate-800/80 pt-1.5">
                            <span className="text-slate-400">Abuse Reports Count:</span>
                            <span className="text-rose-400 font-bold">{searchResult.vendorResults.abuseIPDB.totalReports}</span>
                          </div>
                        </div>
                      </div>
                    )}

                  </div>

                  {/* Threat Tags */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider block">Threat Category Tags</span>
                    <div className="flex flex-wrap gap-1.5">
                      {searchResult.tags.map((t, i) => (
                        <span key={i} className="px-2 py-0.5 bg-[#1e293b] text-slate-300 border border-slate-700 rounded text-xs">
                          {t}
                        </span>
                      ))}
                      {searchResult.tags.length === 0 && <span className="text-slate-500 text-xs italic">No tags associated.</span>}
                    </div>
                  </div>

                </div>
              ) : (
                <div className="glass-panel p-10 rounded-xl border border-slate-800 text-center text-slate-500">
                  <ShieldAlert className="h-10 w-10 text-slate-700 mx-auto mb-3" />
                  <p className="text-sm font-medium">No active search selected.</p>
                  <p className="text-xs text-slate-600 mt-1">Input an IP address or file hash above to review threat feeds.</p>
                </div>
              )}
            </div>

            {/* History (takes 1 col) */}
            <div className="glass-panel p-5 rounded-xl border border-slate-800 space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                <History className="h-4.5 w-4.5 text-cyan-400" />
                <h2 className="text-sm font-semibold tracking-wider uppercase text-slate-300">Operational Log</h2>
              </div>

              <div className="space-y-2.5 max-h-[400px] overflow-y-auto pr-1">
                {history.map((h) => (
                  <button
                    key={h._id}
                    onClick={() => handleLookup(null, h.ioc)}
                    className="w-full p-3 bg-[#0f172a]/55 border border-slate-800/70 hover:border-cyan-500/30 rounded-lg text-left transition flex justify-between items-center text-xs group cursor-pointer"
                  >
                    <div className="space-y-1 overflow-hidden pr-2">
                      <span className="font-mono block truncate text-slate-200 group-hover:text-cyan-400 transition">{h.ioc}</span>
                      <span className="text-[10px] text-slate-500 uppercase font-mono">{h.type}</span>
                    </div>
                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase ${
                      h.severity === 'critical' || h.severity === 'high' ? 'bg-rose-500/10 text-rose-400' : 'bg-slate-800 text-slate-400'
                    }`}>
                      {h.reputationScore}%
                    </span>
                  </button>
                ))}
                {history.length === 0 && (
                  <p className="text-xs text-slate-500 text-center py-6">No lookup history recorded.</p>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* Email Breach Scanner Tab */}
      {activeTab === 'email' && (
        <div className="space-y-6">
          {/* Search Console */}
          <div className="glass-panel p-6 rounded-xl border border-slate-800 space-y-4">
            <div>
              <h2 className="text-sm font-semibold tracking-wider uppercase text-slate-300">Email Breach Scanner</h2>
              <p className="text-slate-400 text-xs mt-0.5">Enter an email address to query global data leak repositories and check if credentials or personal info have been exposed.</p>
            </div>

            <form onSubmit={handleEmailScan} className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Mail className="absolute left-3 top-3 h-5 w-5 text-slate-500" />
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="e.g. employee@company.com"
                  className="w-full pl-10 pr-3 py-2.5 bg-[#0f172a]/60 border border-slate-700 rounded-lg text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={emailLoading}
                className="px-6 py-2.5 bg-cyan-500 hover:bg-cyan-600 disabled:bg-slate-700 text-[#0b0f19] font-bold rounded-lg transition-all cursor-pointer"
              >
                {emailLoading ? 'Scanning breaches...' : 'Scan Address'}
              </button>
            </form>

            {emailError && (
              <p className="text-xs font-mono text-rose-400">⚠️ {emailError}</p>
            )}
          </div>

          {/* Results display */}
          <div className="space-y-6">
            {emailResult ? (
              <div className="space-y-6">
                {/* Banner alert */}
                {emailResult.breached ? (
                  <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-xl flex items-start gap-3">
                    <AlertOctagon className="h-6 w-6 text-rose-400 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-bold text-sm text-rose-200">Exposures Detected!</h3>
                      <p className="text-xs text-rose-300/80 mt-1">This email address <strong>{emailResult.email}</strong> was found in <strong>{emailResult.breachesCount}</strong> public data breaches. Attackers might have access to passwords or sensitive metadata linked to this account.</p>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 rounded-xl flex items-start gap-3">
                    <ShieldCheck className="h-6 w-6 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-bold text-sm text-emerald-200">System Secure</h3>
                      <p className="text-xs text-emerald-300/80 mt-1">No known public data breaches detected for <strong>{emailResult.email}</strong>. This email address is clean and safe according to current threat database feeds.</p>
                    </div>
                  </div>
                )}

                {/* Breaches list */}
                {emailResult.breached && (
                  <div className="space-y-4">
                    <h3 className="text-sm font-semibold tracking-wider uppercase text-slate-300">Detailed Breach Inventory</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {emailResult.breaches.map((b, idx) => (
                        <div key={idx} className="glass-panel p-5 rounded-xl border border-slate-800 space-y-3 flex flex-col justify-between">
                          <div className="space-y-2">
                            <div className="flex justify-between items-start">
                              <div>
                                <h4 className="font-bold text-slate-200 text-sm">{b.name}</h4>
                                <span className="text-[10px] text-slate-500 block font-mono">{b.date}</span>
                              </div>
                              <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${
                                b.severity === 'critical' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                                b.severity === 'high' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                                'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              }`}>
                                {b.severity} severity
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 leading-relaxed">{b.description}</p>
                          </div>

                          <div className="space-y-1.5 pt-2 border-t border-slate-800/60">
                            <span className="text-[9px] font-mono text-slate-500 uppercase tracking-wider block">Compromised Data Classes:</span>
                            <div className="flex flex-wrap gap-1">
                              {b.compromisedData.map((d, i) => (
                                <span key={i} className="px-2 py-0.5 bg-slate-800 text-slate-300 text-[10px] rounded border border-slate-700">
                                  {d}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="glass-panel p-10 rounded-xl border border-slate-800 text-center text-slate-500">
                <Mail className="h-10 w-10 text-slate-700 mx-auto mb-3" />
                <p className="text-sm font-medium">No active scan performed.</p>
                <p className="text-xs text-slate-600 mt-1">Submit an email address above to begin a threat scan.</p>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
};

export default ThreatIntelligence;
