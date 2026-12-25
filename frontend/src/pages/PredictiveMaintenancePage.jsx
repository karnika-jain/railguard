import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Gauge, Wrench } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { DisclaimerBanner, EmptyState, ErrorBanner, LoadingState, Modal } from '../components/StatusUI';

export default function PredictiveMaintenancePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const canConvert = user?.role !== 'VIEWER';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [convertTarget, setConvertTarget] = useState(null);
  const [technician, setTechnician] = useState('Rohan Sharma');

  const loadRecommendations = async () => {
    try {
      const res = await api.get('/predictive-maintenance');
      setData(res.data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load predictive maintenance recommendations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecommendations();
  }, []);

  const handleConvert = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/predictive-maintenance/${convertTarget.assetId}/convert`, { assignedTechnician: technician });
      setConvertTarget(null);
      loadRecommendations();
      navigate('/maintenance');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to convert recommendation.');
    }
  };

  if (loading && !data) return <LoadingState />;
  const recs = data?.recommendations || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Predictive Maintenance Prioritization</h1>
          <p className="text-xs text-slate-400">
            Assets ranked by deterioration trend, composite risk score &amp; ML anomaly frequency
          </p>
        </div>
        <button onClick={loadRecommendations} className="px-3.5 py-2 rounded-lg bg-[#1E293B] border border-slate-700 text-xs text-slate-200">
          Recalculate Queue
        </button>
      </div>

      <ErrorBanner error={error} onDismiss={() => setError('')} />
      <DisclaimerBanner text={data?.disclaimer} />

      {recs.length === 0 ? (
        <EmptyState
          icon={Gauge}
          title="No urgent preventive actions flagged"
          description="All monitored assets are operating within nominal health and risk margins. Trigger a stress scenario in the Simulation Centre to observe predictive prioritization."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {recs.map((rec) => (
            <div key={rec.recommendationId} className="cmd-card p-4 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-white">{rec.assetName}</span>
                      <span className="font-mono text-[11px] text-[#38BDF8]">{rec.assetId}</span>
                    </div>
                    <div className="text-xs text-slate-400">{rec.assetCategory} · {rec.sectionName}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-slate-400 uppercase">Priority Score</div>
                    <div className="text-2xl font-bold font-mono text-[#F97316]">{rec.priorityScore?.toFixed(1)}</div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                  <div className="p-2 rounded bg-[#0F172A] border border-slate-800">Health: {rec.currentHealthScore?.toFixed(1)}%</div>
                  <div className="p-2 rounded bg-[#0F172A] border border-slate-800">Risk: {rec.currentRiskScore?.toFixed(1)}</div>
                  <div className="p-2 rounded bg-[#0F172A] border border-slate-800">Delta: {rec.healthDeteriorationDelta > 0 ? `-${rec.healthDeteriorationDelta}` : '0'} pts</div>
                </div>

                <div className="text-xs text-slate-200 bg-[#0F172A] p-2.5 rounded-lg border border-slate-800">
                  <div><strong>Reason:</strong> {rec.reason}</div>
                  <div className="mt-1 text-[#38BDF8]"><strong>Category:</strong> {rec.suggestedCategory}</div>
                  <div className="mt-0.5 text-amber-300"><strong>Suggested Timeframe:</strong> {rec.suggestedTimeframe}</div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-xs">
                <span className="text-slate-400">ML Anomalies (recent): <strong className="font-mono text-white">{rec.anomalyCountRecent}</strong></span>
                {rec.alreadyScheduled ? (
                  <span className="px-2.5 py-1 rounded bg-emerald-500/15 text-[#22C55E] border border-emerald-500/30 font-medium">
                    Active Task Scheduled
                  </span>
                ) : (
                  canConvert && (
                    <button
                      onClick={() => setConvertTarget(rec)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#38BDF8] text-[#0B1120] font-semibold"
                    >
                      <Wrench className="w-3.5 h-3.5" /> Convert to Task <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={Boolean(convertTarget)} title="Schedule Maintenance Task from Recommendation" onClose={() => setConvertTarget(null)}>
        {convertTarget && (
          <form onSubmit={handleConvert} className="space-y-4 text-xs">
            <div className="p-3 rounded-lg bg-[#0F172A] border border-slate-800">
              <div className="font-semibold text-white">{convertTarget.assetName} ({convertTarget.assetId})</div>
              <div className="text-slate-400 mt-1">{convertTarget.reason}</div>
              <div className="text-[#38BDF8] mt-1">Category: {convertTarget.suggestedCategory} · Priority: {convertTarget.suggestedPriority}</div>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Assign Lead Technician</label>
              <input required value={technician} onChange={(e) => setTechnician(e.target.value)} className="cmd-input w-full" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConvertTarget(null)} className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#38BDF8] text-[#0B1120] font-semibold">Create Maintenance Task</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
