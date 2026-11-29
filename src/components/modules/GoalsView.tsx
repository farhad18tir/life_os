import React, { useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { apiRequest } from '../../lib/apiClient.ts';
import { formatDateLocalized, formatNumber } from '../../lib/formatters.ts';
import { Goal } from '../../types/lifeos.ts';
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

export const GoalsView: React.FC = () => {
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

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [milestoneInputs, setMilestoneInputs] = useState<Record<number, string>>({});

  const [form, setForm] = useState({
    title: '',
    description: '',
    horizon: 'medium_term' as Goal['horizon'],
    category: 'personal' as Goal['category'],
    priority: 'medium' as Goal['priority'],
    targetMetric: 100,
    currentMetric: 0,
    unit: '%',
    targetDate: '',
  });

  const filtered = workspace.goals.filter(
    (g) => categoryFilter === 'all' || g.category === categoryFilter
  );

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const progress = Math.min(
      100,
      Math.round((Number(form.currentMetric) / Math.max(1, Number(form.targetMetric))) * 100)
    );

    if (firebaseUser && !isDemoMode) {
      await apiRequest('/api/goals', {
        method: 'POST',
        body: JSON.stringify({ ...form, progress, status: 'active' }),
      });
      await refreshAll();
    } else {
      const created: Goal = {
        id: Date.now(),
        ...form,
        status: 'active',
        progress,
        startDate: new Date().toISOString().slice(0, 10),
        notes: '',
        milestones: [],
      };
      setWorkspace((prev) => ({ ...prev, goals: [created, ...prev.goals] }));
    }

    setForm({
      title: '',
      description: '',
      horizon: 'medium_term',
      category: 'personal',
      priority: 'medium',
      targetMetric: 100,
      currentMetric: 0,
      unit: '%',
      targetDate: '',
    });
    setModalOpen(false);
  };

  const handleDeleteGoal = async (id: number) => {
    if (firebaseUser && !isDemoMode) {
      await apiRequest(`/api/goals/${id}`, { method: 'DELETE' });
      await refreshAll();
    } else {
      setWorkspace((prev) => ({
        ...prev,
        goals: prev.goals.filter((g) => g.id !== id),
      }));
    }
  };

  const handleAddMilestone = async (goalId: number) => {
    const title = (milestoneInputs[goalId] || '').trim();
    if (!title) return;
    setMilestoneInputs((prev) => ({ ...prev, [goalId]: '' }));

    if (firebaseUser && !isDemoMode) {
      await apiRequest(`/api/goals/${goalId}/milestones`, {
        method: 'POST',
        body: JSON.stringify({ title, dueDate: '', isCompleted: false }),
      });
      await refreshAll();
    } else {
      setWorkspace((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => {
          if (g.id !== goalId) return g;
          const nextMs = [
            ...g.milestones,
            { id: Date.now(), goalId, title, isCompleted: false, dueDate: '' },
          ];
          const done = nextMs.filter((m) => m.isCompleted).length;
          return {
            ...g,
            milestones: nextMs,
            progress: Math.round((done / nextMs.length) * 100),
          };
        }),
      }));
    }
  };

  const handleToggleMilestone = async (goalId: number, milestoneId: number) => {
    if (firebaseUser && !isDemoMode) {
      await apiRequest(`/api/milestones/${milestoneId}/toggle`, { method: 'POST' });
      await refreshAll();
    } else {
      setWorkspace((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => {
          if (g.id !== goalId) return g;
          const nextMs = g.milestones.map((m) =>
            m.id === milestoneId ? { ...m, isCompleted: !m.isCompleted } : m
          );
          const done = nextMs.filter((m) => m.isCompleted).length;
          return {
            ...g,
            milestones: nextMs,
            progress: Math.round((done / nextMs.length) * 100),
          };
        }),
      }));
    }
  };

  const handleUpdateMetric = async (goal: Goal, delta: number) => {
    const nextMetric = Math.max(0, Math.min(goal.targetMetric, goal.currentMetric + delta));
    const progress = Math.round((nextMetric / Math.max(1, goal.targetMetric)) * 100);
    const status = progress >= 100 ? 'completed' : 'active';

    if (firebaseUser && !isDemoMode) {
      await apiRequest(`/api/goals/${goal.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ currentMetric: nextMetric, progress, status }),
      });
      await refreshAll();
    } else {
      setWorkspace((prev) => ({
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === goal.id ? { ...g, currentMetric: nextMetric, progress, status } : g
        ),
      }));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.goals.title}
        action={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" />
            {t.goals.newGoal}
          </Button>
        }
      />

      <SegmentedTabs
        value={categoryFilter}
        onChange={setCategoryFilter}
        options={[
          { value: 'all', label: t.common.all },
          { value: 'personal', label: t.goals.personal },
          { value: 'professional', label: t.goals.professional },
          { value: 'educational', label: t.goals.educational },
          { value: 'financial', label: t.goals.financial },
          { value: 'health', label: t.goals.health },
        ]}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title={t.common.emptyTitle}
          action={
            <Button variant="secondary" onClick={() => setModalOpen(true)}>
              {t.goals.newGoal}
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((goal) => {
            const linkedTasks = workspace.tasks.filter((tk) => tk.goalId === goal.id).length;
            const linkedProjects = workspace.projects.filter((p) => p.goalId === goal.id).length;
            return (
              <Panel key={goal.id} className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100" dir="auto">
                      {goal.title}
                    </h3>
                    <MetaLine
                      className="mt-1"
                      items={[
                        t.goals[goal.category],
                        t.goals[goal.horizon],
                        goal.priority,
                        goal.targetDate
                          ? formatDateLocalized(goal.targetDate, lang, calendarSystem, numberFormat)
                          : null,
                      ]}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteGoal(goal.id)}
                    aria-label={t.common.delete}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {goal.description && (
                  <p className="text-sm text-slate-600 dark:text-slate-400" dir="auto">
                    {goal.description}
                  </p>
                )}

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-slate-600 dark:text-slate-400">
                      {formatNumber(goal.currentMetric, lang, numberFormat)} /{' '}
                      {formatNumber(goal.targetMetric, lang, numberFormat)} {goal.unit}
                    </span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {formatNumber(goal.progress, lang, numberFormat)}%
                    </span>
                  </div>
                  <ProgressBar value={goal.progress} accent={goal.progress >= 100 ? 'emerald' : 'blue'} />
                  <div className="flex items-center justify-between pt-1">
                    <MetaLine
                      items={[
                        `${formatNumber(linkedProjects, lang, numberFormat)} ${t.nav.projects}`,
                        `${formatNumber(linkedTasks, lang, numberFormat)} ${t.nav.tasks}`,
                      ]}
                    />
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleUpdateMetric(goal, -Math.max(1, Math.round(goal.targetMetric * 0.1)))}
                        className="px-2 py-0.5 text-xs border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        -
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateMetric(goal, Math.max(1, Math.round(goal.targetMetric * 0.1)))}
                        className="px-2 py-0.5 text-xs border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                {/* Milestones */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {t.goals.milestones}
                  </p>
                  {goal.milestones.map((ms) => (
                    <button
                      key={ms.id}
                      type="button"
                      onClick={() => handleToggleMilestone(goal.id, ms.id)}
                      className="w-full flex items-center gap-2.5 text-start text-sm py-1 hover:opacity-80 cursor-pointer"
                    >
                      <span
                        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                          ms.isCompleted
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {ms.isCompleted && <Check className="w-3 h-3" />}
                      </span>
                      <span
                        dir="auto"
                        className={
                          ms.isCompleted
                            ? 'line-through text-slate-400'
                            : 'text-slate-800 dark:text-slate-200'
                        }
                      >
                        {ms.title}
                      </span>
                    </button>
                  ))}
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={milestoneInputs[goal.id] || ''}
                      onChange={(e) =>
                        setMilestoneInputs((prev) => ({ ...prev, [goal.id]: e.target.value }))
                      }
                      onKeyDown={(e) => e.key === 'Enter' && handleAddMilestone(goal.id)}
                      placeholder={t.goals.addMilestone}
                      className={`${inputClass} py-1.5 text-xs`}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => handleAddMilestone(goal.id)}
                    >
                      {t.common.add}
                    </Button>
                  </div>
                </div>
              </Panel>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t.goals.newGoal}>
        <form onSubmit={handleCreateGoal} className="space-y-4">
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
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as Goal['category'] })}
                className={inputClass}
              >
                <option value="personal">{t.goals.personal}</option>
                <option value="professional">{t.goals.professional}</option>
                <option value="educational">{t.goals.educational}</option>
                <option value="financial">{t.goals.financial}</option>
                <option value="health">{t.goals.health}</option>
              </select>
            </Field>
            <Field label={t.goals.horizon}>
              <select
                value={form.horizon}
                onChange={(e) => setForm({ ...form, horizon: e.target.value as Goal['horizon'] })}
                className={inputClass}
              >
                <option value="short_term">{t.goals.short_term}</option>
                <option value="medium_term">{t.goals.medium_term}</option>
                <option value="long_term">{t.goals.long_term}</option>
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label={t.goals.currentMetric}>
              <input
                type="number"
                value={form.currentMetric}
                onChange={(e) => setForm({ ...form, currentMetric: Number(e.target.value) })}
                className={inputClass}
              />
            </Field>
            <Field label={t.goals.targetMetric}>
              <input
                type="number"
                min={1}
                value={form.targetMetric}
                onChange={(e) => setForm({ ...form, targetMetric: Number(e.target.value) })}
                className={inputClass}
              />
            </Field>
            <Field label={t.goals.unit}>
              <input
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
          <Field label={t.common.targetDate}>
            <input
              type="date"
              value={form.targetDate}
              onChange={(e) => setForm({ ...form, targetDate: e.target.value })}
              className={inputClass}
            />
          </Field>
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
