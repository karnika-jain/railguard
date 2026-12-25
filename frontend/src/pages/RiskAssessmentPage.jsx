import React, { useEffect, useState } from 'react';
import { ShieldAlert, Sliders } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { DisclaimerBanner, ErrorBanner, LoadingState, Modal, RiskBadge } from '../components/StatusUI';

function heatColor(val) {
  if (val >= 75) return 'bg-red-500/30 text-red-200 border-red-500/40';
  if (val >= 50) return 'bg-orange-500/25 text-orange-200 border-orange-500/40';
  if (val >= 25) return 'bg-amber-500/20 text-amber-200 border-amber-500/35';
  return 'bg-emerald-500/15 text-emerald-200 border-emerald-500/30';
}

export default function RiskAssessmentPage() {
  const { user } = useAuth();
  const canEdit = user?.role === 'ADMIN' || user?.role === 'SAFETY_ENGINEER';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [weightsOpen, setWeightsOpen] = useState(false);
  const [weights, setWeights] = useState({});

  const loadRisk = async () => {
    try {
      const res = await api.get('/risk/overview');
      setData(res.data);
      setWeights(res.data.weights || {});
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load risk assessment data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRisk();
    const t = setInterval(loadRisk, 4500);
    return () => clearInterval(t);
  }, []);

  const saveWeights = async (e) => {
    e.preventDefault();
    try {
      await api.put('/risk/weights', weights);
      setWeightsOpen(false);
      loadRisk();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not update risk weights.');
    }
  };

  if (loading && !data) return <LoadingState />;

  const dist = data?.distribution || {};
  const distChart = [
    { level: 'Low (<30)', count: dist.LOW || 0, color: '#22C55E' },
    { level: 'Medium (30-59)', count: dist.MEDIUM || 0, color: '#F59E0B' },
    { level: 'High (60-79)', count: dist.HIGH || 0, color: '#F97316' },
    { level: 'Critical (80-100)', count: dist.CRITICAL || 0, color: '#EF4444' },
  ];

  const historyChart = (data?.riskHistory || []).map((h) => ({
    time: new Date(h.assessedAt).toLocaleTimeString([], { hour12: false }),
    riskScore: h.riskScore,
    asset: h.assetName,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Intelligent Risk Assessment Engine</h1>
          <p className="text-xs text-slate-400">
            Multi-factor normalized risk scoring (0–100) with configurable weights &amp; explainable inspection actions
          </p>
        </div>
        {canEdit && (
          <button
            onClick={() => setWeightsOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#38BDF8]/15 border border-[#38BDF8]/30 text-xs font-semibold text-[#38BDF8]"
          >
            <Sliders className="w-3.5 h-3.5" /> Configure Risk Weights
          </button>
        )}
      </div>

      <ErrorBanner error={error} onDismiss={() => setError('')} />
      <DisclaimerBanner text={data?.disclaimer} />

      {/* Top KPI + Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="cmd-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">Overall Network Risk Score</span>
              <ShieldAlert className="w-5 h-5 text-[#38BDF8]" />
            </div>
            <div className="text-4xl font-bold font-mono text-white mt-3">{data?.overallRiskScore}</div>
            <div className="text-xs text-slate-400 mt-1">Normalized 0–100 demonstration index</div>
          </div>
          <div className="grid grid-cols-4 gap-2 mt-4 text-center text-[11px]">
            <div className="p-2 rounded bg-emerald-500/10 text-[#22C55E]">Low<br /><strong className="font-mono text-sm">{dist.LOW || 0}</strong></div>
            <div className="p-2 rounded bg-amber-500/10 text-[#F59E0B]">Med<br /><strong className="font-mono text-sm">{dist.MEDIUM || 0}</strong></div>
            <div className="p-2 rounded bg-orange-500/10 text-[#F97316]">High<br /><strong className="font-mono text-sm">{dist.HIGH || 0}</strong></div>
            <div className="p-2 rounded bg-red-500/10 text-[#EF4444]">Crit<br /><strong className="font-mono text-sm">{dist.CRITICAL || 0}</strong></div>
          </div>
        </div>

        <div className="cmd-card p-4">
          <h2 className="text-sm font-semibold text-white mb-2">Risk Tier Distribution (Demo Thresholds)</h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="level" stroke="#94A3B8" fontSize={10} />
                <YAxis allowDecimals={false} stroke="#94A3B8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', fontSize: 12 }} />
                <Bar dataKey="count" name="Assets" radius={[4, 4, 0, 0]}>
                  {distChart.map((d) => <Cell key={d.level} fill={d.color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="cmd-card p-4">
          <h2 className="text-sm font-semibold text-white mb-2">Risk Assessment History</h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={historyChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="time" stroke="#94A3B8" fontSize={10} />
                <YAxis domain={[0, 100]} stroke="#94A3B8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', fontSize: 12 }} />
                <Line type="monotone" dataKey="riskScore" name="Risk Score" stroke="#F97316" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 7-Factor Risk Heatmap Table */}
      <div className="cmd-card p-4 overflow-x-auto">
        <h2 className="text-sm font-semibold text-white mb-1">Multi-Factor Asset Risk Heatmap &amp; Recommendations</h2>
        <p className="text-xs text-slate-400 mb-3">Each cell shows the normalized 0–100 factor contribution for the asset</p>
        <table className="w-full text-left text-xs">
          <thead className="text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-2 pr-3">Asset</th>
              <th className="py-2 pr-2">Score</th>
              <th className="py-2 pr-2 text-center">Temp</th>
              <th className="py-2 pr-2 text-center">Vib</th>
              <th className="py-2 pr-2 text-center">Deterior.</th>
              <th className="py-2 pr-2 text-center">Obstruct.</th>
              <th className="py-2 pr-2 text-center">Signal</th>
              <th className="py-2 pr-2 text-center">Weather</th>
              <th className="py-2 pr-3 text-center">ML</th>
              <th className="py-2">Contributing Reasons &amp; Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {(data?.assetHeatmap || []).map((row) => {
              const f = row.factors || {};
              return (
                <tr key={row.assetId} className="hover:bg-slate-800/35 align-top">
                  <td className="py-2.5 pr-3">
                    <div className="font-semibold text-white">{row.assetName}</div>
                    <div className="text-[11px] font-mono text-slate-400">{row.assetId} · {row.sectionName}</div>
                  </td>
                  <td className="py-2.5 pr-2 whitespace-nowrap">
                    <div className="font-mono font-bold text-white mb-1">{row.riskScore?.toFixed(1)}</div>
                    <RiskBadge level={row.riskLevel} />
                  </td>
                  {['temperature', 'vibration', 'deterioration', 'obstruction', 'signal', 'weather', 'mlAnomaly'].map((k) => {
                    const val = Number(f[k] ?? 0);
                    return (
                      <td key={k} className="py-2.5 px-1 text-center">
                        <span className={`inline-block min-w-[42px] px-1.5 py-1 rounded border font-mono text-[11px] ${heatColor(val)}`}>
                          {val.toFixed(0)}
                        </span>
                      </td>
                    );
                  })}
                  <td className="py-2.5 pl-2 max-w-xs">
                    <div className="text-slate-200">{row.reasons}</div>
                    <div className="text-[#38BDF8] mt-1">Action: {row.recommendedAction}</div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal open={weightsOpen} title="Configure Normalized Risk Engine Weights" onClose={() => setWeightsOpen(false)}>
        <form onSubmit={saveWeights} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {[
            ['weightTemperature', 'Temperature Deviation Weight'],
            ['weightVibration', 'Vibration Deviation Weight'],
            ['weightDeterioration', 'Track Deterioration Weight'],
            ['weightObstruction', 'Obstruction Status Weight'],
            ['weightSignal', 'Signal Abnormality Weight'],
            ['weightWeather', 'Weather Condition Weight'],
            ['weightMlAnomaly', 'ML Anomaly Score Weight'],
          ].map(([key, label]) => (
            <div key={key}>
              <label className="block text-slate-300 mb-1">{label}</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="1"
                value={weights[key] ?? 0.1}
                onChange={(e) => setWeights({ ...weights, [key]: Number(e.target.value) })}
                className="cmd-input w-full"
              />
            </div>
          ))}
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setWeightsOpen(false)} className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#38BDF8] text-[#0B1120] font-semibold">Save Weights</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
