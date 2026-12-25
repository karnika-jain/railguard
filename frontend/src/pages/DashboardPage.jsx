import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Cpu,
  HeartPulse,
  Layers,
  RefreshCw,
  ShieldAlert,
  TrainFront,
  Wrench,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../api/client';
import NetworkMap from '../components/NetworkMap';
import { ErrorBanner, HealthBadge, LoadingState, RiskBadge, formatTimeAgo } from '../components/StatusUI';

export default function DashboardPage() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = async () => {
    try {
      const res = await api.get('/dashboard/summary');
      setData(res.data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load command dashboard telemetry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    const timer = setInterval(loadDashboard, 4000);
    return () => clearInterval(timer);
  }, []);

  if (loading && !data) return <LoadingState message="Synchronizing command centre metrics..." />;

  const kpis = data?.kpis || {};
  const mlOnline = Boolean(data?.mlStatus?.available);
  const sim = data?.simulationStatus || {};

  const kpiCards = [
    { label: 'Total Railway Assets', value: kpis.totalAssets ?? 0, icon: TrainFront, accent: 'text-[#38BDF8]' },
    { label: 'Monitored Sections', value: kpis.monitoredSections ?? 0, icon: Layers, accent: 'text-indigo-400' },
    { label: 'Infrastructure Health', value: `${kpis.overallHealthPercent ?? 0}%`, icon: HeartPulse, accent: 'text-[#22C55E]' },
    { label: 'Active Alerts', value: kpis.activeAlerts ?? 0, icon: AlertTriangle, accent: 'text-[#F59E0B]' },
    { label: 'Critical / High Zones', value: kpis.criticalRiskZones ?? 0, icon: ShieldAlert, accent: 'text-[#EF4444]' },
    { label: 'Open Incidents', value: kpis.openIncidents ?? 0, icon: Activity, accent: 'text-[#F97316]' },
    { label: 'Pending Maintenance', value: kpis.pendingMaintenanceTasks ?? 0, icon: Wrench, accent: 'text-sky-300' },
    { label: 'Resolved Incidents', value: kpis.resolvedIncidents ?? 0, icon: CheckCircle2, accent: 'text-emerald-400' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">Railway Operations Command Dashboard</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Live backend-driven telemetry, ML anomaly scoring, risk distribution &amp; corridor overview
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border ${mlOnline ? 'bg-emerald-500/10 border-emerald-500/30 text-[#22C55E]' : 'bg-amber-500/10 border-amber-500/30 text-[#F59E0B]'}`}>
            <Bot className="w-3.5 h-3.5" />
            <span>ML: {mlOnline ? 'Online (Isolation Forest)' : 'Unavailable (Fallback)'}</span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-[#1E293B] border border-slate-700/70 text-slate-200">
            <Cpu className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>{sim.running ? `Sim Active (${sim.scenarioLabel})` : 'Sim Paused'}</span>
          </div>
          <button
            onClick={loadDashboard}
            className="p-2 rounded-lg bg-[#1E293B] border border-slate-700/70 text-slate-300 hover:text-white"
            title="Refresh now"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      <ErrorBanner error={error} onDismiss={() => setError('')} />

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="cmd-card p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-400 leading-tight">{card.label}</span>
                <Icon className={`w-4 h-4 ${card.accent} shrink-0`} />
              </div>
              <div className={`text-2xl font-bold font-mono mt-2 ${card.accent}`}>{card.value}</div>
            </div>
          );
        })}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Live Sensor Trend Line Chart */}
        <div className="cmd-card p-4 xl:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Live Telemetry &amp; Risk Trends</h2>
              <p className="text-xs text-slate-400">Temperature (°C), Vibration (mm/s), Infrastructure Stress &amp; Risk Score</p>
            </div>
            <button onClick={() => navigate('/sensors')} className="text-xs text-[#38BDF8] hover:underline">
              Open Live Monitor →
            </button>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data?.sensorTrends || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="time" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="temperature" name="Temp (°C)" stroke="#F59E0B" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="stress" name="Stress Index" stroke="#38BDF8" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="riskScore" name="Risk Score" stroke="#EF4444" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="vibration" name="Vibration (mm/s)" stroke="#22C55E" strokeWidth={1.8} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Risk Distribution Donut */}
        <div className="cmd-card p-4 flex flex-col">
          <h2 className="text-sm font-semibold text-white">Asset Risk Distribution</h2>
          <p className="text-xs text-slate-400 mb-2">Normalized demonstration risk tiers</p>
          <div className="h-56 flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data?.riskDistribution || []}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={3}
                >
                  {(data?.riskDistribution || []).map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Infrastructure Health by Category */}
        <div className="cmd-card p-4">
          <h2 className="text-sm font-semibold text-white mb-1">Infrastructure Health by Category</h2>
          <p className="text-xs text-slate-400 mb-3">Average health percentage across railway asset classes</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.categoryHealth || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="category" stroke="#94A3B8" fontSize={10} />
                <YAxis domain={[0, 100]} stroke="#94A3B8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', fontSize: 12 }} />
                <Bar dataKey="avgHealth" name="Avg Health %" fill="#38BDF8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Alert Severity Chart */}
        <div className="cmd-card p-4">
          <h2 className="text-sm font-semibold text-white mb-1">Active Alert Severity Breakdown</h2>
          <p className="text-xs text-slate-400 mb-3">Unresolved alerts grouped by severity tier</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.alertSeverityChart || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="severity" stroke="#94A3B8" fontSize={11} />
                <YAxis allowDecimals={false} stroke="#94A3B8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', fontSize: 12 }} />
                <Bar dataKey="count" name="Active Alerts" radius={[4, 4, 0, 0]}>
                  {(data?.alertSeverityChart || []).map((item) => (
                    <Cell key={item.severity} fill={item.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Network Topology & Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="cmd-card p-4 xl:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-white">Railway Network Health Visualization</h2>
            <button onClick={() => navigate('/network')} className="text-xs text-[#38BDF8] hover:underline">
              Manage Network →
            </button>
          </div>
          <NetworkMap
            assets={data?.networkAssets || []}
            compact
            onSelectAsset={(asset) => navigate(`/network?asset=${asset.id}`)}
          />
        </div>

        <div className="cmd-card p-4 flex flex-col">
          <h2 className="text-sm font-semibold text-white mb-3">Recent Activity Timeline</h2>
          <div className="space-y-2.5 overflow-y-auto max-h-64 pr-1">
            {(data?.recentTimeline || []).map((ev) => (
              <div key={ev.id} className="p-2.5 rounded-lg bg-[#0F172A] border border-slate-800/80 text-xs">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-mono text-[#38BDF8] font-semibold">{ev.action}</span>
                  <span className="text-slate-500">{formatTimeAgo(ev.timestamp)}</span>
                </div>
                <div className="text-slate-300 mt-1">{ev.details}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">{ev.module} · {ev.actor}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Critical Asset Monitoring Table */}
      <div className="cmd-card p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-semibold text-white">Priority Asset Monitoring Watchlist</h2>
            <p className="text-xs text-slate-400">Highest risk assets ordered by real-time normalized risk score</p>
          </div>
          <button onClick={() => navigate('/risk')} className="text-xs text-[#38BDF8] hover:underline">
            Full Risk Matrix →
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 pr-3">Asset ID</th>
                <th className="py-2 pr-3">Asset Name</th>
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 pr-3">Section</th>
                <th className="py-2 pr-3">Health</th>
                <th className="py-2 pr-3">Risk Score</th>
                <th className="py-2 pr-3">ML Anomaly</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(data?.criticalAssets || []).map((a) => (
                <tr
                  key={a.id}
                  onClick={() => navigate(`/network?asset=${a.id}`)}
                  className="hover:bg-slate-800/40 cursor-pointer transition"
                >
                  <td className="py-2.5 pr-3 font-mono text-[#38BDF8]">{a.id}</td>
                  <td className="py-2.5 pr-3 font-medium text-white">{a.name}</td>
                  <td className="py-2.5 pr-3 text-slate-300">{a.category}</td>
                  <td className="py-2.5 pr-3 text-slate-400">{a.sectionName}</td>
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono">{a.healthScore?.toFixed(1)}%</span>
                      <HealthBadge category={a.healthCategory} />
                    </div>
                  </td>
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold">{a.riskScore?.toFixed(1)}</span>
                      <RiskBadge level={a.riskLevel} />
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 font-mono">
                    <span className={a.mlAnomalous ? 'text-[#EF4444]' : 'text-slate-400'}>
                      {a.mlAnomalyScore?.toFixed(1)} {a.mlAnomalous ? '(ANOMALY)' : ''}
                    </span>
                  </td>
                  <td className="py-2.5 text-slate-300 font-mono">{a.operationalStatus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
