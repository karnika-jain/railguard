import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  CloudRain,
  Cpu,
  Flame,
  Gauge,
  Pause,
  Play,
  Radio,
  RotateCcw,
  ShieldCheck,
  TrendingDown,
  Zap,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { DisclaimerBanner, ErrorBanner, LoadingState, RiskBadge } from '../components/StatusUI';

const SCENARIO_ICONS = {
  NORMAL: ShieldCheck,
  EXCESSIVE_TRACK_TEMP: Flame,
  ABNORMAL_VIBRATION: Activity,
  TRACK_DETERIORATION: TrendingDown,
  TRACK_OBSTRUCTION: AlertOctagon,
  SIGNAL_MALFUNCTION: Radio,
  HEAVY_RAINFALL: CloudRain,
  BRIDGE_STRESS: Gauge,
  COMBINED_STRESS: Zap,
};

export default function SimulationCentrePage() {
  const { user } = useAuth();
  const canControl = user?.role === 'ADMIN' || user?.role === 'SAFETY_ENGINEER';

  const [sim, setSim] = useState(null);
  const [sections, setSections] = useState([]);
  const [assets, setAssets] = useState([]);
  const [latestReadings, setLatestReadings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [intensity, setIntensity] = useState(1.2);
  const [intervalMs, setIntervalMs] = useState(4000);
  const [targetSectionId, setTargetSectionId] = useState('');
  const [targetAssetId, setTargetAssetId] = useState('');
  const [activating, setActivating] = useState('');

  const loadState = async () => {
    try {
      const [simRes, secRes, asRes, latRes] = await Promise.all([
        api.get('/simulation/status'),
        api.get('/network/sections'),
        api.get('/assets'),
        api.get('/sensors/latest'),
      ]);
      setSim(simRes.data);
      setSections(secRes.data);
      setAssets(asRes.data);
      setLatestReadings(latRes.data.readings || []);
      setIntensity(simRes.data.scenarioIntensity || 1.0);
      setIntervalMs(simRes.data.intervalMs || 4000);
      setTargetSectionId(simRes.data.targetSectionId || '');
      setTargetAssetId(simRes.data.targetAssetId || '');
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load simulation control state.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadState();
    const timer = setInterval(async () => {
      try {
        const [simRes, latRes] = await Promise.all([api.get('/simulation/status'), api.get('/sensors/latest')]);
        setSim(simRes.data);
        setLatestReadings(latRes.data.readings || []);
      } catch {
        // Ignore transient poll errors
      }
    }, 3500);
    return () => clearInterval(timer);
  }, []);

  const triggerScenario = async (scenarioCode) => {
    setActivating(scenarioCode);
    try {
      await api.post('/simulation/scenario', {
        scenario: scenarioCode,
        intensity,
        intervalMs,
        targetSectionId: targetSectionId || null,
        targetAssetId: targetAssetId || null,
      });
      await loadState();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not activate scenario.');
    } finally {
      setActivating('');
    }
  };

  const toggleRun = async () => {
    try {
      await api.post('/simulation/toggle', { running: !sim.running });
      loadState();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to toggle simulation.');
    }
  };

  if (loading && !sim) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Simulation Control Centre</h1>
          <p className="text-xs text-slate-400">
            Interactive railway stress &amp; fault laboratory feeding the backend telemetry, ML, risk, and alert engines
          </p>
        </div>
        {canControl && (
          <div className="flex items-center gap-2">
            <button
              onClick={toggleRun}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border ${
                sim.running
                  ? 'bg-amber-500/15 border-amber-500/30 text-[#F59E0B]'
                  : 'bg-emerald-500/15 border-emerald-500/30 text-[#22C55E]'
              }`}
            >
              {sim.running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {sim.running ? 'Pause Engine' : 'Resume Engine'}
            </button>
            <button
              onClick={() => triggerScenario('NORMAL')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-[#22C55E] text-xs font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset to Normal Operations
            </button>
          </div>
        )}
      </div>

      <ErrorBanner error={error} onDismiss={() => setError('')} />
      <DisclaimerBanner text="All scenarios are pure software simulations generated inside the Spring Boot backend. RAILGUARD 2.0 does not connect to or control real railway signalling, trains, or field hardware." />

      {/* Active Status & Target Scope */}
      <div className="cmd-card p-4 grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
        <div className="p-3 rounded-lg bg-[#0F172A] border border-slate-800">
          <div className="text-slate-400">Active Scenario</div>
          <div className="font-bold text-sm text-[#38BDF8] mt-1">{sim.scenarioLabel}</div>
          <div className="font-mono text-[11px] text-slate-500 mt-0.5">Ticks executed: {sim.totalTicks}</div>
        </div>
        <div>
          <label className="block text-slate-300 mb-1">Target Section Scope</label>
          <select value={targetSectionId} onChange={(e) => { setTargetSectionId(e.target.value); setTargetAssetId(''); }} className="cmd-input w-full">
            <option value="">Network-Wide (Representative Assets)</option>
            {sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-slate-300 mb-1">Target Specific Asset</label>
          <select value={targetAssetId} onChange={(e) => setTargetAssetId(e.target.value)} className="cmd-input w-full">
            <option value="">All Assets in Scope</option>
            {assets.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.id})</option>)}
          </select>
        </div>
        <div className="space-y-2">
          <div>
            <div className="flex justify-between text-slate-300 mb-1">
              <span>Perturbation Intensity</span>
              <span className="font-mono text-[#38BDF8]">{intensity.toFixed(1)}x</span>
            </div>
            <input type="range" min="0.5" max="2.0" step="0.1" value={intensity} onChange={(e) => setIntensity(Number(e.target.value))} className="w-full accent-[#38BDF8]" />
          </div>
          <div>
            <div className="flex justify-between text-slate-300 mb-1">
              <span>Cycle Interval</span>
              <span className="font-mono text-[#38BDF8]">{(intervalMs / 1000).toFixed(1)}s</span>
            </div>
            <input type="range" min="3000" max="5000" step="500" value={intervalMs} onChange={(e) => setIntervalMs(Number(e.target.value))} className="w-full accent-[#38BDF8]" />
          </div>
        </div>
      </div>

      {/* Scenario Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {(sim.scenarios || []).map((sc) => {
          const Icon = SCENARIO_ICONS[sc.code] || Cpu;
          const isActive = sim.activeScenario === sc.code;
          return (
            <div
              key={sc.code}
              className={`cmd-card p-4 flex flex-col justify-between gap-3 border transition ${
                isActive ? 'border-[#38BDF8] bg-sky-500/10' : 'border-slate-800 hover:border-slate-700'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="w-9 h-9 rounded-lg bg-[#0F172A] border border-slate-700 flex items-center justify-center">
                    <Icon className={`w-4 h-4 ${isActive ? 'text-[#38BDF8]' : 'text-slate-300'}`} />
                  </div>
                  {isActive && (
                    <span className="px-2 py-0.5 rounded-full bg-[#38BDF8]/20 text-[#38BDF8] text-[10px] font-mono font-bold">
                      ACTIVE
                    </span>
                  )}
                </div>
                <h3 className="text-sm font-semibold text-white mt-3">{sc.label}</h3>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">{sc.description}</p>
              </div>
              {canControl && (
                <button
                  onClick={() => triggerScenario(sc.code)}
                  disabled={activating === sc.code}
                  className={`w-full py-2 rounded-lg text-xs font-semibold transition ${
                    isActive
                      ? 'bg-[#38BDF8] text-[#0B1120]'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                  }`}
                >
                  {activating === sc.code ? 'Applying Scenario...' : isActive ? 'Re-Trigger Scenario' : 'Activate Scenario'}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Live Scenario Impact Table */}
      <div className="cmd-card p-4 overflow-x-auto">
        <h2 className="text-sm font-semibold text-white mb-3">Live Telemetry Impact Snapshot</h2>
        <table className="w-full text-left text-xs">
          <thead className="text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-2 pr-3">Asset</th>
              <th className="py-2 pr-3">Scenario</th>
              <th className="py-2 pr-3">Temp</th>
              <th className="py-2 pr-3">Vib</th>
              <th className="py-2 pr-3">Align</th>
              <th className="py-2 pr-3">Signal</th>
              <th className="py-2 pr-3">Stress</th>
              <th className="py-2 pr-3">ML Score</th>
              <th className="py-2">Risk</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 font-mono">
            {latestReadings.slice(0, 10).map((r) => (
              <tr key={r.id}>
                <td className="py-2 pr-3 font-sans font-medium text-white">{r.assetName}</td>
                <td className="py-2 pr-3 text-[#38BDF8]">{r.activeScenario}</td>
                <td className="py-2 pr-3">{r.trackTemperature}°C</td>
                <td className="py-2 pr-3">{r.vibration}</td>
                <td className="py-2 pr-3">{r.alignmentDeviation}</td>
                <td className="py-2 pr-3">{r.signalAspect}</td>
                <td className="py-2 pr-3">{r.infrastructureStress}</td>
                <td className="py-2 pr-3">{r.mlAnomalyScore?.toFixed(1)}</td>
                <td className="py-2"><RiskBadge level={r.riskLevel} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
