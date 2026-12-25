import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Edit3, Eye, Plus, Search, Trash2 } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import NetworkMap from '../components/NetworkMap';
import { EmptyState, ErrorBanner, HealthBadge, LoadingState, Modal, RiskBadge } from '../components/StatusUI';

const CATEGORIES = ['TRACK', 'STATION', 'BRIDGE', 'TUNNEL', 'SIGNAL', 'LEVEL_CROSSING', 'TRAIN'];
const OP_STATUSES = ['OPERATIONAL', 'CAUTION', 'RESTRICTED', 'MAINTENANCE', 'OFFLINE'];

export default function NetworkAssetsPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const canEdit = user?.role === 'ADMIN' || user?.role === 'SAFETY_ENGINEER';

  const [assets, setAssets] = useState([]);
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [riskFilter, setRiskFilter] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState(null);
  const [form, setForm] = useState({
    name: '',
    category: 'TRACK',
    sectionId: 'SEC-NORTH',
    location: '',
    kilometerPost: 15,
    mapX: 450,
    mapY: 220,
    operationalStatus: 'OPERATIONAL',
    specifications: '',
  });

  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailData, setDetailData] = useState(null);

  const loadData = async () => {
    try {
      const [aRes, sRes] = await Promise.all([
        api.get('/assets', {
          params: {
            search: search || undefined,
            category: categoryFilter || undefined,
            sectionId: sectionFilter || undefined,
            riskLevel: riskFilter || undefined,
          },
        }),
        api.get('/network/sections'),
      ]);
      setAssets(aRes.data);
      setSections(sRes.data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load railway network assets.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [search, categoryFilter, sectionFilter, riskFilter]);

  useEffect(() => {
    const targetId = searchParams.get('asset');
    if (targetId) {
      openAssetDetail(targetId);
    }
  }, [searchParams]);

  const openAssetDetail = async (id) => {
    try {
      const res = await api.get(`/assets/${id}`);
      setDetailData(res.data);
      setDetailModalOpen(true);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not load asset details.');
    }
  };

  const openCreateModal = () => {
    setEditingAsset(null);
    setForm({
      name: '',
      category: 'TRACK',
      sectionId: sections[0]?.id || 'SEC-NORTH',
      location: '',
      kilometerPost: 15,
      mapX: 450,
      mapY: 215,
      operationalStatus: 'OPERATIONAL',
      specifications: '',
    });
    setFormOpen(true);
  };

  const openEditModal = (a) => {
    setEditingAsset(a);
    setForm({
      name: a.name,
      category: a.category,
      sectionId: a.sectionId,
      location: a.location,
      kilometerPost: a.kilometerPost,
      mapX: a.mapX,
      mapY: a.mapY,
      operationalStatus: a.operationalStatus,
      specifications: a.specifications || '',
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editingAsset) {
        await api.put(`/assets/${editingAsset.id}`, form);
      } else {
        await api.post('/assets', form);
      }
      setFormOpen(false);
      loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save asset.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm(`Delete railway asset ${id}?`)) return;
    try {
      await api.delete(`/assets/${id}`);
      loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to delete asset.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Railway Network &amp; Asset Management</h1>
          <p className="text-xs text-slate-400">
            Interactive corridor map, railway sections, asset inventory &amp; full telemetry inspection
          </p>
        </div>
        {canEdit && (
          <button
            onClick={openCreateModal}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#38BDF8] hover:bg-sky-400 text-[#0B1120] font-semibold text-xs"
          >
            <Plus className="w-4 h-4" /> Add Railway Asset
          </button>
        )}
      </div>

      <ErrorBanner error={error} onDismiss={() => setError('')} />

      {/* Railway Sections Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {sections.map((sec) => (
          <div
            key={sec.id}
            onClick={() => setSectionFilter(sectionFilter === sec.id ? '' : sec.id)}
            className={`cmd-card p-3.5 cursor-pointer transition border ${
              sectionFilter === sec.id ? 'border-[#38BDF8] bg-sky-500/10' : 'hover:border-slate-600'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-mono text-[#38BDF8]">
              <span>{sec.corridorCode}</span>
              <span>{sec.lengthKm} km</span>
            </div>
            <div className="font-semibold text-sm text-white mt-1 truncate">{sec.name}</div>
            <div className="flex items-center justify-between text-xs text-slate-400 mt-2">
              <span>{sec.assetCount} assets</span>
              <span className="font-mono text-[#22C55E]">{sec.avgHealthScore}% health</span>
            </div>
          </div>
        ))}
      </div>

      {/* Schematic Map */}
      <div className="cmd-card p-4">
        <NetworkMap assets={assets} onSelectAsset={(a) => openAssetDetail(a.id)} />
      </div>

      {/* Filters & Search */}
      <div className="cmd-card p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, name, location..."
              className="cmd-input w-full pl-9"
            />
          </div>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="cmd-input">
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={sectionFilter} onChange={(e) => setSectionFilter(e.target.value)} className="cmd-input">
            <option value="">All Sections</option>
            {sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)} className="cmd-input">
            <option value="">All Risk Levels</option>
            <option value="LOW">LOW</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HIGH">HIGH</option>
            <option value="CRITICAL">CRITICAL</option>
          </select>
        </div>

        {loading ? (
          <LoadingState />
        ) : assets.length === 0 ? (
          <EmptyState title="No matching assets" description="Adjust your search or filter criteria." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2.5 pr-3">ID</th>
                  <th className="py-2.5 pr-3">Name</th>
                  <th className="py-2.5 pr-3">Category</th>
                  <th className="py-2.5 pr-3">Section</th>
                  <th className="py-2.5 pr-3">Location</th>
                  <th className="py-2.5 pr-3">Health</th>
                  <th className="py-2.5 pr-3">Risk</th>
                  <th className="py-2.5 pr-3">Last Inspection</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {assets.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-800/40">
                    <td className="py-2.5 pr-3 font-mono text-[#38BDF8]">{a.id}</td>
                    <td className="py-2.5 pr-3 font-medium text-white">{a.name}</td>
                    <td className="py-2.5 pr-3 text-slate-300">{a.category}</td>
                    <td className="py-2.5 pr-3 text-slate-400">{a.sectionName}</td>
                    <td className="py-2.5 pr-3 text-slate-400">{a.location}</td>
                    <td className="py-2.5 pr-3">
                      <span className="font-mono mr-1.5">{a.healthScore?.toFixed(1)}%</span>
                      <HealthBadge category={a.healthCategory} />
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="font-mono mr-1.5">{a.riskScore?.toFixed(1)}</span>
                      <RiskBadge level={a.riskLevel} />
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-slate-400">{a.lastInspectionDate || '—'}</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-200">{a.operationalStatus}</td>
                    <td className="py-2.5 text-right whitespace-nowrap">
                      <button
                        onClick={() => openAssetDetail(a.id)}
                        className="p-1.5 rounded hover:bg-slate-700 text-[#38BDF8]"
                        title="Inspect Details"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      {canEdit && (
                        <>
                          <button
                            onClick={() => openEditModal(a)}
                            className="p-1.5 rounded hover:bg-slate-700 text-slate-300"
                            title="Edit Asset"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(a.id)}
                            className="p-1.5 rounded hover:bg-red-500/20 text-red-400"
                            title="Delete Asset"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Asset Modal */}
      <Modal
        open={formOpen}
        title={editingAsset ? `Edit Asset · ${editingAsset.id}` : 'Register New Railway Asset'}
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="sm:col-span-2">
            <label className="block text-slate-300 mb-1">Asset Name</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="cmd-input w-full" />
          </div>
          <div>
            <label className="block text-slate-300 mb-1">Category</label>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="cmd-input w-full">
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-slate-300 mb-1">Railway Section</label>
            <select value={form.sectionId} onChange={(e) => setForm({ ...form, sectionId: e.target.value })} className="cmd-input w-full">
              {sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-slate-300 mb-1">Location / Marker</label>
            <input required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="cmd-input w-full" />
          </div>
          <div>
            <label className="block text-slate-300 mb-1">Operational Status</label>
            <select value={form.operationalStatus} onChange={(e) => setForm({ ...form, operationalStatus: e.target.value })} className="cmd-input w-full">
              {OP_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-slate-300 mb-1">Schematic Map X (50–900)</label>
            <input type="number" value={form.mapX} onChange={(e) => setForm({ ...form, mapX: Number(e.target.value) })} className="cmd-input w-full" />
          </div>
          <div>
            <label className="block text-slate-300 mb-1">Schematic Map Y (50–480)</label>
            <input type="number" value={form.mapY} onChange={(e) => setForm({ ...form, mapY: Number(e.target.value) })} className="cmd-input w-full" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-slate-300 mb-1">Engineering Specifications</label>
            <input value={form.specifications} onChange={(e) => setForm({ ...form, specifications: e.target.value })} className="cmd-input w-full" />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#38BDF8] text-[#0B1120] font-semibold">Save Asset</button>
          </div>
        </form>
      </Modal>

      {/* Asset Detail Modal */}
      <Modal
        open={detailModalOpen}
        title={detailData?.asset ? `${detailData.asset.name} (${detailData.asset.id})` : 'Asset Details'}
        onClose={() => {
          setDetailModalOpen(false);
          if (searchParams.get('asset')) setSearchParams({});
        }}
        maxWidth="max-w-3xl"
      >
        {detailData?.asset && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg bg-[#0F172A] border border-slate-800">
                <div className="text-slate-400">Category</div>
                <div className="font-semibold text-white mt-0.5">{detailData.asset.category}</div>
              </div>
              <div className="p-3 rounded-lg bg-[#0F172A] border border-slate-800">
                <div className="text-slate-400">Health Score</div>
                <div className="font-mono text-base font-bold text-[#22C55E] mt-0.5">{detailData.asset.healthScore?.toFixed(1)}%</div>
              </div>
              <div className="p-3 rounded-lg bg-[#0F172A] border border-slate-800">
                <div className="text-slate-400">Risk Score</div>
                <div className="mt-0.5 flex items-center gap-2">
                  <span className="font-mono text-base font-bold text-white">{detailData.asset.riskScore?.toFixed(1)}</span>
                  <RiskBadge level={detailData.asset.riskLevel} />
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#0F172A] border border-slate-800">
                <div className="text-slate-400">ML Anomaly</div>
                <div className="font-mono text-base font-bold text-[#38BDF8] mt-0.5">{detailData.asset.mlAnomalyScore?.toFixed(1)}</div>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#0F172A] border border-slate-800 space-y-1.5">
              <div><span className="text-slate-400">Section &amp; Location:</span> {detailData.asset.sectionName} · {detailData.asset.location} (KM {detailData.asset.kilometerPost})</div>
              <div><span className="text-slate-400">Specifications:</span> {detailData.asset.specifications || 'Standard railway specification'}</div>
              <div><span className="text-slate-400">Health Calculation:</span> <span className="text-slate-200">{detailData.asset.healthExplanation}</span></div>
              <div><span className="text-slate-400">Risk Factors:</span> <span className="text-amber-300">{detailData.asset.riskReasons}</span></div>
              <div><span className="text-slate-400">Recommended Action:</span> <span className="text-[#38BDF8]">{detailData.asset.recommendedAction}</span></div>
            </div>

            {detailData.latestReading && (
              <div>
                <h4 className="font-semibold text-slate-200 mb-2">Latest Telemetry Snapshot</h4>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono">
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">Temp: {detailData.latestReading.trackTemperature}°C</div>
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">Vib: {detailData.latestReading.vibration} mm/s</div>
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">Align: {detailData.latestReading.alignmentDeviation} mm</div>
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">Signal: {detailData.latestReading.signalAspect}</div>
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">Stress: {detailData.latestReading.infrastructureStress}</div>
                </div>
              </div>
            )}

            <div>
              <h4 className="font-semibold text-slate-200 mb-2">Inspection History ({detailData.inspections?.length || 0})</h4>
              {detailData.inspections?.length ? (
                <div className="space-y-1.5">
                  {detailData.inspections.map((ins) => (
                    <div key={ins.id} className="p-2.5 rounded bg-slate-900 border border-slate-800 flex justify-between gap-2">
                      <div>
                        <span className="font-semibold text-white">{ins.conditionSummary}</span> · {ins.findings}
                        <div className="text-slate-500">Inspector: {ins.inspectorName}</div>
                      </div>
                      <span className="font-mono text-slate-400 shrink-0">{ins.inspectionDate}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-slate-500">No historical inspection notes recorded yet.</div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
