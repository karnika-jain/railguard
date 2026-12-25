import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Bot,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Cpu,
  FileSpreadsheet,
  Gauge,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  Pause,
  Play,
  Settings,
  ShieldAlert,
  TrainFront,
  User,
  Wrench,
  X,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { SeverityBadge, formatTimeAgo } from './StatusUI';

const NAV_GROUPS = [
  {
    label: 'Command & Telemetry',
    items: [
      { to: '/', label: 'Command Dashboard', icon: LayoutDashboard, end: true },
      { to: '/network', label: 'Network & Assets', icon: MapIcon },
      { to: '/sensors', label: 'Live Sensors', icon: Activity },
    ],
  },
  {
    label: 'Safety & Intelligence',
    items: [
      { to: '/health', label: 'Health Monitoring', icon: HeartPulse },
      { to: '/risk', label: 'Risk Assessment', icon: ShieldAlert },
      { to: '/ml-anomaly', label: 'ML Anomaly Engine', icon: Bot },
      { to: '/alerts', label: 'Alerts & Incidents', icon: AlertTriangle },
    ],
  },
  {
    label: 'Maintenance & Lab',
    items: [
      { to: '/predictive', label: 'Predictive Maint.', icon: Gauge },
      { to: '/maintenance', label: 'Maintenance Tasks', icon: Wrench },
      { to: '/simulation', label: 'Simulation Centre', icon: Cpu },
    ],
  },
  {
    label: 'Governance',
    items: [
      { to: '/reports', label: 'Reports & Audit', icon: FileSpreadsheet },
      { to: '/settings', label: 'System & Access', icon: Settings },
    ],
  },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [clock, setClock] = useState(new Date());
  const [simStatus, setSimStatus] = useState({ running: true, activeScenario: 'NORMAL', scenarioLabel: 'Normal Railway Operations' });
  const [mlOnline, setMlOnline] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const fetchShellStatus = async () => {
    try {
      const [simRes, mlRes, alertRes] = await Promise.all([
        api.get('/simulation/status'),
        api.get('/ml/status'),
        api.get('/alerts?status=ACTIVE'),
      ]);
      setSimStatus(simRes.data);
      setMlOnline(Boolean(mlRes.data?.health?.available));
      setAlerts(alertRes.data || []);
    } catch {
      // Keep previous shell indicators if transient poll fails
    }
  };

  useEffect(() => {
    fetchShellStatus();
    const poll = setInterval(fetchShellStatus, 4500);
    return () => clearInterval(poll);
  }, []);

  const toggleSimulation = async () => {
    try {
      const res = await api.post('/simulation/toggle', { running: !simStatus.running });
      setSimStatus((prev) => ({ ...prev, running: res.data.simulationRunning }));
    } catch {
      // Ignore if role is VIEWER
    }
  };

  const handleAck = async (id) => {
    try {
      await api.post(`/alerts/${id}/acknowledge`);
      fetchShellStatus();
    } catch {
      // Ignore
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1120] text-[#F8FAFC] flex">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 bg-[#111827] border-r border-slate-800/90 flex flex-col transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800/90">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-9 h-9 rounded-lg bg-[#38BDF8]/15 border border-[#38BDF8]/40 flex items-center justify-center shrink-0">
              <TrainFront className="w-5 h-5 text-[#38BDF8]" />
            </div>
            {!collapsed && (
              <div className="leading-tight">
                <div className="font-bold tracking-wide text-sm text-white">RAILGUARD 2.0</div>
                <div className="text-[10px] uppercase tracking-wider text-[#38BDF8]">Safety Command</div>
              </div>
            )}
          </div>
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden lg:flex p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              {!collapsed && (
                <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  {group.label}
                </div>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setMobileOpen(false)}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-2.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30'
                            : 'text-slate-300 hover:bg-slate-800/70 hover:text-white border border-transparent'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {!collapsed && (
          <div className="p-3 border-t border-slate-800/90 text-[11px] text-slate-400 bg-[#0D1322]">
            <div className="flex items-center justify-between">
              <span>Telemetry Mode</span>
              <span className="text-[#38BDF8] font-mono">SIMULATED</span>
            </div>
            <div className="text-[10px] text-slate-500 mt-1">
              Academic demonstration · No physical railway control
            </div>
          </div>
        )}
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Command Header */}
        <header className="h-16 bg-[#111827]/95 backdrop-blur border-b border-slate-800/90 px-4 lg:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-300 hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Live Simulation Indicator */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0F172A] border border-slate-700/70 text-xs">
              <span
                className={`w-2 h-2 rounded-full ${
                  simStatus.running ? 'bg-[#22C55E] live-dot' : 'bg-[#F59E0B]'
                }`}
              />
              <span className="font-medium text-slate-200 hidden sm:inline">
                Sim: {simStatus.running ? 'LIVE' : 'PAUSED'}
              </span>
              <span className="text-[11px] font-mono text-[#38BDF8] hidden md:inline">
                [{simStatus.activeScenario}]
              </span>
              {user?.role !== 'VIEWER' && (
                <button
                  onClick={toggleSimulation}
                  className="ml-1 p-1 rounded hover:bg-slate-800 text-slate-300 hover:text-white"
                  title={simStatus.running ? 'Pause Simulation' : 'Resume Simulation'}
                >
                  {simStatus.running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>

            {/* ML Status Pill */}
            <div
              className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border ${
                mlOnline
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-[#22C55E]'
                  : 'bg-amber-500/10 border-amber-500/30 text-[#F59E0B]'
              }`}
              title={mlOnline ? 'Python FastAPI Isolation Forest Online' : 'ML Service Offline — Rule-based engine active'}
            >
              <Bot className="w-3.5 h-3.5" />
              <span className="font-medium">{mlOnline ? 'ML Online' : 'ML Fallback'}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Real-time Clock */}
            <div className="hidden sm:flex flex-col items-end font-mono text-xs leading-tight text-slate-300 pr-2 border-r border-slate-800">
              <span className="text-[#F8FAFC] font-medium">{clock.toLocaleTimeString()}</span>
              <span className="text-[10px] text-slate-500">{clock.toISOString().slice(0, 10)} LOCAL</span>
            </div>

            {/* Notification Bell */}
            <div className="relative">
              <button
                onClick={() => {
                  setNotifOpen(!notifOpen);
                  setProfileOpen(false);
                }}
                className="relative p-2 rounded-lg bg-[#0F172A] border border-slate-700/70 text-slate-300 hover:text-white hover:border-slate-600"
              >
                <Bell className="w-4 h-4" />
                {alerts.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold flex items-center justify-center">
                    {alerts.length > 99 ? '99+' : alerts.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-[#111827] border border-slate-700 rounded-xl shadow-2xl z-50 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Active Safety Alerts ({alerts.length})
                    </span>
                    <button
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/alerts');
                      }}
                      className="text-xs text-[#38BDF8] hover:underline"
                    >
                      Open Console
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/70">
                    {alerts.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400">
                        No active unacknowledged alerts. Corridor nominal.
                      </div>
                    ) : (
                      alerts.slice(0, 6).map((a) => (
                        <div key={a.id} className="p-3 hover:bg-slate-800/40 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <SeverityBadge severity={a.severity} />
                            <span className="text-slate-500 font-mono">{formatTimeAgo(a.createdAt)}</span>
                          </div>
                          <div className="font-medium text-slate-100">{a.assetName}</div>
                          <div className="text-slate-400 line-clamp-2">{a.triggeringSensor}: {a.description}</div>
                          {user?.role !== 'VIEWER' && (
                            <button
                              onClick={() => handleAck(a.id)}
                              className="text-[#38BDF8] hover:underline text-[11px] font-medium"
                            >
                              Acknowledge
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Dropdown */}
            <div className="relative">
              <button
                onClick={() => {
                  setProfileOpen(!profileOpen);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#0F172A] border border-slate-700/70 hover:border-slate-600 text-xs"
              >
                <div className="w-6 h-6 rounded-full bg-[#38BDF8]/20 text-[#38BDF8] flex items-center justify-center">
                  <User className="w-3.5 h-3.5" />
                </div>
                <div className="hidden sm:block text-left leading-tight">
                  <div className="font-medium text-slate-100">{user?.fullName}</div>
                  <div className="text-[10px] text-[#38BDF8] font-mono">{user?.role}</div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-[#111827] border border-slate-700 rounded-xl shadow-2xl z-50 overflow-hidden p-1.5 text-xs">
                  <div className="px-3 py-2 border-b border-slate-800 mb-1">
                    <div className="font-semibold text-white">{user?.fullName}</div>
                    <div className="text-slate-400 truncate">{user?.email}</div>
                    <div className="text-[10px] text-[#38BDF8] font-mono mt-0.5">{user?.role} · {user?.department}</div>
                  </div>
                  <button
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/settings');
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
                  >
                    <Settings className="w-3.5 h-3.5" /> System & Preferences
                  </button>
                  <button
                    onClick={() => {
                      logout();
                      navigate('/login');
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-red-400 hover:bg-red-500/10"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 lg:p-6 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
