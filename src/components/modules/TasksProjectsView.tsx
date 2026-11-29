import React, { useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { apiRequest } from '../../lib/apiClient.ts';
import { formatDateLocalized, formatNumber } from '../../lib/formatters.ts';
import { Project, Task } from '../../types/lifeos.ts';
import {
  Button,
  EmptyState,
  Field,
  inputClass,
  MetaLine,
  Modal,
  PageHeader,
  Panel,
  ProgressBar,
  SegmentedTabs,
} from '../ui/Primitives.tsx';

export const TasksView: React.FC = () => {
  const {
    firebaseUser,
    isDemoMode,
    workspace,
    setWorkspace,
    refreshAll,
    lang,
    numberFormat,
    calendarSystem,
    t,
  } = useApp();

  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('kanban');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [subtaskInput, setSubtaskInput] = useState<Record<number, string>>({});

  const [form, setForm] = useState({
    title: '',
    description: '',
    priority: 'medium' as Task['priority'],
    status: 'todo' as Task['status'],
    dueDate: '',
    estimatedMinutes: 30,
    goalId: '' as string,
    projectId: '' as string,
  });

  const filtered = workspace.tasks.filter(
    (tk) => statusFilter === 'all' || tk.status === statusFilter
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const payload = {
      ...form,
      goalId: form.goalId ? Number(form.goalId) : null,
      projectId: form.projectId ? Number(form.projectId) : null,
    };

    if (firebaseUser && !isDemoMode) {
      await apiRequest('/api/tasks', { method: 'POST', body: JSON.stringify(payload) });
      await refreshAll();
    } else {
      const created: Task = {
        id: Date.now(),
        ...payload,
        startDate: new Date().toISOString().slice(0, 10),
        actualMinutes: 0,
        notes: '',
        completedAt: '',
        subtasks: [],
      };
      setWorkspace((prev) => ({ ...prev, tasks: [created, ...prev.tasks] }));
    }
    setForm({
      title: '',
      description: '',
      priority: 'medium',
      status: 'todo',
      dueDate: '',
      estimatedMinutes: 30,
      goalId: '',
      projectId: '',
    });
    setModalOpen(false);
  };

  const handleStatusChange = async (taskId: number, status: Task['status']) => {
    if (firebaseUser && !isDemoMode) {
      await apiRequest(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await refreshAll();
    } else {
      setWorkspace((prev) => ({
        ...prev,
        tasks: prev.tasks.map((tk) =>
          tk.id === taskId
            ? { ...tk, status, completedAt: status === 'done' ? new Date().toISOString().slice(0, 10) : '' }
            : tk
        ),
      }));
    }
  };

  const handleDelete = async (taskId: number) => {
    if (firebaseUser && !isDemoMode) {
      await apiRequest(`/api/tasks/${taskId}`, { method: 'DELETE' });
      await refreshAll();
    } else {
      setWorkspace((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((tk) => tk.id !== taskId),
      }));
    }
  };

  const handleAddSubtask = async (taskId: number) => {
    const title = (subtaskInput[taskId] || '').trim();
    if (!title) return;
    setSubtaskInput((p) => ({ ...p, [taskId]: '' }));
    if (firebaseUser && !isDemoMode) {
      await apiRequest(`/api/tasks/${taskId}/subtasks`, {
        method: 'POST',
        body: JSON.stringify({ title }),
      });
      await refreshAll();
    } else {
      setWorkspace((prev) => ({
        ...prev,
        tasks: prev.tasks.map((tk) =>
          tk.id === taskId
            ? { ...tk, subtasks: [...tk.subtasks, { id: Date.now(), taskId, title, isCompleted: false }] }
            : tk
        ),
      }));
    }
  };

  const handleToggleSubtask = async (taskId: number, subId: number) => {
    if (firebaseUser && !isDemoMode) {
      await apiRequest(`/api/subtasks/${subId}/toggle`, { method: 'POST' });
      await refreshAll();
    } else {
      setWorkspace((prev) => ({
        ...prev,
        tasks: prev.tasks.map((tk) =>
          tk.id === taskId
            ? {
                ...tk,
                subtasks: tk.subtasks.map((s) =>
                  s.id === subId ? { ...s, isCompleted: !s.isCompleted } : s
                ),
              }
            : tk
        ),
      }));
    }
  };

  const columns: { status: Task['status']; label: string }[] = [
    { status: 'todo', label: t.tasks.todo },
    { status: 'in_progress', label: t.tasks.in_progress },
    { status: 'review', label: t.tasks.review },
    { status: 'done', label: t.tasks.done },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.tasks.title}
        action={
          <div className="flex items-center gap-2">
            <SegmentedTabs
              value={viewMode}
              onChange={(v) => setViewMode(v as 'list' | 'kanban')}
              options={[
                { value: 'kanban', label: t.tasks.kanbanView },
                { value: 'list', label: t.tasks.listView },
              ]}
            />
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" />
              {t.tasks.newTask}
            </Button>
          </div>
        }
      />

      {viewMode === 'list' && (
        <>
          <SegmentedTabs
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: t.common.all },
              ...columns.map((c) => ({ value: c.status, label: c.label })),
            ]}
          />
          {filtered.length === 0 ? (
            <EmptyState title={t.common.emptyTitle} />
          ) : (
            <Panel className="p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                    <tr>
                      <th className="text-start py-3 px-4 font-medium">{t.common.title}</th>
                      <th className="text-start py-3 px-4 font-medium">{t.common.priority}</th>
                      <th className="text-start py-3 px-4 font-medium">{t.common.status}</th>
                      <th className="text-start py-3 px-4 font-medium">{t.common.dueDate}</th>
                      <th className="text-end py-3 px-4 font-medium">{t.common.delete}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filtered.map((task) => {
                      const proj = workspace.projects.find((p) => p.id === task.projectId);
                      const goal = workspace.goals.find((g) => g.id === task.goalId);
                      return (
                        <tr key={task.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                          <td className="py-3 px-4">
                            <p className="font-medium text-slate-900 dark:text-slate-100" dir="auto">
                              {task.title}
                            </p>
                            <MetaLine items={[proj?.title, goal?.title]} />
                          </td>
                          <td className="py-3 px-4 text-xs">{task.priority}</td>
                          <td className="py-3 px-4">
                            <select
                              value={task.status}
                              onChange={(e) =>
                                handleStatusChange(task.id, e.target.value as Task['status'])
                              }
                              className="text-xs px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
                            >
                              {columns.map((c) => (
                                <option key={c.status} value={c.status}>
                                  {c.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-4 text-xs tabular-nums text-slate-500">
                            {formatDateLocalized(task.dueDate, lang, calendarSystem, numberFormat)}
                          </td>
                          <td className="py-3 px-4 text-end">
                            <button
                              type="button"
                              onClick={() => handleDelete(task.id)}
                              className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
        </>
      )}

      {viewMode === 'kanban' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {columns.map((col) => {
            const colTasks = workspace.tasks.filter((tk) => tk.status === col.status);
            return (
              <Panel key={col.status} className="p-4 space-y-3 bg-slate-50/60 dark:bg-[#0E1420]">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                    {col.label}
                  </h3>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {formatNumber(colTasks.length, lang, numberFormat)}
                  </span>
                </div>
                <div className="space-y-3">
                  {colTasks.map((task) => {
                    const proj = workspace.projects.find((p) => p.id === task.projectId);
                    return (
                      <div
                        key={task.id}
                        className="p-3.5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100" dir="auto">
                            {task.title}
                          </p>
                          <button
                            type="button"
                            onClick={() => handleDelete(task.id)}
                            className="text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <MetaLine
                          items={[
                            task.priority,
                            proj?.title,
                            task.dueDate
                              ? formatDateLocalized(task.dueDate, lang, calendarSystem, numberFormat)
                              : null,
                          ]}
                        />
                        {task.subtasks.length > 0 && (
                          <div className="space-y-1 pt-1">
                            {task.subtasks.map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => handleToggleSubtask(task.id, s.id)}
                                className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer"
                              >
                                <span
                                  className={`w-3.5 h-3.5 rounded border flex items-center justify-center ${
                                    s.isCompleted
                                      ? 'bg-emerald-600 border-emerald-600 text-white'
                                      : 'border-slate-300 dark:border-slate-600'
                                  }`}
                                >
                                  {s.isCompleted && <Check className="w-2.5 h-2.5" />}
                                </span>
                                <span className={s.isCompleted ? 'line-through text-slate-400' : ''}>
                                  {s.title}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                        <div className="flex items-center gap-1.5 pt-1">
                          <input
                            type="text"
                            value={subtaskInput[task.id] || ''}
                            onChange={(e) =>
                              setSubtaskInput((p) => ({ ...p, [task.id]: e.target.value }))
                            }
                            onKeyDown={(e) => e.key === 'Enter' && handleAddSubtask(task.id)}
                            placeholder={t.tasks.addSubtask}
                            className="flex-1 min-w-0 px-2 py-1 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded"
                          />
                          <select
                            value={task.status}
                            onChange={(e) =>
                              handleStatusChange(task.id, e.target.value as Task['status'])
                            }
                            className="text-[11px] px-1.5 py-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded"
                          >
                            {columns.map((c) => (
                              <option key={c.status} value={c.status}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Panel>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t.tasks.newTask}>
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label={t.common.title}>
            <input
              required
              dir="auto"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label={t.common.description}>
            <textarea
              rows={2}
              dir="auto"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={inputClass}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.common.priority}>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as Task['priority'] })}
                className={inputClass}
              >
                <option value="low">low</option>
                <option value="medium">medium</option>
                <option value="high">high</option>
                <option value="urgent">urgent</option>
              </select>
            </Field>
            <Field label={t.common.dueDate}>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.common.linkedGoal}>
              <select
                value={form.goalId}
                onChange={(e) => setForm({ ...form, goalId: e.target.value })}
                className={inputClass}
              >
                <option value="">{t.common.none}</option>
                {workspace.goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t.common.linkedProject}>
              <select
                value={form.projectId}
                onChange={(e) => setForm({ ...form, projectId: e.target.value })}
                className={inputClass}
              >
                <option value="">{t.common.none}</option>
                {workspace.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.create}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export const ProjectsView: React.FC = () => {
  const {
    firebaseUser,
    isDemoMode,
    workspace,
    setWorkspace,
    refreshAll,
    lang,
    numberFormat,
    t,
  } = useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Engineering',
    objectives: '',
    progress: 0,
    goalId: '',
    isPublicPortfolio: false,
  });

  const selectedProject =
    workspace.projects.find((p) => p.id === selectedId) || workspace.projects[0] || null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const payload = {
      ...form,
      goalId: form.goalId ? Number(form.goalId) : null,
      status: 'active' as Project['status'],
    };

    if (firebaseUser && !isDemoMode) {
      await apiRequest('/api/projects', { method: 'POST', body: JSON.stringify(payload) });
      await refreshAll();
    } else {
      const created: Project = {
        id: Date.now(),
        ...payload,
        startDate: new Date().toISOString().slice(0, 10),
        endDate: '',
        resources: '',
        notes: '',
        coverImageUrl: '',
        portfolioSummary: form.description,
        liveUrl: '',
        repoUrl: '',
        milestones: [],
        skillIds: [],
      };
      setWorkspace((prev) => ({ ...prev, projects: [created, ...prev.projects] }));
    }
    setForm({
      title: '',
      description: '',
      category: 'Engineering',
      objectives: '',
      progress: 0,
      goalId: '',
      isPublicPortfolio: false,
    });
    setModalOpen(false);
  };

  const handleDelete = async (id: number) => {
    if (firebaseUser && !isDemoMode) {
      await apiRequest(`/api/projects/${id}`, { method: 'DELETE' });
      await refreshAll();
    } else {
      setWorkspace((prev) => ({
        ...prev,
        projects: prev.projects.filter((p) => p.id !== id),
      }));
    }
  };

  const handleTogglePortfolio = async (proj: Project) => {
    const next = !proj.isPublicPortfolio;
    if (firebaseUser && !isDemoMode) {
      await apiRequest(`/api/projects/${proj.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isPublicPortfolio: next }),
      });
      await refreshAll();
    } else {
      setWorkspace((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === proj.id ? { ...p, isPublicPortfolio: next } : p
        ),
      }));
    }
  };

  const handleAddMilestone = async () => {
    if (!selectedProject || !milestoneTitle.trim()) return;
    const title = milestoneTitle.trim();
    setMilestoneTitle('');
    if (firebaseUser && !isDemoMode) {
      await apiRequest(`/api/projects/${selectedProject.id}/milestones`, {
        method: 'POST',
        body: JSON.stringify({ title, dueDate: '', isCompleted: false }),
      });
      await refreshAll();
    } else {
      setWorkspace((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === selectedProject.id
            ? {
                ...p,
                milestones: [
                  ...p.milestones,
                  { id: Date.now(), projectId: p.id, title, isCompleted: false, dueDate: '' },
                ],
              }
            : p
        ),
      }));
    }
  };

  const handleToggleSkillLink = async (proj: Project, skillId: number) => {
    const exists = proj.skillIds.includes(skillId);
    const nextSkills = exists
      ? proj.skillIds.filter((s) => s !== skillId)
      : [...proj.skillIds, skillId];
    if (firebaseUser && !isDemoMode) {
      await apiRequest(`/api/projects/${proj.id}/skills`, {
        method: 'PUT',
        body: JSON.stringify({ skillIds: nextSkills }),
      });
      await refreshAll();
    } else {
      setWorkspace((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === proj.id ? { ...p, skillIds: nextSkills } : p
        ),
      }));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.projects.title}
        action={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" />
            {t.projects.newProject}
          </Button>
        }
      />

      {workspace.projects.length === 0 ? (
        <EmptyState
          title={t.common.emptyTitle}
          action={
            <Button variant="secondary" onClick={() => setModalOpen(true)}>
              {t.projects.newProject}
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 space-y-3">
            {workspace.projects.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedId(p.id)}
                className={`w-full text-start p-4 rounded-xl border transition-colors cursor-pointer ${
                  selectedProject?.id === p.id
                    ? 'bg-blue-50/60 dark:bg-blue-950/30 border-blue-600/50'
                    : 'bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-800 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate" dir="auto">
                    {p.title}
                  </p>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {formatNumber(p.progress, lang, numberFormat)}%
                  </span>
                </div>
                <MetaLine
                  className="mt-1 mb-2"
                  items={[
                    p.category,
                    p.status,
                    p.isPublicPortfolio ? t.common.publicLabel : t.common.privateLabel,
                  ]}
                />
                <ProgressBar value={p.progress} accent="emerald" />
              </button>
            ))}
          </div>

          {selectedProject && (
            <Panel className="lg:col-span-2 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100" dir="auto">
                    {selectedProject.title}
                  </h2>
                  <MetaLine
                    className="mt-1"
                    items={[selectedProject.category, selectedProject.status]}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleTogglePortfolio(selectedProject)}
                  >
                    {selectedProject.isPublicPortfolio ? t.common.publicLabel : t.common.privateLabel}
                  </Button>
                  <button
                    type="button"
                    onClick={() => handleDelete(selectedProject.id)}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {selectedProject.coverImageUrl && (
                <img
                  src={selectedProject.coverImageUrl}
                  alt={selectedProject.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-48 object-cover rounded-lg border border-slate-200 dark:border-slate-800"
                />
              )}

              <p className="text-sm text-slate-700 dark:text-slate-300" dir="auto">
                {selectedProject.description}
              </p>

              {selectedProject.objectives && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-xs font-medium text-slate-500 mb-1">{t.projects.objectives}</p>
                  <p className="text-sm text-slate-800 dark:text-slate-200" dir="auto">
                    {selectedProject.objectives}
                  </p>
                </div>
              )}

              {/* Linked Skills */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <p className="text-xs font-medium text-slate-500">{t.projects.linkedSkills}</p>
                <div className="flex flex-wrap gap-2">
                  {workspace.skills.map((skill) => {
                    const active = selectedProject.skillIds.includes(skill.id);
                    return (
                      <button
                        key={skill.id}
                        type="button"
                        onClick={() => handleToggleSkillLink(selectedProject, skill.id)}
                        className={`px-3 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                          active
                            ? 'bg-blue-700 border-blue-700 text-white'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {skill.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Milestones */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <p className="text-xs font-medium text-slate-500">{t.projects.milestones}</p>
                {selectedProject.milestones.map((m) => (
                  <div key={m.id} className="flex items-center gap-2 text-sm">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        m.isCompleted ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                    />
                    <span className={m.isCompleted ? 'line-through text-slate-400' : ''}>{m.title}</span>
                  </div>
                ))}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    value={milestoneTitle}
                    onChange={(e) => setMilestoneTitle(e.target.value)}
                    placeholder={t.goals.addMilestone}
                    className={`${inputClass} py-1.5 text-xs`}
                  />
                  <Button type="button" size="sm" variant="secondary" onClick={handleAddMilestone}>
                    {t.common.add}
                  </Button>
                </div>
              </div>
            </Panel>
          )}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t.projects.newProject}>
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label={t.common.title}>
            <input
              required
              dir="auto"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label={t.common.description}>
            <textarea
              rows={3}
              dir="auto"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={inputClass}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.common.category}>
              <input
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label={t.common.linkedGoal}>
              <select
                value={form.goalId}
                onChange={(e) => setForm({ ...form, goalId: e.target.value })}
                className={inputClass}
              >
                <option value="">{t.common.none}</option>
                {workspace.goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={form.isPublicPortfolio}
              onChange={(e) => setForm({ ...form, isPublicPortfolio: e.target.checked })}
            />
            <span>{t.projects.publishPortfolio}</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.create}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
