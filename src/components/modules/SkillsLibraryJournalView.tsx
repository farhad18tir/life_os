import React, { useState } from 'react';
import { Lock, Plus, Star, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { apiRequest } from '../../lib/apiClient.ts';
import { formatDateLocalized, formatNumber } from '../../lib/formatters.ts';
import { Book, JournalEntry, LearningActivity, MediaItem, Skill } from '../../types/lifeos.ts';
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

export const SkillsView: React.FC = () => {
  const { firebaseUser, isDemoMode, workspace, setWorkspace, refreshAll, lang, numberFormat, t } =
    useApp();

  const [skillModal, setSkillModal] = useState(false);
  const [learnModal, setLearnModal] = useState(false);

  const [skillForm, setSkillForm] = useState({
    name: '',
    category: 'Engineering',
    currentLevel: 40,
    targetLevel: 90,
    description: '',
    evidence: '',
    isPublic: true,
  });

  const [learnForm, setLearnForm] = useState({
    title: '',
    activityType: 'course' as LearningActivity['activityType'],
    provider: '',
    durationMinutes: 60,
    progress: 50,
    status: 'in_progress' as LearningActivity['status'],
    skillId: '',
    goalId: '',
    activityDate: new Date().toISOString().slice(0, 10),
  });

  const handleCreateSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!skillForm.name.trim()) return;
    if (firebaseUser && !isDemoMode) {
      await apiRequest('/api/skills', { method: 'POST', body: JSON.stringify(skillForm) });
      await refreshAll();
    } else {
      const created: Skill = { id: Date.now(), ...skillForm };
      setWorkspace((prev) => ({ ...prev, skills: [created, ...prev.skills] }));
    }
    setSkillForm({
      name: '',
      category: 'Engineering',
      currentLevel: 40,
      targetLevel: 90,
      description: '',
      evidence: '',
      isPublic: true,
    });
    setSkillModal(false);
  };

  const handleCreateLearning = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!learnForm.title.trim()) return;
    const payload = {
      ...learnForm,
      skillId: learnForm.skillId ? Number(learnForm.skillId) : null,
      goalId: learnForm.goalId ? Number(learnForm.goalId) : null,
      projectId: null,
      resourceUrl: '',
      notes: '',
    };
    if (firebaseUser && !isDemoMode) {
      await apiRequest('/api/learning', { method: 'POST', body: JSON.stringify(payload) });
      await refreshAll();
    } else {
      setWorkspace((prev) => ({
        ...prev,
        learningActivities: [{ id: Date.now(), ...payload }, ...prev.learningActivities],
      }));
    }
    setLearnForm({
      title: '',
      activityType: 'course',
      provider: '',
      durationMinutes: 60,
      progress: 50,
      status: 'in_progress',
      skillId: '',
      goalId: '',
      activityDate: new Date().toISOString().slice(0, 10),
    });
    setLearnModal(false);
  };

  const handleDeleteSkill = async (id: number) => {
    if (firebaseUser && !isDemoMode) {
      await apiRequest(`/api/skills/${id}`, { method: 'DELETE' });
      await refreshAll();
    } else {
      setWorkspace((prev) => ({ ...prev, skills: prev.skills.filter((s) => s.id !== id) }));
    }
  };

  const handleDeleteLearning = async (id: number) => {
    if (firebaseUser && !isDemoMode) {
      await apiRequest(`/api/learning/${id}`, { method: 'DELETE' });
      await refreshAll();
    } else {
      setWorkspace((prev) => ({
        ...prev,
        learningActivities: prev.learningActivities.filter((l) => l.id !== id),
      }));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.skills.title}
        action={
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={() => setLearnModal(true)}>
              <Plus className="w-4 h-4" />
              {t.skills.newLearning}
            </Button>
            <Button onClick={() => setSkillModal(true)}>
              <Plus className="w-4 h-4" />
              {t.skills.newSkill}
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel className="space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t.portfolio.skillsOverview}
          </h2>
          {workspace.skills.length === 0 ? (
            <EmptyState title={t.common.emptyTitle} />
          ) : (
            <div className="space-y-4">
              {workspace.skills.map((s) => (
                <div key={s.id} className="space-y-1.5 pb-3 border-b last:border-b-0 border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100" dir="auto">
                        {s.name}
                      </p>
                      <MetaLine items={[s.category, s.isPublic ? t.common.publicLabel : t.common.privateLabel]} />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {formatNumber(s.currentLevel, lang, numberFormat)}% /{' '}
                        {formatNumber(s.targetLevel, lang, numberFormat)}%
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteSkill(s.id)}
                        className="text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <ProgressBar value={s.currentLevel} />
                  {s.evidence && (
                    <p className="text-xs text-slate-500 dark:text-slate-400" dir="auto">
                      {s.evidence}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel className="space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t.skills.newLearning}
          </h2>
          {workspace.learningActivities.length === 0 ? (
            <EmptyState title={t.common.emptyTitle} />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {workspace.learningActivities.map((l) => {
                const skill = workspace.skills.find((s) => s.id === l.skillId);
                return (
                  <div key={l.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100" dir="auto">
                        {l.title}
                      </p>
                      <MetaLine
                        items={[
                          l.activityType,
                          l.provider,
                          skill?.name,
                          `${formatNumber(l.durationMinutes, lang, numberFormat)} min`,
                          l.status,
                        ]}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteLearning(l.id)}
                      className="text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
      </div>

      <Modal open={skillModal} onClose={() => setSkillModal(false)} title={t.skills.newSkill}>
        <form onSubmit={handleCreateSkill} className="space-y-4">
          <Field label={t.common.title}>
            <input
              required
              dir="auto"
              value={skillForm.name}
              onChange={(e) => setSkillForm({ ...skillForm, name: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label={t.common.category}>
            <input
              value={skillForm.category}
              onChange={(e) => setSkillForm({ ...skillForm, category: e.target.value })}
              className={inputClass}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.skills.currentLevel}>
              <input
                type="number"
                min={0}
                max={100}
                value={skillForm.currentLevel}
                onChange={(e) => setSkillForm({ ...skillForm, currentLevel: Number(e.target.value) })}
                className={inputClass}
              />
            </Field>
            <Field label={t.skills.targetLevel}>
              <input
                type="number"
                min={0}
                max={100}
                value={skillForm.targetLevel}
                onChange={(e) => setSkillForm({ ...skillForm, targetLevel: Number(e.target.value) })}
                className={inputClass}
              />
            </Field>
          </div>
          <Field label={t.skills.evidence}>
            <input
              dir="auto"
              value={skillForm.evidence}
              onChange={(e) => setSkillForm({ ...skillForm, evidence: e.target.value })}
              className={inputClass}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setSkillModal(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.create}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={learnModal} onClose={() => setLearnModal(false)} title={t.skills.newLearning}>
        <form onSubmit={handleCreateLearning} className="space-y-4">
          <Field label={t.common.title}>
            <input
              required
              dir="auto"
              value={learnForm.title}
              onChange={(e) => setLearnForm({ ...learnForm, title: e.target.value })}
              className={inputClass}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.skills.activityType}>
              <select
                value={learnForm.activityType}
                onChange={(e) =>
                  setLearnForm({
                    ...learnForm,
                    activityType: e.target.value as LearningActivity['activityType'],
                  })
                }
                className={inputClass}
              >
                <option value="course">course</option>
                <option value="book">book</option>
                <option value="tutorial">tutorial</option>
                <option value="exercise">exercise</option>
                <option value="research">research</option>
                <option value="certification">certification</option>
                <option value="project">project</option>
              </select>
            </Field>
            <Field label={t.skills.durationMinutes}>
              <input
                type="number"
                min={0}
                value={learnForm.durationMinutes}
                onChange={(e) => setLearnForm({ ...learnForm, durationMinutes: Number(e.target.value) })}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.common.linkedSkill}>
              <select
                value={learnForm.skillId}
                onChange={(e) => setLearnForm({ ...learnForm, skillId: e.target.value })}
                className={inputClass}
              >
                <option value="">{t.common.none}</option>
                {workspace.skills.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t.skills.provider}>
              <input
                value={learnForm.provider}
                onChange={(e) => setLearnForm({ ...learnForm, provider: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setLearnModal(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.create}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export const LibraryView: React.FC = () => {
  const { firebaseUser, isDemoMode, workspace, setWorkspace, refreshAll, lang, numberFormat, t } =
    useApp();

  const [tab, setTab] = useState<'books' | 'media'>('books');
  const [bookModal, setBookModal] = useState(false);
  const [mediaModal, setMediaModal] = useState(false);

  const [bookForm, setBookForm] = useState({
    title: '',
    author: '',
    category: 'Non-Fiction',
    language: 'English',
    publicationYear: 2024,
    status: 'want_to_read' as Book['status'],
    rating: 4,
    keyInsights: '',
    goalId: '',
  });

  const [mediaForm, setMediaForm] = useState({
    title: '',
    mediaType: 'movie' as MediaItem['mediaType'],
    releaseYear: 2024,
    genre: '',
    language: 'English',
    status: 'want_to_watch' as MediaItem['status'],
    rating: 4,
    notes: '',
    isFavorite: false,
  });

  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookForm.title.trim()) return;
    const payload = { ...bookForm, goalId: bookForm.goalId ? Number(bookForm.goalId) : null };
    if (firebaseUser && !isDemoMode) {
      await apiRequest('/api/books', { method: 'POST', body: JSON.stringify(payload) });
      await refreshAll();
    } else {
      const created: Book = {
        id: Date.now(),
        ...payload,
        startDate: '',
        completionDate: '',
        review: '',
        notes: '',
      };
      setWorkspace((prev) => ({ ...prev, books: [created, ...prev.books] }));
    }
    setBookForm({
      title: '',
      author: '',
      category: 'Non-Fiction',
      language: 'English',
      publicationYear: 2024,
      status: 'want_to_read',
      rating: 4,
      keyInsights: '',
      goalId: '',
    });
    setBookModal(false);
  };

  const handleAddMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaForm.title.trim()) return;
    if (firebaseUser && !isDemoMode) {
      await apiRequest('/api/media', { method: 'POST', body: JSON.stringify(mediaForm) });
      await refreshAll();
    } else {
      const created: MediaItem = { id: Date.now(), ...mediaForm, review: '', watchedDate: '' };
      setWorkspace((prev) => ({ ...prev, media: [created, ...prev.media] }));
    }
    setMediaForm({
      title: '',
      mediaType: 'movie',
      releaseYear: 2024,
      genre: '',
      language: 'English',
      status: 'want_to_watch',
      rating: 4,
      notes: '',
      isFavorite: false,
    });
    setMediaModal(false);
  };

  const handleDeleteBook = async (id: number) => {
    if (firebaseUser && !isDemoMode) {
      await apiRequest(`/api/books/${id}`, { method: 'DELETE' });
      await refreshAll();
    } else {
      setWorkspace((prev) => ({ ...prev, books: prev.books.filter((b) => b.id !== id) }));
    }
  };

  const handleDeleteMedia = async (id: number) => {
    if (firebaseUser && !isDemoMode) {
      await apiRequest(`/api/media/${id}`, { method: 'DELETE' });
      await refreshAll();
    } else {
      setWorkspace((prev) => ({ ...prev, media: prev.media.filter((m) => m.id !== id) }));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.library.title}
        action={
          <div className="flex items-center gap-2">
            <SegmentedTabs
              value={tab}
              onChange={(v) => setTab(v as 'books' | 'media')}
              options={[
                { value: 'books', label: t.library.booksTab },
                { value: 'media', label: t.library.mediaTab },
              ]}
            />
            <Button onClick={() => (tab === 'books' ? setBookModal(true) : setMediaModal(true))}>
              <Plus className="w-4 h-4" />
              {tab === 'books' ? t.library.newBook : t.library.newMedia}
            </Button>
          </div>
        }
      />

      {tab === 'books' &&
        (workspace.books.length === 0 ? (
          <EmptyState title={t.common.emptyTitle} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {workspace.books.map((b) => (
              <Panel key={b.id} className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100" dir="auto">
                      {b.title}
                    </h3>
                    <MetaLine
                      className="mt-0.5"
                      items={[
                        b.author,
                        b.category,
                        b.publicationYear ? formatNumber(b.publicationYear, lang, numberFormat) : null,
                        t.library[b.status],
                      ]}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteBook(b.id)}
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                {b.rating > 0 && (
                  <div className="flex items-center gap-1 text-amber-500">
                    {Array.from({ length: b.rating }).map((_, idx) => (
                      <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                    ))}
                  </div>
                )}
                {b.keyInsights && (
                  <p className="text-sm text-slate-600 dark:text-slate-400" dir="auto">
                    {b.keyInsights}
                  </p>
                )}
              </Panel>
            ))}
          </div>
        ))}

      {tab === 'media' &&
        (workspace.media.length === 0 ? (
          <EmptyState title={t.common.emptyTitle} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {workspace.media.map((m) => (
              <Panel key={m.id} className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100" dir="auto">
                      {m.title}
                    </h3>
                    <MetaLine
                      className="mt-0.5"
                      items={[
                        m.mediaType,
                        m.genre,
                        m.releaseYear ? formatNumber(m.releaseYear, lang, numberFormat) : null,
                        t.library[m.status],
                      ]}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteMedia(m.id)}
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                {m.notes && (
                  <p className="text-sm text-slate-600 dark:text-slate-400" dir="auto">
                    {m.notes}
                  </p>
                )}
              </Panel>
            ))}
          </div>
        ))}

      <Modal open={bookModal} onClose={() => setBookModal(false)} title={t.library.newBook}>
        <form onSubmit={handleAddBook} className="space-y-4">
          <Field label={t.common.title}>
            <input
              required
              dir="auto"
              value={bookForm.title}
              onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })}
              className={inputClass}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.library.author}>
              <input
                required
                dir="auto"
                value={bookForm.author}
                onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label={t.common.status}>
              <select
                value={bookForm.status}
                onChange={(e) => setBookForm({ ...bookForm, status: e.target.value as Book['status'] })}
                className={inputClass}
              >
                <option value="want_to_read">{t.library.want_to_read}</option>
                <option value="reading">{t.library.reading}</option>
                <option value="completed">{t.library.completed}</option>
                <option value="paused">{t.library.paused}</option>
                <option value="abandoned">{t.library.abandoned}</option>
              </select>
            </Field>
          </div>
          <Field label={t.library.keyInsights}>
            <textarea
              rows={3}
              dir="auto"
              value={bookForm.keyInsights}
              onChange={(e) => setBookForm({ ...bookForm, keyInsights: e.target.value })}
              className={inputClass}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setBookModal(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.create}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={mediaModal} onClose={() => setMediaModal(false)} title={t.library.newMedia}>
        <form onSubmit={handleAddMedia} className="space-y-4">
          <Field label={t.common.title}>
            <input
              required
              dir="auto"
              value={mediaForm.title}
              onChange={(e) => setMediaForm({ ...mediaForm, title: e.target.value })}
              className={inputClass}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.library.mediaType}>
              <select
                value={mediaForm.mediaType}
                onChange={(e) =>
                  setMediaForm({ ...mediaForm, mediaType: e.target.value as MediaItem['mediaType'] })
                }
                className={inputClass}
              >
                <option value="movie">movie</option>
                <option value="series">series</option>
                <option value="documentary">documentary</option>
                <option value="other">other</option>
              </select>
            </Field>
            <Field label={t.common.status}>
              <select
                value={mediaForm.status}
                onChange={(e) =>
                  setMediaForm({ ...mediaForm, status: e.target.value as MediaItem['status'] })
                }
                className={inputClass}
              >
                <option value="want_to_watch">{t.library.want_to_watch}</option>
                <option value="watching">{t.library.watching}</option>
                <option value="completed">{t.library.completed}</option>
                <option value="paused">{t.library.paused}</option>
                <option value="dropped">{t.library.dropped}</option>
              </select>
            </Field>
          </div>
          <Field label={t.common.notes}>
            <textarea
              rows={2}
              dir="auto"
              value={mediaForm.notes}
              onChange={(e) => setMediaForm({ ...mediaForm, notes: e.target.value })}
              className={inputClass}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setMediaModal(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.create}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export const JournalView: React.FC = () => {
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

  const [typeFilter, setTypeFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    content: '',
    entryType: 'daily' as JournalEntry['entryType'],
    category: 'General',
    entryDate: new Date().toISOString().slice(0, 10),
    goalId: '',
    projectId: '',
  });

  const filtered = workspace.journalEntries.filter(
    (j) => typeFilter === 'all' || j.entryType === typeFilter
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const payload = {
      ...form,
      goalId: form.goalId ? Number(form.goalId) : null,
      projectId: form.projectId ? Number(form.projectId) : null,
      isPrivate: true,
    };

    if (firebaseUser && !isDemoMode) {
      await apiRequest('/api/journal', { method: 'POST', body: JSON.stringify(payload) });
      await refreshAll();
    } else {
      setWorkspace((prev) => ({
        ...prev,
        journalEntries: [{ id: Date.now(), ...payload }, ...prev.journalEntries],
      }));
    }
    setForm({
      title: '',
      content: '',
      entryType: 'daily',
      category: 'General',
      entryDate: new Date().toISOString().slice(0, 10),
      goalId: '',
      projectId: '',
    });
    setModalOpen(false);
  };

  const handleDelete = async (id: number) => {
    if (firebaseUser && !isDemoMode) {
      await apiRequest(`/api/journal/${id}`, { method: 'DELETE' });
      await refreshAll();
    } else {
      setWorkspace((prev) => ({
        ...prev,
        journalEntries: prev.journalEntries.filter((j) => j.id !== id),
      }));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.journal.title}
        action={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" />
            {t.journal.newEntry}
          </Button>
        }
      />

      <SegmentedTabs
        value={typeFilter}
        onChange={setTypeFilter}
        options={[
          { value: 'all', label: t.common.all },
          { value: 'daily', label: t.journal.daily },
          { value: 'reflection', label: t.journal.reflection },
          { value: 'idea', label: t.journal.idea },
          { value: 'research', label: t.journal.research },
          { value: 'learning', label: t.journal.learning },
        ]}
      />

      {filtered.length === 0 ? (
        <EmptyState title={t.common.emptyTitle} />
      ) : (
        <div className="space-y-4">
          {filtered.map((entry) => {
            const proj = workspace.projects.find((p) => p.id === entry.projectId);
            const goal = workspace.goals.find((g) => g.id === entry.goalId);
            return (
              <Panel key={entry.id} className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100" dir="auto">
                      {entry.title}
                    </h3>
                    <MetaLine
                      className="mt-1"
                      items={[
                        formatDateLocalized(entry.entryDate, lang, calendarSystem, numberFormat),
                        t.journal[entry.entryType],
                        entry.category,
                        proj?.title,
                        goal?.title,
                        t.journal.privateBadge,
                      ]}
                    />
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                    <button
                      type="button"
                      onClick={() => handleDelete(entry.id)}
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap" dir="auto">
                  {entry.content}
                </p>
              </Panel>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t.journal.newEntry}>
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
            <Field label={t.journal.entryType}>
              <select
                value={form.entryType}
                onChange={(e) =>
                  setForm({ ...form, entryType: e.target.value as JournalEntry['entryType'] })
                }
                className={inputClass}
              >
                <option value="daily">{t.journal.daily}</option>
                <option value="reflection">{t.journal.reflection}</option>
                <option value="idea">{t.journal.idea}</option>
                <option value="research">{t.journal.research}</option>
                <option value="learning">{t.journal.learning}</option>
                <option value="project_note">{t.journal.project_note}</option>
              </select>
            </Field>
            <Field label={t.common.date}>
              <input
                type="date"
                required
                value={form.entryDate}
                onChange={(e) => setForm({ ...form, entryDate: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
          <Field label={t.journal.content}>
            <textarea
              rows={5}
              dir="auto"
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              className={inputClass}
            />
          </Field>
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
