import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../../context/AppContext.tsx';
import { apiRequest } from '../../lib/apiClient.ts';
import { formatDateLocalized, formatNumber } from '../../lib/formatters.ts';
import { CalendarEvent, Habit } from '../../types/lifeos.ts';
import {
  Button,
  EmptyState,
  Field,
  inputClass,
  MetaLine,
  Modal,
  PageHeader,
  Panel,
} from '../ui/Primitives.tsx';

export const CalendarView: React.FC = () => {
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

  const [cursorDate, setCursorDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    eventType: 'personal' as CalendarEvent['eventType'],
    startDate: new Date().toISOString().slice(0, 10),
    startTime: '09:00',
    endTime: '10:00',
    location: '',
    recurrence: 'none' as CalendarEvent['recurrence'],
    goalId: '',
    projectId: '',
  });

  const year = cursorDate.getFullYear();
  const month = cursorDate.getMonth();
  const firstDayWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDayWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const monthLabel = new Intl.DateTimeFormat(
    lang === 'de' ? 'de-DE' : lang === 'fa' ? 'fa-IR' : 'en-US',
    { month: 'long', year: 'numeric' }
  ).format(cursorDate);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const payload = {
      ...form,
      allDay: false,
      goalId: form.goalId ? Number(form.goalId) : null,
      projectId: form.projectId ? Number(form.projectId) : null,
    };

    if (firebaseUser && !isDemoMode) {
      await apiRequest('/api/events', { method: 'POST', body: JSON.stringify(payload) });
      await refreshAll();
    } else {
      setWorkspace((prev) => ({
        ...prev,
        events: [...prev.events, { id: Date.now(), ...payload }],
      }));
    }
    setForm({
      title: '',
      description: '',
      eventType: 'personal',
      startDate: new Date().toISOString().slice(0, 10),
      startTime: '09:00',
      endTime: '10:00',
      location: '',
      recurrence: 'none',
      goalId: '',
      projectId: '',
    });
    setModalOpen(false);
  };

  const handleDelete = async (id: number) => {
    if (firebaseUser && !isDemoMode) {
      await apiRequest(`/api/events/${id}`, { method: 'DELETE' });
      await refreshAll();
    } else {
      setWorkspace((prev) => ({
        ...prev,
        events: prev.events.filter((ev) => ev.id !== id),
      }));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.calendar.title}
        action={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" />
            {t.calendar.newEvent}
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Panel className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {monthLabel}
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCursorDate(new Date(year, month - 1, 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCursorDate(new Date(year, month + 1, 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-500 pb-1">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1 font-medium">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {cells.map((day, idx) => {
              if (!day) return <div key={`empty-${idx}`} className="h-20 rounded-lg bg-slate-50/40 dark:bg-slate-900/30" />;
              const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const dayEvents = workspace.events.filter((e) => e.startDate === iso);
              const isToday = iso === (workspace.todayStr || new Date().toISOString().slice(0, 10));
              return (
                <div
                  key={iso}
                  className={`h-20 p-1.5 rounded-lg border text-xs overflow-hidden ${
                    isToday
                      ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="font-mono tabular-nums text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {formatNumber(day, lang, numberFormat)}
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {dayEvents.slice(0, 2).map((ev) => (
                      <div
                        key={ev.id}
                        className="truncate px-1 py-0.5 rounded bg-blue-700/10 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300 text-[10px]"
                      >
                        {ev.title}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>

        <Panel className="space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t.dashboard.upcomingEvents}
          </h2>
          {workspace.events.length === 0 ? (
            <EmptyState title={t.common.emptyTitle} />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {workspace.events.map((ev) => (
                <div key={ev.id} className="py-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100" dir="auto">
                      {ev.title}
                    </p>
                    <MetaLine
                      className="mt-0.5"
                      items={[
                        formatDateLocalized(ev.startDate, lang, calendarSystem, numberFormat),
                        `${ev.startTime}–${ev.endTime}`,
                        t.calendar[ev.eventType],
                      ]}
                    />
                    {ev.location && (
                      <p className="text-xs text-slate-500 mt-0.5" dir="auto">
                        {ev.location}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(ev.id)}
                    className="p-1 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t.calendar.newEvent}>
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
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.common.category}>
              <select
                value={form.eventType}
                onChange={(e) => setForm({ ...form, eventType: e.target.value as CalendarEvent['eventType'] })}
                className={inputClass}
              >
                <option value="personal">{t.calendar.personal}</option>
                <option value="meeting">{t.calendar.meeting}</option>
                <option value="deadline">{t.calendar.deadline}</option>
                <option value="learning">{t.calendar.learning}</option>
                <option value="milestone">{t.calendar.milestone}</option>
                <option value="reminder">{t.calendar.reminder}</option>
              </select>
            </Field>
            <Field label={t.common.date}>
              <input
                type="date"
                required
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.calendar.startTime}>
              <input
                type="time"
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label={t.calendar.endTime}>
              <input
                type="time"
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
          <Field label={t.calendar.location}>
            <input
              dir="auto"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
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

export const HabitsView: React.FC = () => {
  const { firebaseUser, isDemoMode, workspace, setWorkspace, refreshAll, lang, numberFormat, t } =
    useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Growth',
    frequency: 'daily' as Habit['frequency'],
    targetDaysPerWeek: 7,
  });

  const last7Days: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    last7Days.push(d.toISOString().slice(0, 10));
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    if (firebaseUser && !isDemoMode) {
      await apiRequest('/api/habits', { method: 'POST', body: JSON.stringify(form) });
      await refreshAll();
    } else {
      const created: Habit = {
        id: Date.now(),
        ...form,
        isActive: true,
        records: [],
        streak: 0,
      };
      setWorkspace((prev) => ({ ...prev, habits: [...prev.habits, created] }));
    }
    setForm({ title: '', description: '', category: 'Growth', frequency: 'daily', targetDaysPerWeek: 7 });
    setModalOpen(false);
  };

  const handleToggleDate = async (habitId: number, dateStr: string) => {
    if (firebaseUser && !isDemoMode) {
      await apiRequest(`/api/habits/${habitId}/toggle`, {
        method: 'POST',
        body: JSON.stringify({ date: dateStr }),
      });
      await refreshAll();
    } else {
      setWorkspace((prev) => ({
        ...prev,
        habits: prev.habits.map((h) => {
          if (h.id !== habitId) return h;
          const exists = h.records.some((r) => r.recordDate === dateStr);
          const nextRecords = exists
            ? h.records.filter((r) => r.recordDate !== dateStr)
            : [...h.records, { id: Date.now(), habitId, recordDate: dateStr, completed: true }];
          return {
            ...h,
            records: nextRecords,
            streak: exists ? Math.max(0, h.streak - 1) : h.streak + 1,
          };
        }),
      }));
    }
  };

  const handleDelete = async (id: number) => {
    if (firebaseUser && !isDemoMode) {
      await apiRequest(`/api/habits/${id}`, { method: 'DELETE' });
      await refreshAll();
    } else {
      setWorkspace((prev) => ({ ...prev, habits: prev.habits.filter((h) => h.id !== id) }));
    }
  };

  const chartData = last7Days.map((d) => ({
    date: d.slice(5),
    completed: workspace.habits.reduce(
      (sum, h) => sum + (h.records.some((r) => r.recordDate === d) ? 1 : 0),
      0
    ),
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.habits.title}
        action={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" />
            {t.habits.newHabit}
          </Button>
        }
      />

      {workspace.habits.length === 0 ? (
        <EmptyState
          title={t.common.emptyTitle}
          action={
            <Button variant="secondary" onClick={() => setModalOpen(true)}>
              {t.habits.newHabit}
            </Button>
          }
        />
      ) : (
        <>
          <Panel className="p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                  <tr>
                    <th className="text-start py-3 px-4 font-medium">{t.common.title}</th>
                    <th className="text-start py-3 px-4 font-medium">{t.habits.streak}</th>
                    {last7Days.map((d) => (
                      <th key={d} className="text-center py-3 px-2 font-mono font-medium">
                        {d.slice(5)}
                      </th>
                    ))}
                    <th className="text-end py-3 px-4 font-medium">{t.common.delete}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {workspace.habits.map((h) => (
                    <tr key={h.id}>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900 dark:text-slate-100" dir="auto">
                          {h.title}
                        </p>
                        <MetaLine items={[h.category, t.habits[h.frequency]]} />
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs">
                        {formatNumber(h.streak, lang, numberFormat)}
                      </td>
                      {last7Days.map((d) => {
                        const done = h.records.some((r) => r.recordDate === d);
                        return (
                          <td key={d} className="py-3 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleToggleDate(h.id, d)}
                              className={`w-7 h-7 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                                done
                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                              }`}
                            >
                              {done ? '✓' : '·'}
                            </button>
                          </td>
                        );
                      })}
                      <td className="py-3 px-4 text-end">
                        <button
                          type="button"
                          onClick={() => handleDelete(h.id)}
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
              {t.habits.last7Days}
            </h2>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#64748b" />
                  <YAxis tick={{ fontSize: 12 }} stroke="#64748b" allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="completed" fill="#10B981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        </>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t.habits.newHabit}>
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
            <input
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
            <Field label={t.habits.targetDays}>
              <input
                type="number"
                min={1}
                max={7}
                value={form.targetDaysPerWeek}
                onChange={(e) => setForm({ ...form, targetDaysPerWeek: Number(e.target.value) })}
                className={inputClass}
              />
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
