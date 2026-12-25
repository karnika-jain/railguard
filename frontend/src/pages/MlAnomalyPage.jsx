import React, { useEffect, useState } from 'react';
import { Bot, CheckCircle2, Play, RefreshCw, ServerCrash } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { DisclaimerBanner, ErrorBanner, LoadingState } from '../components/StatusUI';

export default function MlAnomalyPage() {
  const { user } = useAuth();
  const canRetrain = user?.role === 'ADMIN' || user?.role === 'SAFETY_ENGINEER';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retraining, setRetraining] = useState(false);

  const [probe, setProbe] = useState({
    trackTemperature: 54.0,
    vibration: 8.6,
    alignmentDeviation: 5.2,
    trackConditionIndex: 58.0,
    obstructionDetected: 0,
    signalStatusScore: 94.0,
    rainfall: 12.0,
    humidity: 64.0,
    windSpeed: 22.0,
    infrastructureStress: 76.0,
  });
  const [probeResult, setProbeResult] = useState(null);

  const loadMl = async () => {
    try {
      const res = await api.get('/ml/status');
      setData(res.data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to check ML anomaly service.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMl();
  }, []);

  const handleRetrain = async () => {
    setRetraining(true);
    try {
      await api.post('/ml/retrain');
      await loadMl();
    } catch (err) {
      setError(err.response?.data?.error || 'Retraining failed.');
    } finally {
      setRetraining(false);
    }
  };

  const runProbe = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/ml/predict-test', probe);
      setProbeResult(res.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to run anomaly prediction.');
    }
  };

  if (loading && !data) return <LoadingState />;

  const online = Boolean(data?.health?.available);
  const details = data?.health?.details || {};
  const evaluation = details.evaluation || data?.metrics?.metrics?.evaluation || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">AI &amp; ML Anomaly Detection (Isolation Forest)</h1>
          <p className="text-xs text-slate-400">
            Python FastAPI microservice integration with Joblib persistence &amp; rule-based graceful fallback
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={loadMl} className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1E293B] border border-slate-700 text-xs text-slate-200">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh Health
          </button>
          {canRetrain && online && (
            <button
              onClick={handleRetrain}
              disabled={retraining}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#38BDF8] text-[#0B1120] text-xs font-semibold disabled:opacity-60"
            >
              <Bot className="w-4 h-4" /> {retraining ? 'Retraining...' : 'Retrain Synthetic Model'}
            </button>
          )}
        </div>
      </div>

      <ErrorBanner error={error} onDismiss={() => setError('')} />
      <DisclaimerBanner text={data?.disclaimer} />

      {/* ML Service Status Card */}
      <div className={`cmd-card p-4 border ${online ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-amber-500/40 bg-amber-500/5'}`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {online ? <CheckCircle2 className="w-6 h-6 text-[#22C55E]" /> : <ServerCrash className="w-6 h-6 text-[#F59E0B]" />}
            <div>
              <div className="font-semibold text-sm text-white">
                {online ? 'Python FastAPI Isolation Forest Microservice: ONLINE' : 'ML Microservice Unavailable — Java Rule-Based Fallback Active'}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                Endpoint: <span className="font-mono">{data?.health?.baseUrl}</span> · Model: <span className="font-mono">{details.modelVersion || 'Fallback'}</span>
              </div>
            </div>
          </div>
          {online && (
            <div className="flex gap-4 font-mono text-xs">
              <div><span className="text-slate-400">Training Samples:</span> <strong className="text-white">{details.trainingSamples}</strong></div>
              <div><span className="text-slate-400">Features:</span> <strong className="text-[#38BDF8]">{details.features?.length}</strong></div>
            </div>
          )}
        </div>
      </div>

      {/* Synthetic Model Evaluation Metrics */}
      {online && evaluation.accuracy !== undefined && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="cmd-card p-4 space-y-3">
            <h2 className="text-sm font-semibold text-white">Synthetic Test Scenario Evaluation</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-3 rounded-lg bg-[#0F172A] border border-slate-800">
                <div className="text-[11px] text-slate-400">Accuracy</div>
                <div className="text-xl font-bold font-mono text-[#22C55E] mt-1">{(evaluation.accuracy * 100).toFixed(1)}%</div>
              </div>
              <div className="p-3 rounded-lg bg-[#0F172A] border border-slate-800">
                <div className="text-[11px] text-slate-400">Precision</div>
                <div className="text-xl font-bold font-mono text-[#38BDF8] mt-1">{(evaluation.precision * 100).toFixed(1)}%</div>
              </div>
              <div className="p-3 rounded-lg bg-[#0F172A] border border-slate-800">
                <div className="text-[11px] text-slate-400">Recall</div>
                <div className="text-xl font-bold font-mono text-indigo-400 mt-1">{(evaluation.recall * 100).toFixed(1)}%</div>
              </div>
              <div className="p-3 rounded-lg bg-[#0F172A] border border-slate-800">
                <div className="text-[11px] text-slate-400">F1 Score</div>
                <div className="text-xl font-bold font-mono text-amber-300 mt-1">{(evaluation.f1Score * 100).toFixed(1)}%</div>
              </div>
            </div>
            <div className="text-[11px] text-slate-400">{evaluation.disclaimer}</div>
          </div>

          <div className="cmd-card p-4 space-y-2">
            <h2 className="text-sm font-semibold text-white">Scenario Detection Rates (Synthetic Test Set)</h2>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {Object.entries(evaluation.scenarioDetectionRatesPercent || {}).map(([name, pct]) => (
                <div key={name} className="flex items-center justify-between px-3 py-2 rounded bg-[#0F172A] border border-slate-800">
                  <span className="text-slate-300 truncate">{name}</span>
                  <span className="font-mono font-semibold text-[#22C55E]">{pct}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Interactive ML Inference Probe */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form onSubmit={runProbe} className="cmd-card p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Interactive Telemetry Anomaly Probe</h2>
            <button type="submit" className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#38BDF8] text-[#0B1120] font-semibold">
              <Play className="w-3.5 h-3.5" /> Run Prediction
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              ['trackTemperature', 'Track Temp (°C)'],
              ['vibration', 'Vibration (mm/s)'],
              ['alignmentDeviation', 'Alignment Dev (mm)'],
              ['trackConditionIndex', 'Track Condition (0-100)'],
              ['obstructionDetected', 'Obstruction (0 or 1)'],
              ['signalStatusScore', 'Signal Score (0-100)'],
              ['rainfall', 'Rainfall (mm/hr)'],
              ['humidity', 'Humidity (%)'],
              ['windSpeed', 'Wind Speed (km/h)'],
              ['infrastructureStress', 'Infra Stress (0-100)'],
            ].map(([k, label]) => (
              <div key={k}>
                <label className="block text-slate-400 mb-1">{label}</label>
                <input
                  type="number"
                  step="0.1"
                  value={probe[k]}
                  onChange={(e) => setProbe({ ...probe, [k]: Number(e.target.value) })}
                  className="cmd-input w-full"
                />
              </div>
            ))}
          </div>
        </form>

        <div className="cmd-card p-4 space-y-3 text-xs">
          <h2 className="text-sm font-semibold text-white">Model Inference Output</h2>
          {!probeResult ? (
            <div className="text-slate-400 py-12 text-center">
              Adjust sensor inputs on the left and click <strong>Run Prediction</strong> to inspect Isolation Forest anomaly scoring and statistical z-score deviations.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-lg bg-[#0F172A] border border-slate-800">
                <div>
                  <div className="text-slate-400">Classification</div>
                  <div className={`text-lg font-bold font-mono ${probeResult.isAnomalous ? 'text-[#EF4444]' : 'text-[#22C55E]'}`}>
                    {probeResult.classification}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-slate-400">Normalized Anomaly Score</div>
                  <div className="text-2xl font-bold font-mono text-[#38BDF8]">{probeResult.normalizedAnomalyScore} / 100</div>
                </div>
              </div>
              <div className="p-2.5 rounded bg-[#0F172A] border border-slate-800">
                <span className="text-slate-400">Recommended Category:</span>{' '}
                <span className="font-mono text-amber-300">{probeResult.recommendedInspectionCategory}</span>
              </div>
              <div>
                <div className="font-semibold text-slate-300 mb-1.5">Top Contributing Statistical Deviations (Z-Score)</div>
                <div className="space-y-1.5">
                  {(probeResult.contributingDeviations || []).map((d) => (
                    <div key={d.feature} className="flex items-center justify-between p-2 rounded bg-[#0F172A] border border-slate-800 font-mono">
                      <span className="font-sans text-slate-200">{d.label}</span>
                      <span>obs={d.observedValue} · μ={d.baselineMean} · <strong className="text-[#F97316]">z={d.zScore} ({d.direction})</strong></span>
                    </div>
                  ))}
                  {(!probeResult.contributingDeviations || probeResult.contributingDeviations.length === 0) && (
                    <div className="text-slate-400">{probeResult.summaryText}</div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recent ML Anomalies Table */}
      <div className="cmd-card p-4 overflow-x-auto">
        <h2 className="text-sm font-semibold text-white mb-3">Recent Anomalous Readings Flagged in Stream</h2>
        <table className="w-full text-left text-xs">
          <thead className="text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-2 pr-3">Time</th>
              <th className="py-2 pr-3">Asset</th>
              <th className="py-2 pr-3">Anomaly Score</th>
              <th className="py-2 pr-3">Category</th>
              <th className="py-2">Top Statistical Deviations</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {(data?.recentAnomalies || []).map((r) => (
              <tr key={r.id}>
                <td className="py-2 pr-3 font-mono text-slate-400">{new Date(r.recordedAt).toLocaleTimeString()}</td>
                <td className="py-2 pr-3 font-medium text-white">{r.assetName}</td>
                <td className="py-2 pr-3 font-mono text-[#EF4444] font-bold">{r.mlAnomalyScore?.toFixed(1)}</td>
                <td className="py-2 pr-3 font-mono text-[#38BDF8]">{r.mlInspectionCategory}</td>
                <td className="py-2 text-slate-300">{r.mlTopDeviations}</td>
              </tr>
            ))}
            {(!data?.recentAnomalies || data.recentAnomalies.length === 0) && (
              <tr><td colSpan={5} className="py-6 text-center text-slate-500">No anomalies flagged in recent telemetry window.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
