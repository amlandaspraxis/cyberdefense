import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { 
  ShieldAlert, 
  Activity, 
  Terminal, 
  Bot, 
  Layers, 
  FolderLock, 
  Cpu, 
  LogOut, 
  User as UserIcon,
  Search,
  Settings,
  Sun,
  Moon
} from 'lucide-react';

const Layout = ({ children }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [gmtTime, setGmtTime] = useState('');
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const localTimeStr = now.toLocaleTimeString('en-US', { hour12: false });
      const offsetMin = -now.getTimezoneOffset();
      const offsetSign = offsetMin >= 0 ? '+' : '-';
      const offsetHours = Math.floor(Math.abs(offsetMin) / 60);
      const offsetMins = Math.abs(offsetMin) % 60;
      const timezoneStr = `GMT${offsetSign}${String(offsetHours).padStart(2, '0')}:${String(offsetMins).padStart(2, '0')}`;
      setGmtTime(`${localTimeStr} (${timezoneStr})`);
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (theme === 'light') {
      document.documentElement.classList.add('light');
    } else {
      document.documentElement.classList.remove('light');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { name: 'Dashboard', path: '/', icon: Activity, roles: ['admin', 'analyst', 'viewer'] },
    { name: 'Threat Intelligence', path: '/threats', icon: ShieldAlert, roles: ['admin', 'analyst', 'viewer'] },
    { name: 'Detection Engine', path: '/detection', icon: Terminal, roles: ['admin', 'analyst'] },
    { name: 'Incident Response', path: '/incidents', icon: Layers, roles: ['admin', 'analyst', 'viewer'] },
    { name: 'Security Logs (SIEM)', path: '/logs', icon: FolderLock, roles: ['admin', 'analyst'] },
    { name: 'AI Security Copilot', path: '/copilot', icon: Bot, roles: ['admin', 'analyst', 'viewer'] },
    { name: 'DevSecOps Scanner', path: '/devsecops', icon: Cpu, roles: ['admin', 'analyst'] },
  ];

  return (
    <div className="flex min-h-screen bg-[#0b0f19] text-[#f3f4f6]">
      {/* Sidebar */}
      <aside className="w-68 border-r border-[#1e293b] bg-[#0c1222] p-4 flex flex-col justify-between hidden md:flex">
        <div>
          {/* Logo */}
          <div className="flex items-center gap-2 px-2 py-4 mb-6">
            <div className="h-8 w-8 rounded-lg bg-cyan-500 flex items-center justify-center pulse-critical">
              <ShieldAlert className="h-5 w-5 text-[#0b0f19]" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-wider text-cyan-400">ICD</span>
              <span className="text-xs block text-slate-400 font-mono">Cyber Defense</span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1.5">
            {navItems.map((item) => {
              if (item.roles && !item.roles.includes(user?.role)) return null;
              
              const isActive = location.pathname === item.path;
              const Icon = item.icon;
              
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-cyan-500/10 text-cyan-400 border-l-2 border-cyan-400'
                      : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                  }`}
                >
                  <Icon className="h-4.5 w-4.5" />
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User Card & Logout */}
        <div className="border-t border-[#1e293b] pt-4 mt-4">
          <div className="flex items-center gap-3 px-2 py-3 mb-2">
            <div className="h-9 w-9 rounded-full bg-slate-800 flex items-center justify-center text-cyan-400 border border-slate-700">
              <UserIcon className="h-4 w-4" />
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-semibold truncate text-slate-200">{user?.name}</p>
              <div className="flex items-center gap-1.5">
                <span className={`inline-block h-1.5 w-1.5 rounded-full ${
                  user?.role === 'admin' ? 'bg-rose-500' : user?.role === 'analyst' ? 'bg-amber-500' : 'bg-emerald-500'
                }`}></span>
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">{user?.role}</span>
              </div>
            </div>
          </div>
          
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-rose-400 hover:bg-rose-950/20 transition-all cursor-pointer"
          >
            <LogOut className="h-4.5 w-4.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header Bar */}
        <header className="h-16 border-b border-[#1e293b] bg-[#0c1222]/80 backdrop-blur-md px-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-lg font-bold tracking-tight text-slate-200">
              {navItems.find(item => item.path === location.pathname)?.name || 'ICD Platform'}
            </h1>
          </div>
          
          {/* Header Widgets */}
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[#1e293b] text-slate-300 border border-slate-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              SOC Live
            </span>
            <span className="text-xs font-mono text-slate-400 bg-[#0f172a] px-3 py-1 rounded-md border border-[#1e293b]">
              GMT: {gmtTime}
            </span>
            <button
              onClick={toggleTheme}
              className="p-1.5 rounded-md border border-slate-700 bg-[#0f172a] text-slate-400 hover:text-slate-200 transition-all cursor-pointer flex items-center justify-center"
              title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Content Body */}
        <main className="flex-1 p-6 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
};

export default Layout;
