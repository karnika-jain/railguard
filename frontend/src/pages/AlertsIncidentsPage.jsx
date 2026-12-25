import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, Plus, Search, ShieldAlert } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { EmptyState, ErrorBanner, LoadingState, Modal, SeverityBadge, formatTimeAgo } from '../components/StatusUI';

export default function AlertsIncidentsPage() {
  const { user } = useAuth();
  const canOperate = user?.role !== 'VIEWER';
  const canCreateIncident = user?.role === 'ADMIN' || user?.role === 'SAFETY_ENGINEER';

  const [tab, setTab] = useState('alerts');
  const [alerts, setAlerts] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');

  const [incModalOpen, setIncModalOpen] = useState(false);
  const [incForm, setIncForm] = useState({ title: '', assetId: '', severity: 'HIGH', assignedInvestigator: 'Priya Nair', description: '' });

  const [editInc, setEditInc] = useState(null);

  const loadAll = async () => {
    try {
      const [alRes, inRes, asRes] = await Promise.all([
        api.get('/alerts', { params: { search: search || undefined, status: tab === 'alerts' && statusFilter ? statusFilter : undefined, severity: severityFilter || undefined } }),
        api.get('/incidents', { params: { search: search || undefined, status: tab === 'incidents' && statusFilter ? statusFilter : undefined, severity: severityFilter || undefined } }),
        api.get('/assets'),
      ]);
      setAlerts(alRes.data);
      setIncidents(inRes.data);
      setAssets(asRes.data);
      if (!incForm.assetId && asRes.data?.length) {
        setIncForm((p) => ({ ...p, assetId: asRes.data[0].id }));
      }
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load alerts & incidents.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [tab, search, statusFilter, severityFilter]);

  const ackAlert = async (id) => {
    try {
      await api.post(`/alerts/${id}/acknowledge`);
      loadAll();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to acknowledge alert.');
    }
  };

  const resolveAlert = async (id) => {
    try {
      await api.post(`/alerts/${id}/resolve`);
      loadAll();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to resolve alert.');
    }
  };

  const escalateAlert = async (id) => {
    try {
      await api.post(`/alerts/${id}/escalate`);
      setTab('incidents');
      setStatusFilter('');
      loadAll();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to escalate alert.');
    }
  };

  const createIncident = async (e) => {
    e.preventDefault();
    try {
      await api.post('/incidents', incForm);
      setIncModalOpen(false);
      setIncForm({ title: '', assetId: assets[0]?.id || '', severity: 'HIGH', assignedInvestigator: 'Priya Nair', description: '' });
      setTab('incidents');
      loadAll();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not create incident.');
    }
  };

  const updateIncident = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/incidents/${editInc.id}`, {
        status: editInc.status,
        assignedInvestigator: editInc.assignedInvestigator,
        investigationNotes: editInc.investigationNotes,
        resolutionNotes: editInc.resolutionNotes,
      });
      setEditInc(null);
      loadAll();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update incident.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Alerts &amp; Incident Management</h1>
          <p className="text-xs text-slate-400">
            Automated threshold alerts with deduplication, acknowledgment, escalation &amp; incident investigation workflow
          </p>
        </div>
        {canCreateIncident && (
          <button
            onClick={() => setIncModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#38BDF8] text-[#0B1120] text-xs font-semibold"
          >
            <Plus className="w-4 h-4" /> Open New Incident
          </button>
        )}
      </div>

      <ErrorBanner error={error} onDismiss={() => setError('')} />

      {/* Tabs & Filters */}
      <div className="cmd-card p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex gap-2">
            <button
              onClick={() => { setTab('alerts'); setStatusFilter(''); }}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                tab === 'alerts' ? 'bg-[#38BDF8] text-[#0B1120]' : 'bg-slate-800 text-slate-300'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" /> Alerts ({alerts.length})
            </button>
            <button
              onClick={() => { setTab('incidents'); setStatusFilter(''); }}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                tab === 'incidents' ? 'bg-[#38BDF8] text-[#0B1120]' : 'bg-slate-800 text-slate-300'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" /> Incidents ({incidents.length})
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search..." className="cmd-input pl-8 text-xs" />
            </div>
            <select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)} className="cmd-input text-xs">
              <option value="">All Severities</option>
              <option value="INFORMATIONAL">INFORMATIONAL</option>
              <option value="WARNING">WARNING</option>
              <option value="HIGH">HIGH</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="cmd-input text-xs">
              <option value="">All Statuses</option>
              {tab === 'alerts' ? (
                <>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="ACKNOWLEDGED">ACKNOWLEDGED</option>
                  <option value="RESOLVED">RESOLVED</option>
                </>
              ) : (
                <>
                  <option value="OPEN">OPEN</option>
                  <option value="UNDER_INVESTIGATION">UNDER_INVESTIGATION</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="RESOLVED">RESOLVED</option>
                </>
              )}
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingState />
        ) : tab === 'alerts' ? (
          alerts.length === 0 ? (
            <EmptyState title="No matching alerts" description="All corridor thresholds are currently clear for this filter." />
          ) : (
            <div className="space-y-2.5">
              {alerts.map((a) => (
                <div key={a.id} className="p-3.5 rounded-lg bg-[#0F172A] border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[#38BDF8]">{a.id}</span>
                      <SeverityBadge severity={a.severity} />
                      <span className="px-2 py-0.5 rounded bg-slate-800 font-mono text-slate-300">{a.status}</span>
                      <span className="text-slate-500 font-mono">{formatTimeAgo(a.createdAt)}</span>
                      <span className="text-slate-400">Risk: <strong className="font-mono text-white">{a.riskScore?.toFixed(1)}</strong></span>
                    </div>
                    <div className="font-semibold text-white text-sm">{a.assetName} — {a.triggeringSensor}</div>
                    <div className="text-slate-300">{a.description}</div>
                    <div className="text-[#38BDF8]">Recommended: {a.recommendedAction}</div>
                  </div>
                  {canOperate && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {a.status === 'ACTIVE' && (
                        <button onClick={() => ackAlert(a.id)} className="px-2.5 py-1.5 rounded bg-amber-500/15 text-[#F59E0B] border border-amber-500/30 font-medium flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> Acknowledge
                        </button>
                      )}
                      {a.status !== 'RESOLVED' && (
                        <button onClick={() => resolveAlert(a.id)} className="px-2.5 py-1.5 rounded bg-emerald-500/15 text-[#22C55E] border border-emerald-500/30 font-medium flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Resolve
                        </button>
                      )}
                      {canCreateIncident && !a.incidentId && (
                        <button onClick={() => escalateAlert(a.id)} className="px-2.5 py-1.5 rounded bg-red-500/15 text-[#EF4444] border border-red-500/30 font-medium">
                          Escalate to Incident
                        </button>
                      )}
                      {a.incidentId && (
                        <span className="font-mono text-slate-400">Linked: {a.incidentId}</span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )
        ) : incidents.length === 0 ? (
          <EmptyState title="No incidents found" description="Open incidents or escalated alerts will appear here." />
        ) : (
          <div className="space-y-3">
            {incidents.map((inc) => (
              <div key={inc.id} className="p-4 rounded-lg bg-[#0F172A] border border-slate-800 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[#38BDF8] font-semibold">{inc.id}</span>
                    <SeverityBadge severity={inc.severity} />
                    <span className="px-2 py-0.5 rounded bg-slate-800 font-mono text-white">{inc.status}</span>
                    <span className="text-slate-400">Investigator: <strong className="text-slate-200">{inc.assignedInvestigator}</strong></span>
                  </div>
                  {canOperate && (
                    <button onClick={() => setEditInc({ ...inc })} className="px-3 py-1 rounded bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30 font-medium">
                      Investigate / Update
                    </button>
                  )}
                </div>
                <div className="text-sm font-semibold text-white">{inc.title}</div>
                <div className="text-slate-300">{inc.description}</div>
                {inc.investigationNotes && <div className="text-slate-400"><strong>Investigation:</strong> {inc.investigationNotes}</div>}
                {inc.resolutionNotes && <div className="text-[#22C55E]"><strong>Resolution:</strong> {inc.resolutionNotes}</div>}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Incident Modal */}
      <Modal open={incModalOpen} title="Open Railway Safety Incident" onClose={() => setIncModalOpen(false)}>
        <form onSubmit={createIncident} className="space-y-3 text-xs">
          <div>
            <label className="block text-slate-300 mb-1">Incident Title</label>
            <input required value={incForm.title} onChange={(e) => setIncForm({ ...incForm, title: e.target.value })} className="cmd-input w-full" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Affected Asset</label>
              <select value={incForm.assetId} onChange={(e) => setIncForm({ ...incForm, assetId: e.target.value })} className="cmd-input w-full">
                {assets.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Severity</label>
              <select value={incForm.severity} onChange={(e) => setIncForm({ ...incForm, severity: e.target.value })} className="cmd-input w-full">
                <option value="WARNING">WARNING</option>
                <option value="HIGH">HIGH</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-slate-300 mb-1">Assigned Investigator</label>
            <input value={incForm.assignedInvestigator} onChange={(e) => setIncForm({ ...incForm, assignedInvestigator: e.target.value })} className="cmd-input w-full" />
          </div>
          <div>
            <label className="block text-slate-300 mb-1">Description</label>
            <textarea required rows={3} value={incForm.description} onChange={(e) => setIncForm({ ...incForm, description: e.target.value })} className="cmd-input w-full" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setIncModalOpen(false)} className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#38BDF8] text-[#0B1120] font-semibold">Create Incident</button>
          </div>
        </form>
      </Modal>

      {/* Update Incident Modal */}
      <Modal open={Boolean(editInc)} title={`Manage Incident · ${editInc?.id || ''}`} onClose={() => setEditInc(null)}>
        {editInc && (
          <form onSubmit={updateIncident} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-300 mb-1">Status Workflow</label>
                <select value={editInc.status} onChange={(e) => setEditInc({ ...editInc, status: e.target.value })} className="cmd-input w-full">
                  <option value="OPEN">OPEN</option>
                  <option value="UNDER_INVESTIGATION">UNDER_INVESTIGATION</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="RESOLVED">RESOLVED</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-300 mb-1">Assigned Investigator</label>
                <input value={editInc.assignedInvestigator || ''} onChange={(e) => setEditInc({ ...editInc, assignedInvestigator: e.target.value })} className="cmd-input w-full" />
              </div>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Investigation Notes</label>
              <textarea rows={3} value={editInc.investigationNotes || ''} onChange={(e) => setEditInc({ ...editInc, investigationNotes: e.target.value })} className="cmd-input w-full" />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Resolution Notes</label>
              <textarea rows={2} value={editInc.resolutionNotes || ''} onChange={(e) => setEditInc({ ...editInc, resolutionNotes: e.target.value })} className="cmd-input w-full" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditInc(null)} className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#38BDF8] text-[#0B1120] font-semibold">Save Update</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
