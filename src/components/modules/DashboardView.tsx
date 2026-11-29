import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Database,
  SlidersHorizontal,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../../context/AppContext.tsx';
import { apiRequest } from '../../lib/apiClient.ts';
import { formatDateLocalized, formatNumber } from '../../lib/formatters.ts';
import { NavTab } from '../layout/AppShell.tsx';
import {
  Button,
  EmptyState,
  MetaLine,
  Modal,
  PageHeader,
  Panel,
  ProgressBar,
} from '../ui/Primitives.tsx';

const DEFAULT_LAYOUT = [
  'priorities',
  'analytics',
  'goals',
  'habits',
  'projects',
  'learning',
  'journal',
];

export const DashboardView: React.FC<{ onNavigate: (tab: NavTab) => void }> = ({
  onNavigate,
}) => {
  const {
    firebaseUser,
    isDemoMode,
    account,
    profile,
    workspace,
    setWorkspace,
    refreshAll,
    setDashboardLayout,
    loadSampleWorkspace,
    loadingWorkspace,
    lang,
    numberFormat,
    calendarSystem,
    t,
  } = useApp();

  const [configOpen, setConfigOpen] = useState(false);

  const layout =
    account?.dashboardLayout && account.dashboardLayout.length > 0
      ? account.dashboardLayout
      : DEFAULT_LAYOUT;

  const isBrandNewEmpty =
    firebaseUser &&
    !isDemoMode &&
    workspace.goals.length === 0 &&
    workspace.tasks.length === 0 &&
    workspace.projects.length === 0 &&
    workspace.habits.length === 0;

  const todayStr = workspace.todayStr || new Date().toISOString().slice(0, 10);

  const handleToggleHabitToday = async (habitId: number) => {
    if (firebaseUser && !isDemoMode) {
      await apiRequest(`/api/habits/${habitId}/toggle`, {
        method: 'POST',
        body: JSON.stringify({ date: todayStr }),
      });
      await refreshAll();
      return;
    }

    setWorkspace((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => {
        if (h.id !== habitId) return h;
        const exists = h.records.some((r) => r.recordDate === todayStr);
        const nextRecords = exists
          ? h.records.filter((r) => r.recordDate !== todayStr)
          : [...h.records, { id: Date.now(), habitId, recordDate: todayStr, completed: true }];
        return {
          ...h,
          records: nextRecords,
          streak: exists ? Math.max(0, h.streak - 1) : h.streak + 1,
        };
      }),
    }));
  };

  const handleToggleTaskDone = async (taskId: number, currentStatus: string) => {
    const nextStatus = currentStatus === 'done' ? 'todo' : 'done';
    if (firebaseUser && !isDemoMode) {
      await apiRequest(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await refreshAll();
      return;
    }

    setWorkspace((prev) => ({
      ...prev,
      tasks: prev.tasks.map((tk) =>
        tk.id === taskId ? { ...tk, status: nextStatus, completedAt: nextStatus === 'done' ? todayStr : '' } : tk
      ),
    }));
  };

  const moveWidget = async (id: string, dir: -1 | 1) => {
    const idx = layout.indexOf(id);
    if (idx < 0) return;
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= layout.length) return;
    const next = [...layout];
    [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
    await setDashboardLayout(next);
  };

  const toggleWidget = async (id: string) => {
    const exists = layout.includes(id);
    const next = exists ? layout.filter((w) => w !== id) : [...layout, id];
    await setDashboardLayout(next);
  };

  const activeGoals = workspace.goals.filter((g) => g.status === 'active');
  const openTasks = workspace.tasks.filter((tk) => tk.status !== 'done');
  const activeProjects = workspace.projects.filter((p) => p.status === 'active');
  const upcomingEvents = workspace.events.slice(0, 4);

  const widgetLabels: Record<string, string> = {
    priorities: t.dashboard.todayFocus,
    analytics: t.dashboard.weeklyChart,
    goals: t.dashboard.activeGoals,
    habits: t.dashboard.habitCheckIn,
    projects: t.dashboard.activeProjects,
    learning: t.dashboard.learningSummary,
    journal: t.dashboard.recentJournal,
  };

  const renderWidget = (id: string) => {
    switch (id) {
      case 'priorities':
        return (
          <Panel key="priorities">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.dashboard.todayFocus}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                {t.nav.tasks}
              </button>
            </div>
            {openTasks.length === 0 ? (
              <EmptyState
                title={t.common.emptyTitle}
                action={
                  <Button size="sm" variant="secondary" onClick={() => onNavigate('tasks')}>
                    {t.tasks.newTask}
                  </Button>
                }
              />
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {openTasks.slice(0, 5).map((task) => (
                  <div key={task.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => handleToggleTaskDone(task.id, task.status)}
                        aria-label="Toggle task"
                        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                          task.status === 'done'
                            ? 'bg-blue-700 border-blue-700 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {task.status === 'done' && <Check className="w-3 h-3" />}
                      </button>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate" dir="auto">
                          {task.title}
                        </p>
                        <MetaLine
                          items={[
                            task.priority,
                            task.dueDate
                              ? formatDateLocalized(task.dueDate, lang, calendarSystem, numberFormat)
                              : null,
                          ]}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        );

      case 'analytics':
        return (
          <Panel key="analytics" className="lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.dashboard.weeklyChart}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                {t.nav.analytics}
              </button>
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={workspace.analytics.weeklySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} stroke="#64748b" />
                  <YAxis tick={{ fontSize: 12 }} stroke="#64748b" />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="habitCompletions" name={t.nav.habits} fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="tasksCompleted" name={t.nav.tasks} fill="#10B981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        );

      case 'goals':
        return (
          <Panel key="goals">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.dashboard.activeGoals}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('goals')}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                {t.nav.goals}
              </button>
            </div>
            {activeGoals.length === 0 ? (
              <EmptyState title={t.common.emptyTitle} />
            ) : (
              <div className="space-y-4">
                {activeGoals.slice(0, 4).map((g) => (
                  <div key={g.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate" dir="auto">
                        {g.title}
                      </p>
                      <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
                        {formatNumber(g.progress, lang, numberFormat)}%
                      </span>
                    </div>
                    <ProgressBar value={g.progress} />
                    <MetaLine items={[t.goals[g.category], t.goals[g.horizon]]} />
                  </div>
                ))}
              </div>
            )}
          </Panel>
        );

      case 'habits':
        return (
          <Panel key="habits">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.dashboard.habitCheckIn}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('habits')}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                {t.nav.habits}
              </button>
            </div>
            {workspace.habits.length === 0 ? (
              <EmptyState title={t.common.emptyTitle} />
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {workspace.habits.slice(0, 5).map((h) => {
                  const doneToday = h.records.some((r) => r.recordDate === todayStr);
                  return (
                    <div key={h.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate" dir="auto">
                          {h.title}
                        </p>
                        <MetaLine
                          items={[
                            `${formatNumber(h.streak, lang, numberFormat)} ${t.habits.streak}`,
                          ]}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleHabitToday(h.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer shrink-0 ${
                          doneToday
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {doneToday ? '✓' : t.common.add}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>
        );

      case 'projects':
        return (
          <Panel key="projects">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.dashboard.activeProjects}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('projects')}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                {t.nav.projects}
              </button>
            </div>
            {activeProjects.length === 0 ? (
              <EmptyState title={t.common.emptyTitle} />
            ) : (
              <div className="space-y-4">
                {activeProjects.slice(0, 4).map((p) => (
                  <div key={p.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate" dir="auto">
                        {p.title}
                      </p>
                      <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
                        {formatNumber(p.progress, lang, numberFormat)}%
                      </span>
                    </div>
                    <ProgressBar value={p.progress} accent="emerald" />
                    <MetaLine items={[p.category, p.status]} />
                  </div>
                ))}
              </div>
            )}
          </Panel>
        );

      case 'learning':
        return (
          <Panel key="learning">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.dashboard.upcomingEvents}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                {t.nav.calendar}
              </button>
            </div>
            {upcomingEvents.length === 0 ? (
              <EmptyState title={t.common.emptyTitle} />
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {upcomingEvents.map((ev) => (
                  <div key={ev.id} className="py-2.5">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100" dir="auto">
                      {ev.title}
                    </p>
                    <MetaLine
                      items={[
                        formatDateLocalized(ev.startDate, lang, calendarSystem, numberFormat),
                        `${ev.startTime}–${ev.endTime}`,
                        ev.location,
                      ]}
                    />
                  </div>
                ))}
              </div>
            )}
          </Panel>
        );

      case 'journal':
        return (
          <Panel key="journal">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.dashboard.recentJournal}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('journal')}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                {t.nav.journal}
              </button>
            </div>
            {workspace.journalEntries.length === 0 ? (
              <EmptyState title={t.common.emptyTitle} />
            ) : (
              <div className="space-y-3">
                {workspace.journalEntries.slice(0, 3).map((j) => (
                  <div key={j.id} className="pb-3 border-b last:border-b-0 border-slate-100 dark:border-slate-800">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100" dir="auto">
                      {j.title}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mt-1" dir="auto">
                      {j.content}
                    </p>
                    <MetaLine
                      className="mt-1.5"
                      items={[
                        formatDateLocalized(j.entryDate, lang, calendarSystem, numberFormat),
                        j.category,
                      ]}
                    />
                  </div>
                ))}
              </div>
            )}
          </Panel>
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${t.dashboard.welcome}${profile.fullName ? `, ${profile.fullName}` : ''}`}
        subtitle={profile.headline || t.subtitle}
        action={
          <Button variant="secondary" size="sm" onClick={() => setConfigOpen(true)}>
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {t.dashboard.configureWidgets}
          </Button>
        }
      />

      {isBrandNewEmpty && (
        <Panel className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-blue-50/60 dark:bg-blue-950/30">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t.common.emptyTitle}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              {t.auth.signInDesc}
            </p>
          </div>
          <Button
            variant="primary"
            size="sm"
            disabled={loadingWorkspace}
            onClick={loadSampleWorkspace}
          >
            <Database className="w-3.5 h-3.5" />
            {loadingWorkspace ? t.auth.loadingSample : t.auth.loadSample}
          </Button>
        </Panel>
      )}

      {/* 4-column KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Panel>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.dashboard.goalsActive}</p>
          <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatNumber(workspace.analytics.activeGoalsCount, lang, numberFormat)}
          </p>
        </Panel>
        <Panel>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.dashboard.tasksDone}</p>
          <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatNumber(workspace.analytics.completedTasksCount, lang, numberFormat)}
          </p>
        </Panel>
        <Panel>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.dashboard.hoursLogged}</p>
          <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatNumber(workspace.analytics.totalLearningHours, lang, numberFormat)}
          </p>
        </Panel>
        <Panel>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.dashboard.booksCompleted}</p>
          <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatNumber(workspace.analytics.completedBooksCount, lang, numberFormat)}
          </p>
        </Panel>
      </div>

      {/* Configurable Widget Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {layout.map((id) => renderWidget(id))}
      </div>

      <Modal
        open={configOpen}
        onClose={() => setConfigOpen(false)}
        title={t.dashboard.configureWidgets}
      >
        <div className="space-y-2">
          {DEFAULT_LAYOUT.map((id) => {
            const active = layout.includes(id);
            return (
              <div
                key={id}
                className="flex items-center justify-between gap-2 p-2.5 border border-slate-200 dark:border-slate-800 rounded-lg"
              >
                <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() => toggleWidget(id)}
                    className="rounded"
                  />
                  <span>{widgetLabels[id] || id}</span>
                </label>
                {active && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveWidget(id, -1)}
                      className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      aria-label={t.dashboard.moveUp}
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveWidget(id, 1)}
                      className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      aria-label={t.dashboard.moveDown}
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Modal>
    </div>
  );
};
