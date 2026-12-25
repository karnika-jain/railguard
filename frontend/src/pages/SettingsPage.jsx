import React, { useEffect, useState } from 'react';
import { Database, Save, Settings, Shield, Users } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { ErrorBanner, LoadingState } from '../components/StatusUI';

const ROLES = ['ADMIN', 'SAFETY_ENGINEER', 'TECHNICIAN', 'VIEWER'];

export default function SettingsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const canConfigure = user?.role === 'ADMIN' || user?.role === 'SAFETY_ENGINEER';

  const [cfgData, setCfgData] = useState(null);
  const [users, setUsers] = useState([]);
  const [intervalMs, setIntervalMs] = useState(4000);
  const [mlEnabled, setMlEnabled] = useState(true);
  const [savedMsg, setSavedMsg] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSettings = async () => {
    try {
      const cfgRes = await api.get('/config');
      setCfgData(cfgRes.data);
      setIntervalMs(cfgRes.data.config.simulationIntervalMs);
      setMlEnabled(cfgRes.data.config.mlIntegrationEnabled);

      if (isAdmin) {
        const uRes = await api.get('/users');
        setUsers(uRes.data);
      }
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load configuration.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const saveConfig = async (e) => {
    e.preventDefault();
    try {
      await api.put('/config', { simulationIntervalMs: intervalMs, mlIntegrationEnabled: mlEnabled });
      setSavedMsg('System configuration saved.');
      setTimeout(() => setSavedMsg(''), 3000);
      loadSettings();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not save settings.');
    }
  };

  const updateUserRole = async (id, role, active) => {
    try {
      await api.patch(`/users/${id}`, { role, active });
      loadSettings();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update user.');
    }
  };

  if (loading && !cfgData) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">System Configuration &amp; Access Control</h1>
        <p className="text-xs text-slate-400">
          Platform telemetry parameters, ML service integration, persistent database status &amp; RBAC management
        </p>
      </div>

      <ErrorBanner error={error} onDismiss={() => setError('')} />
      {savedMsg && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-[#22C55E] text-xs font-medium">
          {savedMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Simulation & ML Config */}
        <form onSubmit={saveConfig} className="cmd-card p-5 space-y-4 text-xs">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-[#38BDF8]" />
            <h2 className="text-sm font-semibold text-white">Telemetry &amp; ML Integration</h2>
          </div>

          <div>
            <div className="flex justify-between text-slate-300 mb-1">
              <span>Backend Simulation Tick Interval</span>
              <span className="font-mono text-[#38BDF8]">{intervalMs} ms ({(intervalMs / 1000).toFixed(1)}s)</span>
            </div>
            <input
              type="range"
              min="3000"
              max="5000"
              step="500"
              disabled={!canConfigure}
              value={intervalMs}
              onChange={(e) => setIntervalMs(Number(e.target.value))}
              className="w-full accent-[#38BDF8]"
            />
          </div>

          <label className="flex items-center justify-between p-3 rounded-lg bg-[#0F172A] border border-slate-800 cursor-pointer">
            <div>
              <div className="font-medium text-white">Enable Python FastAPI ML Scoring</div>
              <div className="text-slate-400">When disabled or unreachable, backend automatically uses rule-based fallback.</div>
            </div>
            <input
              type="checkbox"
              disabled={!canConfigure}
              checked={mlEnabled}
              onChange={(e) => setMlEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#38BDF8]"
            />
          </label>

          {canConfigure && (
            <button type="submit" className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#38BDF8] text-[#0B1120] font-semibold">
              <Save className="w-3.5 h-3.5" /> Save Configuration
            </button>
          )}
        </form>

        {/* Database & Security Info */}
        <div className="cmd-card p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#22C55E]" />
            <h2 className="text-sm font-semibold text-white">Persistence &amp; Runtime Architecture</h2>
          </div>
          <div className="space-y-2">
            <div className="p-3 rounded-lg bg-[#0F172A] border border-slate-800 flex justify-between">
              <span className="text-slate-400">Active Database Mode</span>
              <span className="font-mono text-[#22C55E] font-semibold">{cfgData?.databaseMode}</span>
            </div>
            <div className="p-3 rounded-lg bg-[#0F172A] border border-slate-800 flex justify-between">
              <span className="text-slate-400">MySQL Support</span>
              <span className="font-mono text-[#38BDF8]">Configurable (--spring.profiles.active=mysql)</span>
            </div>
            <div className="p-3 rounded-lg bg-[#0F172A] border border-slate-800 flex justify-between">
              <span className="text-slate-400">ML Microservice State</span>
              <span className="font-mono text-white">{cfgData?.mlService?.status}</span>
            </div>
            <div className="p-3 rounded-lg bg-[#0F172A] border border-slate-800 flex justify-between">
              <span className="text-slate-400">Authenticated Operator</span>
              <span className="font-mono text-[#38BDF8]">{user?.email} ({user?.role})</span>
            </div>
          </div>
        </div>
      </div>

      {/* Admin User Role Management */}
      <div className="cmd-card p-5">
        <div className="flex items-center gap-2 mb-3">
          {isAdmin ? <Users className="w-4 h-4 text-[#38BDF8]" /> : <Shield className="w-4 h-4 text-slate-400" />}
          <h2 className="text-sm font-semibold text-white">Role-Based Access Control (RBAC)</h2>
        </div>

        {!isAdmin ? (
          <div className="text-xs text-slate-400">
            User directory and role assignment are restricted to <strong className="text-white">ADMIN</strong> accounts.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Department</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2">Active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-3 font-medium text-white">{u.fullName}</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-300">{u.email}</td>
                    <td className="py-2.5 pr-3 text-slate-400">{u.department}</td>
                    <td className="py-2.5 pr-3">
                      <select
                        value={u.role}
                        onChange={(e) => updateUserRole(u.id, e.target.value, u.active)}
                        className="cmd-input py-1 text-xs"
                      >
                        {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </td>
                    <td className="py-2.5">
                      <input
                        type="checkbox"
                        checked={u.active}
                        onChange={(e) => updateUserRole(u.id, u.role, e.target.checked)}
                        className="w-4 h-4 accent-[#22C55E]"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
