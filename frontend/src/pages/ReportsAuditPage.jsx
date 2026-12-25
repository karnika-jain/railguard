import React, { useEffect, useState } from 'react';
import { Download, FileJson, FileSpreadsheet, Printer } from 'lucide-react';
import api from '../api/client';
import { ErrorBanner, LoadingState, RiskBadge } from '../components/StatusUI';

export default function ReportsAuditPage() {
  const [report, setReport] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReports = async () => {
    try {
      const [rRes, aRes] = await Promise.all([api.get('/reports/summary'), api.get('/audit-logs?limit=80')]);
      setReport(rRes.data);
      setAuditLogs(aRes.data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load reports and audit logs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const downloadCsv = async () => {
    try {
      const res = await api.get('/reports/export/assets.csv', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `railguard-assets-report-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setError('Failed to download CSV report.');
    }
  };

  const downloadJson = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify({ report, auditLogs }, null, 2)], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `railguard-command-report-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  if (loading && !report) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Reports, Analytics &amp; Audit Trail</h1>
          <p className="text-xs text-slate-400">
            Executive railway infrastructure summaries, CSV/JSON exports &amp; immutable operational audit logs
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={downloadCsv} className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#38BDF8] text-[#0B1120] text-xs font-semibold">
            <FileSpreadsheet className="w-4 h-4" /> Export Assets CSV
          </button>
          <button onClick={downloadJson} className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1E293B] border border-slate-700 text-xs text-slate-200">
            <FileJson className="w-4 h-4 text-[#38BDF8]" /> Export JSON Bundle
          </button>
          <button onClick={() => window.print()} className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1E293B] border border-slate-700 text-xs text-slate-200">
            <Printer className="w-4 h-4" /> Print Briefing
          </button>
        </div>
      </div>

      <ErrorBanner error={error} onDismiss={() => setError('')} />

      {/* Executive Summary KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="cmd-card p-4">
          <div className="text-xs text-slate-400">Monitored Assets</div>
          <div className="text-2xl font-bold font-mono text-white mt-1">{report?.assetCount}</div>
        </div>
        <div className="cmd-card p-4">
          <div className="text-xs text-slate-400">Avg Health / Risk</div>
          <div className="text-2xl font-bold font-mono text-[#22C55E] mt-1">
            {report?.avgHealthScore}% <span className="text-sm text-[#F59E0B]">/ {report?.avgRiskScore}</span>
          </div>
        </div>
        <div className="cmd-card p-4">
          <div className="text-xs text-slate-400">Incidents (Resolved / Total)</div>
          <div className="text-2xl font-bold font-mono text-[#38BDF8] mt-1">
            {report?.resolvedIncidents} / {report?.totalIncidents}
          </div>
        </div>
        <div className="cmd-card p-4">
          <div className="text-xs text-slate-400">Maintenance (Done / Total)</div>
          <div className="text-2xl font-bold font-mono text-emerald-400 mt-1">
            {report?.completedMaintenanceTasks} / {report?.totalMaintenanceTasks}
          </div>
        </div>
      </div>

      {/* Asset Risk & Health Report Table */}
      <div className="cmd-card p-4 overflow-x-auto">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-white">Infrastructure Condition Summary Table</h2>
          <span className="text-[11px] font-mono text-slate-400">Snapshot: {new Date(report?.generatedAt).toLocaleString()}</span>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-2 pr-3">ID</th>
              <th className="py-2 pr-3">Asset</th>
              <th className="py-2 pr-3">Section</th>
              <th className="py-2 pr-3">Health</th>
              <th className="py-2 pr-3">Risk</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {(report?.assets || []).map((a) => (
              <tr key={a.id}>
                <td className="py-2 pr-3 font-mono text-[#38BDF8]">{a.id}</td>
                <td className="py-2 pr-3 text-white font-medium">{a.name}</td>
                <td className="py-2 pr-3 text-slate-400">{a.sectionName}</td>
                <td className="py-2 pr-3 font-mono text-[#22C55E]">{a.healthScore?.toFixed(1)}% ({a.healthCategory})</td>
                <td className="py-2 pr-3"><RiskBadge level={a.riskLevel} /> <span className="font-mono ml-1">{a.riskScore?.toFixed(1)}</span></td>
                <td className="py-2 font-mono text-slate-300">{a.operationalStatus}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Audit Log Trail */}
      <div className="cmd-card p-4 overflow-x-auto">
        <h2 className="text-sm font-semibold text-white mb-3">System Audit &amp; Command Activity Log</h2>
        <table className="w-full text-left text-xs">
          <thead className="text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-2 pr-3">Timestamp</th>
              <th className="py-2 pr-3">Actor</th>
              <th className="py-2 pr-3">Module</th>
              <th className="py-2 pr-3">Action</th>
              <th className="py-2">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {auditLogs.map((log) => (
              <tr key={log.id}>
                <td className="py-2 pr-3 font-mono text-slate-400 whitespace-nowrap">{new Date(log.createdAt).toLocaleString()}</td>
                <td className="py-2 pr-3 text-slate-200">{log.actor}</td>
                <td className="py-2 pr-3 font-mono text-[#38BDF8]">{log.module}</td>
                <td className="py-2 pr-3 font-mono text-amber-300">{log.actionType}</td>
                <td className="py-2 text-slate-300">{log.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
