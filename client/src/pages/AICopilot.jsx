import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { Bot, User, Send, Sparkles, Shield, Download, FileText } from 'lucide-react';

const AICopilot = () => {
  const { token } = useAuth();
  
  const [messages, setMessages] = useState([
    { role: 'model', text: "Hello! I'm your AI Security Copilot. Ask me anything about threat actors, CVEs, or log analysis. You can also generate active investigation playbooks from the right-hand panel." }
  ]);
  const [inputText, setInputText] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  
  // Playbook states
  const [alertsList, setAlertsList] = useState([]);
  const [selectedAlertId, setSelectedAlertId] = useState('');
  const [playbookContent, setPlaybookContent] = useState('');
  const [playbookLoading, setPlaybookLoading] = useState(false);

  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, chatLoading]);

  const fetchAlerts = async () => {
    try {
      const res = await fetch('/api/incidents/alerts', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setAlertsList(data.data || []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchAlerts();
  }, [token]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const userMsg = inputText.trim();
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setInputText('');
    setChatLoading(true);

    try {
      const historyPayload = messages.map(m => ({
        role: m.role === 'user' ? 'user' : 'model',
        text: m.text
      }));

      const res = await fetch('/api/copilot/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          prompt: userMsg,
          history: historyPayload
        })
      });
      const data = await res.json();
      if (data.success) {
        setMessages(prev => [...prev, { role: 'model', text: data.data }]);
      } else {
        setMessages(prev => [...prev, { role: 'model', text: `Error: ${data.error}` }]);
      }
    } catch (err) {
      setMessages(prev => [...prev, { role: 'model', text: 'Connection failed. Check server state.' }]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleGeneratePlaybook = async () => {
    if (!selectedAlertId) return;

    setPlaybookLoading(true);
    setPlaybookContent('');
    try {
      const res = await fetch(`/api/copilot/playbook/${selectedAlertId}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setPlaybookContent(data.data);
      } else {
        setPlaybookContent(`Error: ${data.error}`);
      }
    } catch (err) {
      setPlaybookContent('Connection failed.');
    } finally {
      setPlaybookLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-10rem)]">
      
      {/* Chat Bot Area (takes 2 cols) */}
      <div className="lg:col-span-2 glass-panel rounded-xl border border-slate-800 flex flex-col overflow-hidden h-full">
        {/* Chat Header */}
        <div className="p-4 border-b border-slate-800 bg-[#0f172a]/30 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-cyan-500/15 text-cyan-400 flex items-center justify-center">
              <Bot className="h-4 w-4" />
            </div>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-200">Interactive Security Copilot</span>
              <span className="text-[9px] block text-slate-500 font-mono">Gemini 2.0 Flash Agent</span>
            </div>
          </div>
          <span className="text-[9px] px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 rounded-full font-mono uppercase">
            Active session
          </span>
        </div>

        {/* Chat Messages */}
        <div className="flex-1 p-4 overflow-y-auto space-y-4 text-xs">
          {messages.map((m, i) => (
            <div
              key={i}
              className={`flex gap-3 max-w-[85%] ${
                m.role === 'user' ? 'ml-auto flex-row-reverse' : 'mr-auto'
              }`}
            >
              <div className={`h-8 w-8 rounded-full flex items-center justify-center flex-shrink-0 border ${
                m.role === 'user'
                  ? 'bg-slate-800 text-cyan-400 border-slate-700'
                  : 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20'
              }`}>
                {m.role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
              </div>
              
              <div className={`p-3 rounded-xl leading-relaxed whitespace-pre-line ${
                m.role === 'user'
                  ? 'bg-cyan-500/10 text-slate-200 rounded-tr-none border border-cyan-500/20'
                  : 'bg-slate-900/60 text-slate-300 rounded-tl-none border border-slate-850'
              }`}>
                {m.text}
              </div>
            </div>
          ))}
          
          {chatLoading && (
            <div className="flex gap-3 mr-auto max-w-[85%]">
              <div className="h-8 w-8 rounded-full bg-cyan-500/10 text-cyan-400 flex items-center justify-center border border-cyan-500/20 animate-pulse">
                <Bot className="h-4 w-4" />
              </div>
              <div className="p-3 bg-slate-900/60 border border-slate-850 rounded-xl rounded-tl-none text-slate-500 italic">
                Copilot is correlating security events and drafting findings...
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Chat input */}
        <form onSubmit={handleSendMessage} className="p-4 border-t border-slate-800 bg-[#0f172a]/20 flex gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Ask Copilot for analysis guidance, command syntax, or threat descriptions..."
            className="flex-1 px-3.5 py-2.5 bg-[#0f172a]/75 border border-slate-750 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
          />
          <button
            type="submit"
            disabled={chatLoading}
            className="px-4 bg-cyan-500 hover:bg-cyan-600 disabled:bg-slate-700 text-[#0b0f19] rounded-lg flex items-center justify-center transition cursor-pointer"
          >
            <Send className="h-4.5 w-4.5" />
          </button>
        </form>
      </div>

      {/* Playbook Generator Area (takes 1 col) */}
      <div className="glass-panel p-5 rounded-xl border border-slate-800 flex flex-col h-full overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3 flex-shrink-0">
          <Sparkles className="h-4.5 w-4.5 text-cyan-400" />
          <h2 className="text-sm font-semibold tracking-wider uppercase text-slate-300">Playbook Engine</h2>
        </div>

        {/* Select Alert to generate */}
        <div className="py-4 space-y-3 flex-shrink-0 text-xs">
          <label className="block text-slate-400 font-semibold mb-1">Select Triggered Alert</label>
          <div className="flex gap-2">
            <select
              value={selectedAlertId}
              onChange={(e) => setSelectedAlertId(e.target.value)}
              className="flex-1 p-2 bg-[#0f172a]/60 border border-slate-750 rounded-lg text-slate-200"
            >
              <option value="">-- Choose Alert --</option>
              {alertsList.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.title} ({a.severity})
                </option>
              ))}
            </select>
            <button
              onClick={handleGeneratePlaybook}
              disabled={playbookLoading || !selectedAlertId}
              className="px-3 py-2 bg-cyan-500 hover:bg-cyan-600 disabled:bg-slate-750 text-[#0b0f19] font-bold rounded-lg transition text-xs cursor-pointer"
            >
              Generate
            </button>
          </div>
        </div>

        {/* Playbook Content Display */}
        <div className="flex-1 overflow-y-auto bg-[#0f172a]/45 border border-slate-850 rounded-lg p-3 text-xs leading-relaxed font-mono text-slate-300">
          {playbookLoading ? (
            <p className="text-slate-500 italic text-center py-10">Querying playbook guidelines from AI model...</p>
          ) : playbookContent ? (
            <div className="space-y-4">
              <div className="flex justify-between items-center border-b border-slate-800 pb-2 flex-shrink-0">
                <span className="text-[10px] text-cyan-400 font-semibold tracking-wider uppercase">Triage Playbook Document</span>
              </div>
              <div className="whitespace-pre-line leading-relaxed text-[11px] text-slate-300">
                {playbookContent}
              </div>
            </div>
          ) : (
            <p className="text-slate-500 italic text-center py-10">
              Choose an alert from the dropdown and click "Generate" to receive an interactive remediation playbook.
            </p>
          )}
        </div>
      </div>

    </div>
  );
};

export default AICopilot;
