import React from 'react';
import { AlertTriangle, Info, Loader2, X } from 'lucide-react';

export const RISK_COLORS = {
  LOW: { bg: 'bg-emerald-500/15', text: 'text-[#22C55E]', border: 'border-emerald-500/30', hex: '#22C55E' },
  MEDIUM: { bg: 'bg-amber-500/15', text: 'text-[#F59E0B]', border: 'border-amber-500/30', hex: '#F59E0B' },
  HIGH: { bg: 'bg-orange-500/15', text: 'text-[#F97316]', border: 'border-orange-500/30', hex: '#F97316' },
  CRITICAL: { bg: 'bg-red-500/15', text: 'text-[#EF4444]', border: 'border-red-500/30', hex: '#EF4444' },
};

export const HEALTH_COLORS = {
  EXCELLENT: 'bg-emerald-500/15 text-[#22C55E] border-emerald-500/30',
  GOOD: 'bg-sky-500/15 text-[#38BDF8] border-sky-500/30',
  MODERATE: 'bg-amber-500/15 text-[#F59E0B] border-amber-500/30',
  POOR: 'bg-orange-500/15 text-[#F97316] border-orange-500/30',
  CRITICAL: 'bg-red-500/15 text-[#EF4444] border-red-500/30',
};

export const SEVERITY_COLORS = {
  INFORMATIONAL: 'bg-sky-500/15 text-[#38BDF8] border-sky-500/30',
  WARNING: 'bg-amber-500/15 text-[#F59E0B] border-amber-500/30',
  HIGH: 'bg-orange-500/15 text-[#F97316] border-orange-500/30',
  CRITICAL: 'bg-red-500/15 text-[#EF4444] border-red-500/30',
};

export function RiskBadge({ level }) {
  const style = RISK_COLORS[level] || RISK_COLORS.LOW;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold border ${style.bg} ${style.text} ${style.border}`}>
      {level}
    </span>
  );
}

export function HealthBadge({ category }) {
  const cls = HEALTH_COLORS[category] || HEALTH_COLORS.GOOD;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold border ${cls}`}>
      {category}
    </span>
  );
}

export function SeverityBadge({ severity }) {
  const cls = SEVERITY_COLORS[severity] || SEVERITY_COLORS.INFORMATIONAL;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold border ${cls}`}>
      {severity}
    </span>
  );
}

export function LoadingState({ message = 'Loading command telemetry...' }) {
  return (
    <div className="flex items-center justify-center py-16 text-slate-400 gap-3">
      <Loader2 className="w-5 h-5 animate-spin text-[#38BDF8]" />
      <span className="text-sm">{message}</span>
    </div>
  );
}

export function EmptyState({ icon: Icon = Info, title, description, action }) {
  return (
    <div className="cmd-card p-8 text-center flex flex-col items-center justify-center gap-2">
      <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-slate-400">
        <Icon className="w-5 h-5" />
      </div>
      <h4 className="text-sm font-semibold text-slate-200">{title}</h4>
      {description && <p className="text-xs text-slate-400 max-w-md">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ error, onDismiss }) {
  if (!error) return null;
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
      <div className="flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-[#EF4444] shrink-0" />
        <span>{error}</span>
      </div>
      {onDismiss && (
        <button onClick={onDismiss} className="text-red-300 hover:text-white">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

export function DisclaimerBanner({ text }) {
  return (
    <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg bg-sky-500/10 border border-sky-500/25 text-xs text-sky-200">
      <Info className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
      <span>{text}</span>
    </div>
  );
}

export function Modal({ open, title, onClose, children, maxWidth = 'max-w-2xl' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className={`w-full ${maxWidth} bg-[#111827] border border-slate-700/70 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]`}>
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
          <h3 className="text-base font-semibold text-[#F8FAFC]">{title}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function formatTimeAgo(iso) {
  if (!iso) return '—';
  const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return new Date(iso).toLocaleDateString();
}
