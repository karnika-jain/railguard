import React, { useState } from 'react';
import { RISK_COLORS } from './StatusUI';

const CORRIDOR_PATHS = [
  { id: 'SEC-NORTH', label: 'NAC-01 Northern Alpine', d: 'M 75 95 L 620 95 L 640 120', color: '#38BDF8' },
  { id: 'SEC-EAST', label: 'EHSL-04 Eastern High-Speed', d: 'M 560 95 L 640 120 L 860 120 L 860 250', color: '#818CF8' },
  { id: 'SEC-METRO', label: 'MCV-02 Metro Central Viaduct', d: 'M 140 215 L 860 215', color: '#2DD4BF' },
  { id: 'SEC-COAST', label: 'CFL-03 Coastal Freight', d: 'M 120 345 L 790 345', color: '#60A5FA' },
  { id: 'SEC-SOUTH', label: 'SJY-05 Southern Junction', d: 'M 180 460 L 760 460', color: '#A78BFA' },
  // Interconnects
  { id: 'LINK-1', d: 'M 220 215 L 170 345', color: '#475569' },
  { id: 'LINK-2', d: 'M 410 215 L 410 95', color: '#475569' },
  { id: 'LINK-3', d: 'M 470 345 L 470 460', color: '#475569' },
];

export default function NetworkMap({ assets = [], onSelectAsset, compact = false }) {
  const [hovered, setHovered] = useState(null);

  return (
    <div className="relative w-full bg-[#090E1A] rounded-lg border border-slate-800/80 overflow-hidden">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-800/80 text-xs text-slate-400">
        <span className="font-medium text-slate-300">Schematic Railway Corridor Topology (Demo Network)</span>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#22C55E]" /> Low</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" /> Medium</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#F97316]" /> High</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#EF4444]" /> Critical</span>
        </div>
      </div>

      <svg
        viewBox="0 0 940 520"
        className={`w-full ${compact ? 'h-64' : 'h-[400px]'} select-none`}
      >
        <defs>
          <pattern id="rail-grid" width="30" height="30" patternUnits="userSpaceOnUse">
            <path d="M 30 0 L 0 0 0 30" fill="none" stroke="rgba(148,163,184,0.06)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="940" height="520" fill="url(#rail-grid)" />

        {/* Corridor lines */}
        {CORRIDOR_PATHS.map((line) => (
          <g key={line.id}>
            <path
              d={line.d}
              fill="none"
              stroke={line.color}
              strokeOpacity={line.label ? 0.45 : 0.35}
              strokeWidth={line.label ? 5 : 2.5}
              strokeDasharray={line.label ? undefined : '5 5'}
              strokeLinecap="round"
            />
          </g>
        ))}

        {/* Corridor labels */}
        <text x="80" y="72" fill="#94A3B8" fontSize="11" fontWeight="600">NAC-01 · NORTHERN ALPINE CORRIDOR</text>
        <text x="640" y="72" fill="#94A3B8" fontSize="11" fontWeight="600">EHSL-04 · EASTERN HIGH-SPEED LINK</text>
        <text x="145" y="192" fill="#94A3B8" fontSize="11" fontWeight="600">MCV-02 · METRO CENTRAL VIADUCT</text>
        <text x="125" y="322" fill="#94A3B8" fontSize="11" fontWeight="600">CFL-03 · COASTAL FREIGHT LINK</text>
        <text x="185" y="437" fill="#94A3B8" fontSize="11" fontWeight="600">SJY-05 · SOUTHERN JUNCTION YARD</text>

        {/* Asset nodes */}
        {assets.map((asset) => {
          const x = asset.mapX || 450;
          const y = asset.mapY || 250;
          const color = (RISK_COLORS[asset.riskLevel] || RISK_COLORS.LOW).hex;
          const isHot = asset.riskLevel === 'CRITICAL' || asset.riskLevel === 'HIGH';
          const shortTag = asset.category?.slice(0, 3) || 'AST';

          return (
            <g
              key={asset.id}
              transform={`translate(${x}, ${y})`}
              className="cursor-pointer"
              onMouseEnter={() => setHovered(asset)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => onSelectAsset && onSelectAsset(asset)}
            >
              {isHot && (
                <circle r="19" fill={color} fillOpacity="0.18">
                  <animate attributeName="r" values="13;22;13" dur="1.8s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.6;0.1;0.6" dur="1.8s" repeatCount="indefinite" />
                </circle>
              )}
              <circle r="13" fill="#0F172A" stroke={color} strokeWidth="3" />
              <text
                y="3.5"
                textAnchor="middle"
                fill="#F8FAFC"
                fontSize="7.5"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {shortTag}
              </text>
              <text y="26" textAnchor="middle" fill="#CBD5E1" fontSize="9.5" fontWeight="500">
                {asset.name.length > 20 ? asset.name.slice(0, 18) + '…' : asset.name}
              </text>
            </g>
          );
        })}
      </svg>

      {hovered && (
        <div className="absolute bottom-3 right-3 bg-[#111827]/95 border border-slate-700 rounded-lg px-3.5 py-2.5 text-xs shadow-xl pointer-events-none max-w-xs">
          <div className="flex items-center justify-between gap-4">
            <span className="font-semibold text-white">{hovered.name}</span>
            <span className="font-mono text-[#38BDF8]">{hovered.id}</span>
          </div>
          <div className="text-slate-400 mt-0.5">{hovered.category} · {hovered.sectionName}</div>
          <div className="flex items-center gap-4 mt-1.5 font-mono">
            <span>Health: <strong className="text-[#22C55E]">{hovered.healthScore?.toFixed(1)}%</strong></span>
            <span>Risk: <strong style={{ color: (RISK_COLORS[hovered.riskLevel] || RISK_COLORS.LOW).hex }}>{hovered.riskScore?.toFixed(1)} ({hovered.riskLevel})</strong></span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Click node to inspect full telemetry</div>
        </div>
      )}
    </div>
  );
}
