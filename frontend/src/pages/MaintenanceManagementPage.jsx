import React, { useEffect, useState } from 'react';
import { CheckSquare, Columns3, Edit3, Plus, Search, Square, Table2, Trash2 } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { EmptyState, ErrorBanner, LoadingState, Modal } from '../components/StatusUI';

const STATUSES = ['PENDING', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

const PRIORITY_STYLE = {
  LOW: 'bg-emerald-500/15 text-[#22C55E] border-emerald-500/30',
  MEDIUM: 'bg-amber-500/15 text-[#F59E0B] border-amber-500/30',
  HIGH: 'bg-orange-500/15 text-[#F97316] border-orange-500/30',
  CRITICAL: 'bg-red-500/15 text-[#EF4444] border-red-500/30',
};

function parseChecklist(json) {
  try {
    const arr = JSON.parse(json || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export default function MaintenanceManagementPage() {
  const { user } = useAuth();
  const canEdit = user?.role !== 'VIEWER';
  const canDelete = user?.role === 'ADMIN' || user?.role === 'SAFETY_ENGINEER';

  const [view, setView] = useState('kanban');
  const [tasks, setTasks] = useState([]);
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [form, setForm] = useState({
    title: '',
    assetId: '',
    category: 'PREVENTIVE_INSPECTION',
    priority: 'MEDIUM',
    status: 'PENDING',
    assignedTechnician: 'Rohan Sharma',
    dueDate: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
    description: '',
    maintenanceNotes: '',
    completionRecord: '',
    checklist: [
      { item: 'Verify corridor safety & isolation', done: false },
      { item: 'Inspect structural/track condition', done: false },
      { item: 'Sign off operational clearance', done: false },
    ],
  });
  const [newCheckItem, setNewCheckItem] = useState('');

  const loadAll = async () => {
    try {
      const [tRes, aRes] = await Promise.all([
        api.get('/maintenance', {
          params: {
            search: search || undefined,
            status: statusFilter || undefined,
            priority: priorityFilter || undefined,
          },
        }),
        api.get('/assets'),
      ]);
      setTasks(tRes.data);
      setAssets(aRes.data);
      if (!form.assetId && aRes.data?.length) {
        setForm((p) => ({ ...p, assetId: aRes.data[0].id }));
      }
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load maintenance tasks.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [search, statusFilter, priorityFilter]);

  const openCreate = () => {
    setEditingTask(null);
    setForm({
      title: '',
      assetId: assets[0]?.id || '',
      category: 'PREVENTIVE_INSPECTION',
      priority: 'MEDIUM',
      status: 'PENDING',
      assignedTechnician: 'Rohan Sharma',
      dueDate: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
      description: '',
      maintenanceNotes: '',
      completionRecord: '',
      checklist: [
        { item: 'Verify corridor safety & isolation', done: false },
        { item: 'Inspect structural/track condition', done: false },
        { item: 'Sign off operational clearance', done: false },
      ],
    });
    setModalOpen(true);
  };

  const openEdit = (task) => {
    setEditingTask(task);
    setForm({
      title: task.title,
      assetId: task.assetId,
      category: task.category || 'PREVENTIVE_INSPECTION',
      priority: task.priority,
      status: task.status,
      assignedTechnician: task.assignedTechnician || '',
      dueDate: task.dueDate || '',
      description: task.description || '',
      maintenanceNotes: task.maintenanceNotes || '',
      completionRecord: task.completionRecord || '',
      checklist: parseChecklist(task.checklistJson),
    });
    setModalOpen(true);
  };

  const saveTask = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      checklistJson: JSON.stringify(form.checklist),
    };
    try {
      if (editingTask) {
        await api.put(`/maintenance/${editingTask.id}`, payload);
      } else {
        await api.post('/maintenance', payload);
      }
      setModalOpen(false);
      loadAll();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not save maintenance task.');
    }
  };

  const quickStatus = async (task, nextStatus) => {
    try {
      await api.put(`/maintenance/${task.id}`, { status: nextStatus });
      loadAll();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update status.');
    }
  };

  const toggleChecklistItem = async (task, idx) => {
    if (!canEdit) return;
    const list = parseChecklist(task.checklistJson);
    if (!list[idx]) return;
    list[idx].done = !list[idx].done;
    try {
      await api.put(`/maintenance/${task.id}`, { checklistJson: JSON.stringify(list) });
      loadAll();
    } catch {
      // Ignore
    }
  };

  const deleteTask = async (id) => {
    if (!window.confirm(`Delete maintenance task ${id}?`)) return;
    try {
      await api.delete(`/maintenance/${id}`);
      loadAll();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to delete task.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Maintenance Management System</h1>
          <p className="text-xs text-slate-400">
            Task scheduling, technician dispatch, inspection checklists, Kanban workflow &amp; completion records
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-[#1E293B] p-1 rounded-lg border border-slate-700/70">
            <button
              onClick={() => setView('kanban')}
              className={`px-3 py-1.5 rounded text-xs font-medium flex items-center gap-1.5 ${view === 'kanban' ? 'bg-[#38BDF8] text-[#0B1120]' : 'text-slate-300'}`}
            >
              <Columns3 className="w-3.5 h-3.5" /> Kanban
            </button>
            <button
              onClick={() => setView('table')}
              className={`px-3 py-1.5 rounded text-xs font-medium flex items-center gap-1.5 ${view === 'table' ? 'bg-[#38BDF8] text-[#0B1120]' : 'text-slate-300'}`}
            >
              <Table2 className="w-3.5 h-3.5" /> Table
            </button>
          </div>
          {canEdit && (
            <button
              onClick={openCreate}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#38BDF8] text-[#0B1120] text-xs font-semibold"
            >
              <Plus className="w-4 h-4" /> New Task
            </button>
          )}
        </div>
      </div>

      <ErrorBanner error={error} onDismiss={() => setError('')} />

      {/* Search & Filters */}
      <div className="cmd-card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title, asset, technician..." className="cmd-input w-full pl-9" />
        </div>
        <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="cmd-input">
          <option value="">All Priorities</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="cmd-input">
          <option value="">All Workflow Statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {loading ? (
        <LoadingState />
      ) : tasks.length === 0 ? (
        <EmptyState title="No maintenance tasks match filter" description="Create a new maintenance task or convert a predictive recommendation." />
      ) : view === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {STATUSES.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col);
            return (
              <div key={col} className="cmd-card p-3 flex flex-col gap-3 min-h-[380px]">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                  <span className="text-xs font-bold tracking-wider text-slate-200">{col.replace('_', ' ')}</span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-800 text-[11px] font-mono text-[#38BDF8]">{colTasks.length}</span>
                </div>
                <div className="space-y-2.5 flex-1">
                  {colTasks.map((t) => {
                    const checklist = parseChecklist(t.checklistJson);
                    const doneCount = checklist.filter((c) => c.done).length;
                    return (
                      <div key={t.id} className="p-3 rounded-lg bg-[#0F172A] border border-slate-800 hover:border-slate-700 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] text-[#38BDF8]">{t.id}</span>
                          <span className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${PRIORITY_STYLE[t.priority]}`}>
                            {t.priority}
                          </span>
                        </div>
                        <div className="font-semibold text-white leading-snug">{t.title}</div>
                        <div className="text-slate-400">{t.assetName}</div>
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span>Tech: <strong className="text-slate-200">{t.assignedTechnician || 'Unassigned'}</strong></span>
                          <span className="font-mono">Due {t.dueDate}</span>
                        </div>

                        {checklist.length > 0 && (
                          <div className="pt-1.5 border-t border-slate-800/80 space-y-1">
                            <div className="text-[10px] text-slate-400">Checklist ({doneCount}/{checklist.length})</div>
                            {checklist.map((item, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => toggleChecklistItem(t, idx)}
                                className="w-full flex items-center gap-1.5 text-left text-[11px] text-slate-300 hover:text-white"
                              >
                                {item.done ? <CheckSquare className="w-3.5 h-3.5 text-[#22C55E] shrink-0" /> : <Square className="w-3.5 h-3.5 text-slate-500 shrink-0" />}
                                <span className={item.done ? 'line-through text-slate-500' : ''}>{item.item}</span>
                              </button>
                            ))}
                          </div>
                        )}

                        {t.completionRecord && (
                          <div className="p-2 rounded bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-200">
                            {t.completionRecord}
                          </div>
                        )}

                        {canEdit && (
                          <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-slate-800">
                            <select
                              value={t.status}
                              onChange={(e) => quickStatus(t, e.target.value)}
                              className="bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[11px] text-slate-200"
                            >
                              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                            </select>
                            <div className="flex items-center gap-1">
                              <button onClick={() => openEdit(t)} className="p-1 rounded hover:bg-slate-800 text-slate-300" title="Edit Task">
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              {canDelete && (
                                <button onClick={() => deleteTask(t.id)} className="p-1 rounded hover:bg-red-500/20 text-red-400" title="Delete Task">
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="cmd-card p-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 pr-3">Task ID</th>
                <th className="py-2 pr-3">Title</th>
                <th className="py-2 pr-3">Asset</th>
                <th className="py-2 pr-3">Priority</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Technician</th>
                <th className="py-2 pr-3">Due Date</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {tasks.map((t) => (
                <tr key={t.id} className="hover:bg-slate-800/40">
                  <td className="py-2.5 pr-3 font-mono text-[#38BDF8]">{t.id}</td>
                  <td className="py-2.5 pr-3 font-medium text-white">{t.title}</td>
                  <td className="py-2.5 pr-3 text-slate-300">{t.assetName}</td>
                  <td className="py-2.5 pr-3">
                    <span className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${PRIORITY_STYLE[t.priority]}`}>{t.priority}</span>
                  </td>
                  <td className="py-2.5 pr-3 font-mono">{t.status}</td>
                  <td className="py-2.5 pr-3 text-slate-300">{t.assignedTechnician || 'Unassigned'}</td>
                  <td className="py-2.5 pr-3 font-mono text-slate-400">{t.dueDate}</td>
                  <td className="py-2.5 text-right whitespace-nowrap">
                    {canEdit && (
                      <button onClick={() => openEdit(t)} className="p-1.5 rounded hover:bg-slate-700 text-[#38BDF8]">
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {canDelete && (
                      <button onClick={() => deleteTask(t.id)} className="p-1.5 rounded hover:bg-red-500/20 text-red-400">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal open={modalOpen} title={editingTask ? `Edit Task · ${editingTask.id}` : 'Create Maintenance Task'} onClose={() => setModalOpen(false)}>
        <form onSubmit={saveTask} className="space-y-3 text-xs">
          <div>
            <label className="block text-slate-300 mb-1">Task Title</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="cmd-input w-full" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Asset</label>
              <select disabled={Boolean(editingTask)} value={form.assetId} onChange={(e) => setForm({ ...form, assetId: e.target.value })} className="cmd-input w-full">
                {assets.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Category</label>
              <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="cmd-input w-full" />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Priority</label>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="cmd-input w-full">
                {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Workflow Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="cmd-input w-full">
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Assigned Technician</label>
              <input value={form.assignedTechnician} onChange={(e) => setForm({ ...form, assignedTechnician: e.target.value })} className="cmd-input w-full" />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Deadline</label>
              <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="cmd-input w-full" />
            </div>
          </div>

          <div>
            <label className="block text-slate-300 mb-1">Description</label>
            <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="cmd-input w-full" />
          </div>

          <div>
            <label className="block text-slate-300 mb-1">Inspection Checklist</label>
            <div className="space-y-1.5 mb-2">
              {form.checklist.map((c, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2 p-2 rounded bg-[#0F172A] border border-slate-800">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={c.done}
                      onChange={() => {
                        const next = [...form.checklist];
                        next[idx] = { ...next[idx], done: !next[idx].done };
                        setForm({ ...form, checklist: next });
                      }}
                    />
                    <span>{c.item}</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, checklist: form.checklist.filter((_, i) => i !== idx) })}
                    className="text-red-400 hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={newCheckItem}
                onChange={(e) => setNewCheckItem(e.target.value)}
                placeholder="Add checklist item..."
                className="cmd-input flex-1"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newCheckItem.trim()) return;
                  setForm({ ...form, checklist: [...form.checklist, { item: newCheckItem.trim(), done: false }] });
                  setNewCheckItem('');
                }}
                className="px-3 py-1.5 rounded bg-slate-800 text-slate-200"
              >
                Add
              </button>
            </div>
          </div>

          <div>
            <label className="block text-slate-300 mb-1">Maintenance Notes</label>
            <textarea rows={2} value={form.maintenanceNotes} onChange={(e) => setForm({ ...form, maintenanceNotes: e.target.value })} className="cmd-input w-full" />
          </div>

          {form.status === 'COMPLETED' && (
            <div>
              <label className="block text-slate-300 mb-1">Completion Record</label>
              <textarea rows={2} value={form.completionRecord} onChange={(e) => setForm({ ...form, completionRecord: e.target.value })} placeholder="Document verification measurements and sign-off..." className="cmd-input w-full" />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#38BDF8] text-[#0B1120] font-semibold">Save Task</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
