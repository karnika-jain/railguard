import React, { useEffect, useState } from 'react';
import { Activity, CloudRain, Compass, Pause, Play, Radio, RefreshCw, Sliders, Thermometer, Wind, Zap } from 'lucide-react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { ErrorBanner, LoadingState, Modal } from '../components/StatusUI';

const SENSOR_OPTIONS = [
  { key: 'trackTemperature', label: 'Track Temperature (°C)', color: '#F59E0B' },
  { key: 'vibration', label: 'Vibration (mm/s)', color: '#22C55E' },
  { key: 'alignmentDeviation', label: 'Alignment Deviation (mm)', color: '#A78BFA' },
  { key: 'infrastructureStress', label: 'Infrastructure Stress (0-100)', color: '#38BDF8' },
  { key: 'rainfall', label: 'Rainfall (mm/hr)', color: '#60A5FA' },
  { key: 'windSpeed', label: 'Wind Speed (km/h)', color: '#2DD4BF' },
  { key: 'signalStatusScore', label: 'Signal Integrity (0-100)', color: '#EC4899' },
];

export default function LiveSensorsPage() {
  const { user } = useAuth();
  const canConfigure = user?.role === 'ADMIN' || user?.role === 'SAFETY_ENGINEER';

  const [assets, setAssets] = useState([]);
  const [sections, setSections] = useState([]);
  const [selectedAsset, setSelectedAsset] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedMetric, setSelectedMetric] = useState('trackTemperature');

  const [latestData, setLatestData] = useState({ simulationRunning: true, readings: [], thresholds: {} });
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [thresholdOpen, setThresholdOpen] = useState(false);
  const [thresholdsForm, setThresholdsForm] = useState({});

  const loadMetadata = async () => {
    try {
      const [aRes, sRes] = await Promise.all([api.get('/assets'), api.get('/network/sections')]);
      setAssets(aRes.data);
      setSections(sRes.data);
    } catch {
      // Ignore
    }
  };

  const loadTelemetry = async () => {
    try {
      const [lRes, hRes] = await Promise.all([
        api.get('/sensors/latest', { params: { assetId: selectedAsset || undefined, sectionId: selectedSection || undefined } }),
        api.get('/sensors/history', { params: { assetId: selectedAsset || undefined, sectionId: selectedSection || undefined, limit: 40 } }),
      ]);
      setLatestData(lRes.data);
      setThresholdsForm(lRes.data.thresholds || {});
      setHistory(
        (hRes.data || []).map((r) => ({
          ...r,
          timeLabel: new Date(r.recordedAt).toLocaleTimeString([], { hour12: false }),
        }))
      );
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to fetch live sensor telemetry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMetadata();
  }, []);

  useEffect(() => {
    loadTelemetry();
    const timer = setInterval(loadTelemetry, 3500);
    return () => clearInterval(timer);
  }, [selectedAsset, selectedSection]);

  const toggleSim = async () => {
    try {
      await api.post('/simulation/toggle', { running: !latestData.simulationRunning });
      loadTelemetry();
    } catch (err) {
      setError(err.response?.data?.error || 'Action not allowed.');
    }
  };

  const triggerTick = async () => {
    try {
      await api.post('/simulation/tick');
      loadTelemetry();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not trigger reading.');
    }
  };

  const saveThresholds = async (e) => {
    e.preventDefault();
    try {
      await api.put('/sensors/thresholds', thresholdsForm);
      setThresholdOpen(false);
      loadTelemetry();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update thresholds.');
    }
  };

  const readings = latestData.readings || [];
  const primary = readings[0] || {};
  const th = latestData.thresholds || {};
  const activeSensor = SENSOR_OPTIONS.find((s) => s.key === selectedMetric) || SENSOR_OPTIONS[0];

  const liveCards = [
    {
      label: 'Track Temperature',
      value: `${primary.trackTemperature ?? '—'} °C`,
      icon: Thermometer,
      abnormal: primary.trackTemperature >= (th.tempHighThreshold || 45),
      limit: `Threshold ≥ ${th.tempHighThreshold || 45}°C`,
    },
    {
      label: 'Vibration Level',
      value: `${primary.vibration ?? '—'} mm/s`,
      icon: Activity,
      abnormal: primary.vibration >= (th.vibrationWarningThreshold || 5),
      limit: `Threshold ≥ ${th.vibrationWarningThreshold || 5} mm/s`,
    },
    {
      label: 'Alignment Deviation',
      value: `${primary.alignmentDeviation ?? '—'} mm`,
      icon: Compass,
      abnormal: primary.alignmentDeviation >= (th.alignmentWarningThreshold || 3.5),
      limit: `Threshold ≥ ${th.alignmentWarningThreshold || 3.5} mm`,
    },
    {
      label: 'Signal Status',
      value: `${primary.signalAspect ?? 'GREEN'} (${primary.signalStatusScore ?? 100}%)`,
      icon: Radio,
      abnormal: (primary.signalStatusScore ?? 100) < 75,
      limit: 'Nominal ≥ 75%',
    },
    {
      label: 'Rainfall & Humidity',
      value: `${primary.rainfall ?? 0} mm/h · ${primary.humidity ?? 50}%`,
      icon: CloudRain,
      abnormal: primary.rainfall >= (th.rainfallWarningThreshold || 35),
      limit: `Rain ≥ ${th.rainfallWarningThreshold || 35} mm/h`,
    },
    {
      label: 'Wind & Stress Index',
      value: `${primary.windSpeed ?? 0} km/h · ${primary.infrastructureStress ?? 20}/100`,
      icon: Wind,
      abnormal: primary.infrastructureStress >= (th.stressWarningThreshold || 60),
      limit: `Stress ≥ ${th.stressWarningThreshold || 60}`,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Live Sensor Telemetry Monitor</h1>
          <p className="text-xs text-slate-400">
            Backend-persisted simulated sensor stream (3–5s cycle) · Active Scenario: <span className="font-mono text-[#38BDF8]">{latestData.activeScenario}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {user?.role !== 'VIEWER' && (
            <>
              <button
                onClick={toggleSim}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border ${
                  latestData.simulationRunning
                    ? 'bg-amber-500/15 border-amber-500/30 text-[#F59E0B]'
                    : 'bg-emerald-500/15 border-emerald-500/30 text-[#22C55E]'
                }`}
              >
                {latestData.simulationRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {latestData.simulationRunning ? 'Pause Stream' : 'Resume Stream'}
              </button>
              <button
                onClick={triggerTick}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1E293B] border border-slate-700 text-xs text-slate-200 hover:text-white"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Sample Now
              </button>
            </>
          )}
          {canConfigure && (
            <button
              onClick={() => setThresholdOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#38BDF8]/15 border border-[#38BDF8]/30 text-xs text-[#38BDF8] font-medium"
            >
              <Sliders className="w-3.5 h-3.5" /> Thresholds
            </button>
          )}
        </div>
      </div>

      <ErrorBanner error={error} onDismiss={() => setError('')} />

      {/* Dropdown Filters */}
      <div className="cmd-card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Filter by Railway Section</label>
          <select value={selectedSection} onChange={(e) => { setSelectedSection(e.target.value); setSelectedAsset(''); }} className="cmd-input w-full">
            <option value="">All Railway Sections</option>
            {sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Filter by Asset</label>
          <select value={selectedAsset} onChange={(e) => setSelectedAsset(e.target.value)} className="cmd-input w-full">
            <option value="">All Monitored Assets (Showing Lead Reading)</option>
            {assets.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.id})</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Primary Chart Sensor</label>
          <select value={selectedMetric} onChange={(e) => setSelectedMetric(e.target.value)} className="cmd-input w-full">
            {SENSOR_OPTIONS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
          </select>
        </div>
      </div>

      {/* Live Reading Cards */}
      {loading && !readings.length ? (
        <LoadingState />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {liveCards.map((c) => {
              const Icon = c.icon;
              return (
                <div
                  key={c.label}
                  className={`cmd-card p-4 border transition-colors ${
                    c.abnormal ? 'border-[#EF4444]/60 bg-red-500/5' : 'border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-400">{c.label}</span>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                        c.abnormal
                          ? 'bg-red-500/15 text-[#EF4444] border-red-500/30'
                          : 'bg-emerald-500/15 text-[#22C55E] border-emerald-500/30'
                      }`}
                    >
                      {c.abnormal ? 'ABNORMAL' : 'NORMAL'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-2.5">
                    <div className="text-xl font-bold font-mono text-white">{c.value}</div>
                    <Icon className={`w-5 h-5 ${c.abnormal ? 'text-[#EF4444]' : 'text-[#38BDF8]'}`} />
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1.5 flex items-center justify-between">
                    <span>{c.limit}</span>
                    <span className="font-mono">{primary.assetName || 'Network'}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Historical Chart */}
          <div className="cmd-card p-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-sm font-semibold text-white">Historical Sensor Time-Series ({activeSensor.label})</h2>
                <p className="text-xs text-slate-400">Persisted H2 readings across recent simulation ticks</p>
              </div>
              {primary.obstructionDetected && (
                <span className="px-2.5 py-1 rounded bg-red-500/20 text-[#EF4444] border border-red-500/40 text-xs font-semibold flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5" /> OBSTRUCTION DETECTED
                </span>
              )}
            </div>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={history}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="timeLabel" stroke="#94A3B8" fontSize={11} />
                  <YAxis stroke="#94A3B8" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey={activeSensor.key} name={activeSensor.label} stroke={activeSensor.color} strokeWidth={2.2} dot={false} />
                  <Line type="monotone" dataKey="riskScore" name="Composite Risk Score" stroke="#EF4444" strokeWidth={1.6} strokeDasharray="4 4" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Latest Telemetry Table */}
          <div className="cmd-card p-4 overflow-x-auto">
            <h2 className="text-sm font-semibold text-white mb-3">Latest Sensor Readings per Asset</h2>
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Asset</th>
                  <th className="py-2 pr-3">Temp</th>
                  <th className="py-2 pr-3">Vibration</th>
                  <th className="py-2 pr-3">Align</th>
                  <th className="py-2 pr-3">Cond.</th>
                  <th className="py-2 pr-3">Obstruction</th>
                  <th className="py-2 pr-3">Signal</th>
                  <th className="py-2 pr-3">Rain / Wind</th>
                  <th className="py-2 pr-3">Stress</th>
                  <th className="py-2">State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono">
                {readings.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-800/40">
                    <td className="py-2 pr-3 font-sans font-medium text-white">{r.assetName}</td>
                    <td className="py-2 pr-3">{r.trackTemperature}°C</td>
                    <td className="py-2 pr-3">{r.vibration} mm/s</td>
                    <td className="py-2 pr-3">{r.alignmentDeviation} mm</td>
                    <td className="py-2 pr-3">{r.trackConditionIndex}</td>
                    <td className="py-2 pr-3">
                      <span className={r.obstructionDetected ? 'text-[#EF4444] font-bold' : 'text-slate-400'}>
                        {r.obstructionDetected ? 'DETECTED' : 'CLEAR'}
                      </span>
                    </td>
                    <td className="py-2 pr-3">{r.signalAspect} ({r.signalStatusScore}%)</td>
                    <td className="py-2 pr-3">{r.rainfall}mm / {r.windSpeed}km/h</td>
                    <td className="py-2 pr-3">{r.infrastructureStress}</td>
                    <td className="py-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] ${r.abnormal ? 'bg-red-500/20 text-[#EF4444]' : 'bg-emerald-500/15 text-[#22C55E]'}`}>
                        {r.abnormal ? 'ABNORMAL' : 'NORMAL'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Threshold Modal */}
      <Modal open={thresholdOpen} title="Configure Simulation Alert Thresholds (Demo)" onClose={() => setThresholdOpen(false)}>
        <form onSubmit={saveThresholds} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {[
            ['tempHighThreshold', 'Temp Warning (°C)'],
            ['tempCriticalThreshold', 'Temp Critical (°C)'],
            ['vibrationWarningThreshold', 'Vibration Warning (mm/s)'],
            ['vibrationCriticalThreshold', 'Vibration Critical (mm/s)'],
            ['alignmentWarningThreshold', 'Alignment Warning (mm)'],
            ['alignmentCriticalThreshold', 'Alignment Critical (mm)'],
            ['rainfallWarningThreshold', 'Rainfall Warning (mm/hr)'],
            ['windWarningThreshold', 'Wind Warning (km/h)'],
            ['stressWarningThreshold', 'Stress Warning (0-100)'],
          ].map(([key, label]) => (
            <div key={key}>
              <label className="block text-slate-300 mb-1">{label}</label>
              <input
                type="number"
                step="0.1"
                value={thresholdsForm[key] ?? 0}
                onChange={(e) => setThresholdsForm({ ...thresholdsForm, [key]: Number(e.target.value) })}
                className="cmd-input w-full"
              />
            </div>
          ))}
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setThresholdOpen(false)} className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#38BDF8] text-[#0B1120] font-semibold">Apply Thresholds</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
