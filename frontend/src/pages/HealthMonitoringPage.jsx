import React, { useEffect, useState } from 'react';
import { ClipboardCheck, Plus, TrendingDown, TrendingUp } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { DisclaimerBanner, ErrorBanner, HealthBadge, LoadingState, Modal } from '../components/StatusUI';

export default function HealthMonitoringPage() {
  const { user } = useAuth();
  const canLog = user?.role !== 'VIEWER';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [insForm, setInsForm] = useState({ assetId: '', inspectorName: user?.fullName || '', findings: '' });

  const loadHealth = async () => {
    try {
      const res = await api.get('/health/overview');
      setData(res.data);
      if (!insForm.assetId && res.data.assets?.length) {
        setInsForm((prev) => ({ ...prev, assetId: res.data.assets[0].assetId }));
      }
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load infrastructure health data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHealth();
    const t = setInterval(loadHealth, 5000);
    return () => clearInterval(t);
  }, []);

  const handleAddInspection = async (e) => {
    e.preventDefault();
    try {
      await api.post('/health/inspections', insForm);
      setModalOpen(false);
      setInsForm((prev) => ({ ...prev, findings: '' }));
      loadHealth();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not log inspection.');
    }
  };

  if (loading && !data) return <LoadingState />;

  const counts = data?.categoryCounts || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Infrastructure Health Monitoring</h1>
          <p className="text-xs text-slate-400">
            Explainable 0–100 health scoring, condition deterioration deltas &amp; inspection records
          </p>
        </div>
        {canLog && (
          <button
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#38BDF8] text-[#0B1120] text-xs font-semibold"
          >
            <Plus className="w-4 h-4" /> Log Field Inspection
          </button>
        )}
      </div>

      <ErrorBanner error={error} onDismiss={() => setError('')} />
      {data?.methodologyNote && <DisclaimerBanner text={data.methodologyNote} />}

      {/* Health Tier Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
        <div className="cmd-card p-4">
          <div className="text-xs text-slate-400">Network Average</div>
          <div className="text-2xl font-bold font-mono text-[#38BDF8] mt-1">{data?.averageHealthScore}%</div>
        </div>
        {[
          ['EXCELLENT', 'text-[#22C55E]'],
          ['GOOD', 'text-[#38BDF8]'],
          ['MODERATE', 'text-[#F59E0B]'],
          ['POOR', 'text-[#F97316]'],
          ['CRITICAL', 'text-[#EF4444]'],
        ].map(([tier, cls]) => (
          <div key={tier} className="cmd-card p-4">
            <div className="text-xs text-slate-400">{tier}</div>
            <div className={`text-2xl font-bold font-mono mt-1 ${cls}`}>{counts[tier] ?? 0}</div>
          </div>
        ))}
      </div>

      {/* Asset Health Breakdown Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(data?.assets || []).map((a) => (
          <div key={a.assetId} className="cmd-card p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-white">{a.assetName}</span>
                  <span className="text-[11px] font-mono text-slate-400">{a.assetId}</span>
                </div>
                <div className="text-xs text-slate-400">{a.category} · {a.sectionName}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold font-mono text-white">{a.healthScore?.toFixed(1)}%</span>
                <HealthBadge category={a.healthCategory} />
              </div>
            </div>

            <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.min(100, Math.max(0, a.healthScore))}%`,
                  backgroundColor:
                    a.healthScore >= 85 ? '#22C55E' : a.healthScore >= 70 ? '#38BDF8' : a.healthScore >= 50 ? '#F59E0B' : a.healthScore >= 30 ? '#F97316' : '#EF4444',
                }}
              />
            </div>

            <div className="text-xs text-slate-300 bg-[#0F172A] p-2.5 rounded-lg border border-slate-800">
              {a.explanation}
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="flex items-center gap-1">
                {a.trendDelta < -1 ? (
                  <><TrendingDown className="w-3.5 h-3.5 text-[#EF4444]" /> Deteriorating ({a.trendDelta} pts)</>
                ) : a.trendDelta > 1 ? (
                  <><TrendingUp className="w-3.5 h-3.5 text-[#22C55E]" /> Recovering (+{a.trendDelta} pts)</>
                ) : (
                  <>Trend Stable ({a.trendDelta >= 0 ? `+${a.trendDelta}` : a.trendDelta} pts)</>
                )}
              </span>
              <span>Last Inspected: {a.lastInspectionDate || '—'}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Inspection History */}
      <div className="cmd-card p-4">
        <div className="flex items-center gap-2 mb-3">
          <ClipboardCheck className="w-4 h-4 text-[#38BDF8]" />
          <h2 className="text-sm font-semibold text-white">Infrastructure Inspection History</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Asset ID</th>
                <th className="py-2 pr-3">Inspector</th>
                <th className="py-2 pr-3">Health</th>
                <th className="py-2 pr-3">Condition</th>
                <th className="py-2">Findings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(data?.inspections || []).map((ins) => (
                <tr key={ins.id}>
                  <td className="py-2 pr-3 font-mono text-slate-300">{ins.inspectionDate}</td>
                  <td className="py-2 pr-3 font-mono text-[#38BDF8]">{ins.assetId}</td>
                  <td className="py-2 pr-3 text-white">{ins.inspectorName}</td>
                  <td className="py-2 pr-3 font-mono">{ins.recordedHealthScore?.toFixed(1)}%</td>
                  <td className="py-2 pr-3"><HealthBadge category={ins.conditionSummary} /></td>
                  <td className="py-2 text-slate-300">{ins.findings}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} title="Log Infrastructure Inspection" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleAddInspection} className="space-y-4 text-xs">
          <div>
            <label className="block text-slate-300 mb-1">Railway Asset</label>
            <select value={insForm.assetId} onChange={(e) => setInsForm({ ...insForm, assetId: e.target.value })} className="cmd-input w-full">
              {(data?.assets || []).map((a) => (
                <option key={a.assetId} value={a.assetId}>{a.assetName} ({a.assetId})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-slate-300 mb-1">Inspector Name</label>
            <input required value={insForm.inspectorName} onChange={(e) => setInsForm({ ...insForm, inspectorName: e.target.value })} className="cmd-input w-full" />
          </div>
          <div>
            <label className="block text-slate-300 mb-1">Inspection Findings</label>
            <textarea required rows={3} value={insForm.findings} onChange={(e) => setInsForm({ ...insForm, findings: e.target.value })} className="cmd-input w-full" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#38BDF8] text-[#0B1120] font-semibold">Record Inspection</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
