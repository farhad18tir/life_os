import React, { useEffect, useState } from 'react';
import { ExternalLink, Globe, Plus, Trash2, Upload } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../../context/AppContext.tsx';
import { getTranslations } from '../../i18n/translations.ts';
import { apiRequest } from '../../lib/apiClient.ts';
import { AppLanguage, CalendarSystem, formatNumber, NumberFormat } from '../../lib/formatters.ts';
import {
  Achievement,
  Certificate,
  Education,
  PortfolioItem,
  ProfileData,
  Project,
  Skill,
  WorkExperience,
} from '../../types/lifeos.ts';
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

export const ProfileView: React.FC = () => {
  const { firebaseUser, isDemoMode, profile, setProfile, credentials, setCredentials, workspace, setWorkspace, refreshAll, setBannerMessage, t } =
    useApp();

  const [draft, setDraft] = useState<ProfileData>(profile);
  const [techInput, setTechInput] = useState(profile.technicalSkills.join(', '));
  const [softInput, setSoftInput] = useState(profile.softSkills.join(', '));
  const [interestsInput, setInterestsInput] = useState(profile.interests.join(', '));
  const [saving, setSaving] = useState(false);

  const [credModal, setCredModal] = useState<'edu' | 'exp' | 'cert' | 'ach' | null>(null);
  const [eduForm, setEduForm] = useState({ institution: '', degree: '', fieldOfStudy: '', startDate: '', endDate: '', description: '', isPublic: true });
  const [expForm, setExpForm] = useState({ company: '', role: '', location: '', startDate: '', endDate: '', isCurrent: false, description: '', isPublic: true });
  const [certForm, setCertForm] = useState({ title: '', issuer: '', issueDate: '', credentialId: '', credentialUrl: '', isPublic: true });
  const [achForm, setAchForm] = useState({ title: '', description: '', date: '', category: 'Career', isPublic: true });

  useEffect(() => {
    setDraft(profile);
    setTechInput(profile.technicalSkills.join(', '));
    setSoftInput(profile.softSkills.join(', '));
    setInterestsInput(profile.interests.join(', '));
  }, [profile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated: ProfileData = {
      ...draft,
      technicalSkills: techInput.split(',').map((s) => s.trim()).filter(Boolean),
      softSkills: softInput.split(',').map((s) => s.trim()).filter(Boolean),
      interests: interestsInput.split(',').map((s) => s.trim()).filter(Boolean),
    };

    if (firebaseUser && !isDemoMode) {
      setSaving(true);
      try {
        const res = await apiRequest<ProfileData>('/api/profile', {
          method: 'PATCH',
          body: JSON.stringify(updated),
        });
        setProfile(res);
        setBannerMessage(t.common.save);
      } finally {
        setSaving(false);
      }
    } else {
      setProfile(updated);
      setBannerMessage(t.common.save);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (firebaseUser && !isDemoMode) {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('entityType', 'avatar');
      fd.append('isPublic', 'true');
      const res = await apiRequest<{ url: string }>('/api/uploads', {
        method: 'POST',
        body: fd,
      });
      setDraft((d) => ({ ...d, avatarUrl: res.url }));
      await apiRequest('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ avatarUrl: res.url }),
      });
      await refreshAll();
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setDraft((d) => ({ ...d, avatarUrl: reader.result as string }));
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAddEdu = async (e: React.FormEvent) => {
    e.preventDefault();
    if (firebaseUser && !isDemoMode) {
      await apiRequest('/api/educations', { method: 'POST', body: JSON.stringify(eduForm) });
      await refreshAll();
    } else {
      setCredentials((c) => ({ ...c, educations: [...c.educations, { id: Date.now(), ...eduForm }] }));
    }
    setEduForm({ institution: '', degree: '', fieldOfStudy: '', startDate: '', endDate: '', description: '', isPublic: true });
    setCredModal(null);
  };

  const handleAddExp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (firebaseUser && !isDemoMode) {
      await apiRequest('/api/experiences', { method: 'POST', body: JSON.stringify(expForm) });
      await refreshAll();
    } else {
      setCredentials((c) => ({ ...c, workExperiences: [...c.workExperiences, { id: Date.now(), ...expForm }] }));
    }
    setExpForm({ company: '', role: '', location: '', startDate: '', endDate: '', isCurrent: false, description: '', isPublic: true });
    setCredModal(null);
  };

  const handleAddCert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (firebaseUser && !isDemoMode) {
      await apiRequest('/api/certificates', { method: 'POST', body: JSON.stringify(certForm) });
      await refreshAll();
    } else {
      setCredentials((c) => ({ ...c, certificates: [...c.certificates, { id: Date.now(), ...certForm }] }));
    }
    setCertForm({ title: '', issuer: '', issueDate: '', credentialId: '', credentialUrl: '', isPublic: true });
    setCredModal(null);
  };

  const handleAddAch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (firebaseUser && !isDemoMode) {
      await apiRequest('/api/achievements', { method: 'POST', body: JSON.stringify(achForm) });
      await refreshAll();
    } else {
      setWorkspace((w) => ({
        ...w,
        achievements: [...w.achievements, { id: Date.now(), ...achForm, goalId: null, projectId: null }],
      }));
    }
    setAchForm({ title: '', description: '', date: '', category: 'Career', isPublic: true });
    setCredModal(null);
  };

  const handleDeleteCredential = async (type: 'educations' | 'experiences' | 'certificates' | 'achievements', id: number) => {
    if (firebaseUser && !isDemoMode) {
      await apiRequest(`/api/${type}/${id}`, { method: 'DELETE' });
      await refreshAll();
    } else if (type === 'achievements') {
      setWorkspace((w) => ({ ...w, achievements: w.achievements.filter((a) => a.id !== id) }));
    } else {
      const key = type === 'experiences' ? 'workExperiences' : type;
      setCredentials((c) => ({ ...c, [key]: c[key].filter((item) => item.id !== id) }));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t.profile.title} />

      <form onSubmit={handleSaveProfile} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Panel className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0">
              {draft.avatarUrl ? (
                <img
                  src={draft.avatarUrl}
                  alt={draft.fullName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-lg font-semibold text-slate-500">
                  {(draft.fullName || 'L').slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>
            <label className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{t.common.uploadFile}</span>
              <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
            </label>
          </div>

          <Field label={t.profile.fullName}>
            <input
              dir="auto"
              value={draft.fullName}
              onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label={t.profile.headline}>
            <input
              dir="auto"
              value={draft.headline}
              onChange={(e) => setDraft({ ...draft, headline: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label={t.profile.location}>
            <input
              dir="auto"
              value={draft.location}
              onChange={(e) => setDraft({ ...draft, location: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label={t.profile.contactEmail}>
            <input
              type="email"
              value={draft.contactEmail}
              onChange={(e) => setDraft({ ...draft, contactEmail: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label={t.profile.website}>
            <input
              value={draft.website}
              onChange={(e) => setDraft({ ...draft, website: e.target.value })}
              className={inputClass}
            />
          </Field>
        </Panel>

        <Panel className="lg:col-span-2 space-y-4">
          <Field label={t.profile.shortIntro}>
            <textarea
              rows={2}
              dir="auto"
              value={draft.shortIntro}
              onChange={(e) => setDraft({ ...draft, shortIntro: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label={t.profile.biography}>
            <textarea
              rows={4}
              dir="auto"
              value={draft.biography}
              onChange={(e) => setDraft({ ...draft, biography: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label={t.profile.technicalSkills}>
            <input
              dir="auto"
              value={techInput}
              onChange={(e) => setTechInput(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label={t.profile.softSkills}>
            <input
              dir="auto"
              value={softInput}
              onChange={(e) => setSoftInput(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label={t.profile.interests}>
            <input
              dir="auto"
              value={interestsInput}
              onChange={(e) => setInterestsInput(e.target.value)}
              className={inputClass}
            />
          </Field>
          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={saving}>
              {t.common.save}
            </Button>
          </div>
        </Panel>
      </form>

      {/* Credentials Sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Panel className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">{t.profile.experience}</h2>
            <Button size="sm" variant="secondary" onClick={() => setCredModal('exp')}>
              <Plus className="w-3.5 h-3.5" />
              {t.common.add}
            </Button>
          </div>
          {credentials.workExperiences.map((w) => (
            <div key={w.id} className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-between gap-2">
              <div>
                <p className="text-sm font-medium" dir="auto">{w.role} · {w.company}</p>
                <MetaLine items={[w.location, `${w.startDate}–${w.isCurrent ? 'Present' : w.endDate}`, w.isPublic ? t.common.publicLabel : t.common.privateLabel]} />
              </div>
              <button type="button" onClick={() => handleDeleteCredential('experiences', w.id)} className="text-slate-400 hover:text-red-600 cursor-pointer">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </Panel>

        <Panel className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">{t.profile.education}</h2>
            <Button size="sm" variant="secondary" onClick={() => setCredModal('edu')}>
              <Plus className="w-3.5 h-3.5" />
              {t.common.add}
            </Button>
          </div>
          {credentials.educations.map((ed) => (
            <div key={ed.id} className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-between gap-2">
              <div>
                <p className="text-sm font-medium" dir="auto">{ed.degree} {ed.fieldOfStudy}</p>
                <MetaLine items={[ed.institution, `${ed.startDate}–${ed.endDate}`, ed.isPublic ? t.common.publicLabel : t.common.privateLabel]} />
              </div>
              <button type="button" onClick={() => handleDeleteCredential('educations', ed.id)} className="text-slate-400 hover:text-red-600 cursor-pointer">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </Panel>

        <Panel className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">{t.profile.certificates}</h2>
            <Button size="sm" variant="secondary" onClick={() => setCredModal('cert')}>
              <Plus className="w-3.5 h-3.5" />
              {t.common.add}
            </Button>
          </div>
          {credentials.certificates.map((c) => (
            <div key={c.id} className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-between gap-2">
              <div>
                <p className="text-sm font-medium" dir="auto">{c.title}</p>
                <MetaLine items={[c.issuer, c.issueDate, c.credentialId]} />
              </div>
              <button type="button" onClick={() => handleDeleteCredential('certificates', c.id)} className="text-slate-400 hover:text-red-600 cursor-pointer">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </Panel>

        <Panel className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">{t.profile.achievements}</h2>
            <Button size="sm" variant="secondary" onClick={() => setCredModal('ach')}>
              <Plus className="w-3.5 h-3.5" />
              {t.common.add}
            </Button>
          </div>
          {workspace.achievements.map((a) => (
            <div key={a.id} className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-between gap-2">
              <div>
                <p className="text-sm font-medium" dir="auto">{a.title}</p>
                <MetaLine items={[a.category, a.date, a.isPublic ? t.common.publicLabel : t.common.privateLabel]} />
              </div>
              <button type="button" onClick={() => handleDeleteCredential('achievements', a.id)} className="text-slate-400 hover:text-red-600 cursor-pointer">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </Panel>
      </div>

      {/* Credential Modals */}
      <Modal open={credModal === 'edu'} onClose={() => setCredModal(null)} title={t.profile.addEducation}>
        <form onSubmit={handleAddEdu} className="space-y-3">
          <Field label="Institution"><input required value={eduForm.institution} onChange={(e) => setEduForm({ ...eduForm, institution: e.target.value })} className={inputClass} /></Field>
          <Field label="Degree"><input required value={eduForm.degree} onChange={(e) => setEduForm({ ...eduForm, degree: e.target.value })} className={inputClass} /></Field>
          <Field label="Field of Study"><input value={eduForm.fieldOfStudy} onChange={(e) => setEduForm({ ...eduForm, fieldOfStudy: e.target.value })} className={inputClass} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.common.startDate}><input value={eduForm.startDate} onChange={(e) => setEduForm({ ...eduForm, startDate: e.target.value })} className={inputClass} /></Field>
            <Field label={t.common.targetDate}><input value={eduForm.endDate} onChange={(e) => setEduForm({ ...eduForm, endDate: e.target.value })} className={inputClass} /></Field>
          </div>
          <Button type="submit">{t.common.save}</Button>
        </form>
      </Modal>

      <Modal open={credModal === 'exp'} onClose={() => setCredModal(null)} title={t.profile.addExperience}>
        <form onSubmit={handleAddExp} className="space-y-3">
          <Field label="Company"><input required value={expForm.company} onChange={(e) => setExpForm({ ...expForm, company: e.target.value })} className={inputClass} /></Field>
          <Field label="Role"><input required value={expForm.role} onChange={(e) => setExpForm({ ...expForm, role: e.target.value })} className={inputClass} /></Field>
          <Field label={t.profile.location}><input value={expForm.location} onChange={(e) => setExpForm({ ...expForm, location: e.target.value })} className={inputClass} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.common.startDate}><input value={expForm.startDate} onChange={(e) => setExpForm({ ...expForm, startDate: e.target.value })} className={inputClass} /></Field>
            <Field label={t.common.targetDate}><input value={expForm.endDate} onChange={(e) => setExpForm({ ...expForm, endDate: e.target.value })} className={inputClass} /></Field>
          </div>
          <Button type="submit">{t.common.save}</Button>
        </form>
      </Modal>

      <Modal open={credModal === 'cert'} onClose={() => setCredModal(null)} title={t.profile.addCertificate}>
        <form onSubmit={handleAddCert} className="space-y-3">
          <Field label={t.common.title}><input required value={certForm.title} onChange={(e) => setCertForm({ ...certForm, title: e.target.value })} className={inputClass} /></Field>
          <Field label="Issuer"><input required value={certForm.issuer} onChange={(e) => setCertForm({ ...certForm, issuer: e.target.value })} className={inputClass} /></Field>
          <Field label={t.common.date}><input value={certForm.issueDate} onChange={(e) => setCertForm({ ...certForm, issueDate: e.target.value })} className={inputClass} /></Field>
          <Button type="submit">{t.common.save}</Button>
        </form>
      </Modal>

      <Modal open={credModal === 'ach'} onClose={() => setCredModal(null)} title={t.profile.addAchievement}>
        <form onSubmit={handleAddAch} className="space-y-3">
          <Field label={t.common.title}><input required value={achForm.title} onChange={(e) => setAchForm({ ...achForm, title: e.target.value })} className={inputClass} /></Field>
          <Field label={t.common.description}><textarea rows={2} value={achForm.description} onChange={(e) => setAchForm({ ...achForm, description: e.target.value })} className={inputClass} /></Field>
          <Field label={t.common.date}><input value={achForm.date} onChange={(e) => setAchForm({ ...achForm, date: e.target.value })} className={inputClass} /></Field>
          <Button type="submit">{t.common.save}</Button>
        </form>
      </Modal>
    </div>
  );
};

export const PortfolioBuilderView: React.FC<{ onOpenPublicPortfolio: () => void }> = ({
  onOpenPublicPortfolio,
}) => {
  const { firebaseUser, isDemoMode, profile, setProfile, setBannerMessage, t } = useApp();
  const [slug, setSlug] = useState(profile.portfolioSlug || '');
  const [isPublic, setIsPublic] = useState(profile.isPortfolioPublic);
  const [portLang, setPortLang] = useState<AppLanguage>(profile.portfolioLang || 'en');
  const [vis, setVis] = useState<Record<string, boolean>>(profile.visibilityConfig || {});

  useEffect(() => {
    setSlug(profile.portfolioSlug || '');
    setIsPublic(profile.isPortfolioPublic);
    setPortLang(profile.portfolioLang || 'en');
    setVis(profile.visibilityConfig || {});
  }, [profile]);

  const sections = [
    'biography',
    'skills',
    'education',
    'experience',
    'projects',
    'achievements',
    'certificates',
    'publications',
    'interests',
    'contact',
    'socialLinks',
  ];

  const handleSave = async () => {
    const cleanSlug = slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    const patch = {
      portfolioSlug: cleanSlug || 'member',
      isPortfolioPublic: isPublic,
      portfolioLang: portLang,
      visibilityConfig: vis,
    };

    if (firebaseUser && !isDemoMode) {
      const updated = await apiRequest<ProfileData>('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setProfile(updated);
    } else {
      setProfile((prev) => ({ ...prev, ...patch }));
    }
    setBannerMessage(t.common.save);
  };

  const publicUrl = `${window.location.origin}/?portfolio=${encodeURIComponent(slug || 'demo')}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.portfolio.title}
        action={
          <Button onClick={onOpenPublicPortfolio}>
            <ExternalLink className="w-4 h-4" />
            {t.portfolio.previewPublic}
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel className="space-y-4">
          <Field label={t.portfolio.publicUrl}>
            <input
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="your-name"
              className={inputClass}
            />
          </Field>
          <p className="text-xs font-mono text-slate-500 break-all">{publicUrl}</p>

          <label className="flex items-center gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
            />
            <span>{t.portfolio.enablePublic}</span>
          </label>

          <Field label={t.portfolio.preferredLang}>
            <select
              value={portLang}
              onChange={(e) => setPortLang(e.target.value as AppLanguage)}
              className={inputClass}
            >
              <option value="en">English (LTR)</option>
              <option value="de">Deutsch (LTR)</option>
              <option value="fa">فارسی (RTL)</option>
            </select>
          </Field>

          <div className="pt-2">
            <Button onClick={handleSave}>{t.common.save}</Button>
          </div>
        </Panel>

        <Panel className="space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t.portfolio.sectionVisibility}
          </h2>
          <div className="grid grid-cols-2 gap-2.5">
            {sections.map((sec) => (
              <label
                key={sec}
                className="flex items-center justify-between p-2.5 border border-slate-200 dark:border-slate-800 rounded-lg text-sm cursor-pointer"
              >
                <span className="capitalize">{sec}</span>
                <input
                  type="checkbox"
                  checked={vis[sec] !== false}
                  onChange={() => setVis((v) => ({ ...v, [sec]: !(v[sec] !== false) }))}
                />
              </label>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
};

export interface PublicPortfolioBundle {
  profile: Partial<ProfileData>;
  educations: Education[];
  workExperiences: WorkExperience[];
  certificates: Certificate[];
  achievements: Achievement[];
  skills: Skill[];
  projects: Project[];
  portfolioItems: PortfolioItem[];
}

export const PublicPortfolioPage: React.FC<{
  slug?: string;
  onBack?: () => void;
}> = ({ slug, onBack }) => {
  const { profile, credentials, workspace, lang: appLang } = useApp();
  const [remote, setRemote] = useState<PublicPortfolioBundle | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [viewLang, setViewLang] = useState<AppLanguage>(profile.portfolioLang || appLang || 'en');

  useEffect(() => {
    if (!slug) return;
    let active = true;
    fetch(`/api/public/portfolio/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Not found');
        return res.json() as Promise<PublicPortfolioBundle>;
      })
      .then((data) => {
        if (!active) return;
        setRemote(data);
        setViewLang((data.profile.portfolioLang as AppLanguage) || 'en');
      })
      .catch(() => {
        if (active) setNotFound(true);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const data: PublicPortfolioBundle = remote || {
    profile,
    educations: credentials.educations.filter((e) => e.isPublic),
    workExperiences: credentials.workExperiences.filter((w) => w.isPublic),
    certificates: credentials.certificates.filter((c) => c.isPublic),
    achievements: workspace.achievements.filter((a) => a.isPublic),
    skills: workspace.skills.filter((s) => s.isPublic),
    projects: workspace.projects.filter((p) => p.isPublicPortfolio),
    portfolioItems: credentials.portfolioItems.filter((i) => i.isPublic),
  };

  const t = getTranslations(viewLang);
  const dir = viewLang === 'fa' ? 'rtl' : 'ltr';
  const vis = data.profile.visibilityConfig || {};

  if (notFound) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#F8FAFC] dark:bg-[#0B0F17]">
        <Panel className="max-w-md text-center space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">{t.portfolio.privateNotice}</p>
          {onBack && <Button onClick={onBack}>{t.portfolio.backToWorkspace}</Button>}
        </Panel>
      </div>
    );
  }

  return (
    <div
      dir={dir}
      lang={viewLang}
      className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100"
    >
      {/* Clean 3-zone Top Bar */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#0E1420]/90 backdrop-blur sticky top-0 z-20">
        <div className="max-w-[1140px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="font-display font-bold text-base tracking-tight whitespace-nowrap shrink-0">
            {data.profile.fullName || t.brand}
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm text-slate-600 dark:text-slate-400">
            <a href="#work" className="hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap">
              {t.portfolio.featuredWork}
            </a>
            <a href="#skills" className="hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap">
              {t.portfolio.skillsOverview}
            </a>
            <a href="#credentials" className="hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap">
              {t.portfolio.credentials}
            </a>
          </nav>
          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center bg-slate-100 dark:bg-slate-900 rounded-lg p-0.5">
              <Globe className="w-3.5 h-3.5 text-slate-500 mx-1.5" />
              {(['en', 'de', 'fa'] as AppLanguage[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setViewLang(code)}
                  className={`px-2 py-1 text-xs font-medium rounded uppercase cursor-pointer ${
                    viewLang === code ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100' : 'text-slate-500'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
            {onBack && (
              <Button size="sm" variant="secondary" onClick={onBack}>
                {t.portfolio.backToWorkspace}
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-[1140px] mx-auto px-6 py-12 space-y-16">
        {/* Split-Screen Hero */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
            <MetaLine items={[data.profile.location, data.profile.headline]} />
            <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight leading-tight [text-wrap:balance]" dir="auto">
              {data.profile.fullName}
            </h1>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 max-w-xl leading-relaxed" dir="auto">
              {data.profile.shortIntro}
            </p>
            {vis.biography !== false && data.profile.biography && (
              <p className="text-sm text-slate-600 dark:text-slate-400 max-w-xl leading-relaxed" dir="auto">
                {data.profile.biography}
              </p>
            )}
            {vis.contact && data.profile.contactEmail && (
              <p className="text-sm font-mono text-blue-700 dark:text-blue-400">
                {data.profile.contactEmail}
              </p>
            )}
          </div>
          <div className="lg:col-span-5">
            <div className="h-full min-h-[280px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
              {data.profile.avatarUrl ? (
                <img
                  src={data.profile.avatarUrl}
                  alt={data.profile.fullName || 'Portrait'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-3xl font-semibold text-slate-400">
                  {(data.profile.fullName || 'L').slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Featured Projects & Case Studies */}
        {vis.projects !== false && (data.projects.length > 0 || data.portfolioItems.length > 0) && (
          <section id="work" className="space-y-6 pt-8 border-t border-slate-200 dark:border-slate-800">
            <h2 className="text-2xl font-semibold tracking-tight">{t.portfolio.featuredWork}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {data.projects.map((p) => (
                <Panel key={`proj-${p.id}`} className="space-y-4">
                  {p.coverImageUrl && (
                    <img
                      src={p.coverImageUrl}
                      alt={p.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-52 object-cover rounded-lg"
                    />
                  )}
                  <div className="space-y-1.5">
                    <MetaLine items={[p.category, p.status]} />
                    <h3 className="text-lg font-semibold" dir="auto">{p.title}</h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400" dir="auto">
                      {p.portfolioSummary || p.description}
                    </p>
                  </div>
                </Panel>
              ))}
            </div>
          </section>
        )}

        {/* Skills */}
        {vis.skills !== false && (
          <section id="skills" className="space-y-6 pt-8 border-t border-slate-200 dark:border-slate-800">
            <h2 className="text-2xl font-semibold tracking-tight">{t.portfolio.skillsOverview}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {data.profile.technicalSkills && data.profile.technicalSkills.length > 0 && (
                <Panel className="space-y-2">
                  <p className="text-xs font-medium text-slate-500">{t.profile.technicalSkills}</p>
                  <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                    {data.profile.technicalSkills.join(' · ')}
                  </p>
                </Panel>
              )}
              {data.skills.map((s) => (
                <Panel key={s.id} className="space-y-1.5">
                  <div className="flex justify-between text-sm font-medium">
                    <span>{s.name}</span>
                    <span className="font-mono tabular-nums text-slate-500">{s.currentLevel}%</span>
                  </div>
                  <p className="text-xs text-slate-500">{s.evidence || s.description}</p>
                </Panel>
              ))}
            </div>
          </section>
        )}

        {/* Education, Experience, Achievements */}
        <section id="credentials" className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-8 border-t border-slate-200 dark:border-slate-800">
          {vis.experience !== false && data.workExperiences.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-xl font-semibold">{t.profile.experience}</h2>
              {data.workExperiences.map((w) => (
                <div key={w.id} className="pb-4 border-b border-slate-200 dark:border-slate-800">
                  <p className="text-base font-medium" dir="auto">{w.role} — {w.company}</p>
                  <MetaLine items={[w.location, `${w.startDate}–${w.isCurrent ? 'Present' : w.endDate}`]} />
                  {w.description && <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5" dir="auto">{w.description}</p>}
                </div>
              ))}
            </div>
          )}

          {vis.education !== false && data.educations.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-xl font-semibold">{t.profile.education}</h2>
              {data.educations.map((ed) => (
                <div key={ed.id} className="pb-4 border-b border-slate-200 dark:border-slate-800">
                  <p className="text-base font-medium" dir="auto">{ed.degree} {ed.fieldOfStudy}</p>
                  <MetaLine items={[ed.institution, `${ed.startDate}–${ed.endDate}`]} />
                  {ed.description && <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5" dir="auto">{ed.description}</p>}
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export const AnalyticsView: React.FC = () => {
  const { workspace, lang, numberFormat, t } = useApp();

  const goalByCategory = ['personal', 'professional', 'educational', 'financial', 'health'].map(
    (cat) => ({
      category: t.goals[cat as keyof typeof t.goals] || cat,
      count: workspace.goals.filter((g) => g.category === cat).length,
    })
  );

  const skillData = workspace.skills.map((s) => ({
    name: s.name.slice(0, 18),
    current: s.currentLevel,
    target: s.targetLevel,
  }));

  return (
    <div className="space-y-6">
      <PageHeader title={t.analytics.title} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Panel>
          <p className="text-xs text-slate-500">{t.dashboard.hoursLogged}</p>
          <p className="mt-1 text-2xl font-semibold font-mono tabular-nums">
            {formatNumber(workspace.analytics.totalLearningHours, lang, numberFormat)}
          </p>
        </Panel>
        <Panel>
          <p className="text-xs text-slate-500">{t.dashboard.tasksDone}</p>
          <p className="mt-1 text-2xl font-semibold font-mono tabular-nums">
            {formatNumber(workspace.analytics.completedTasksCount, lang, numberFormat)}
          </p>
        </Panel>
        <Panel>
          <p className="text-xs text-slate-500">{t.dashboard.booksCompleted}</p>
          <p className="mt-1 text-2xl font-semibold font-mono tabular-nums">
            {formatNumber(workspace.analytics.completedBooksCount, lang, numberFormat)}
          </p>
        </Panel>
        <Panel>
          <p className="text-xs text-slate-500">{t.library.mediaTab}</p>
          <p className="mt-1 text-2xl font-semibold font-mono tabular-nums">
            {formatNumber(workspace.analytics.completedMediaCount, lang, numberFormat)}
          </p>
        </Panel>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel className="space-y-4">
          <h2 className="text-base font-semibold">{t.analytics.weeklyTrend}</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={workspace.analytics.weeklySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} stroke="#64748b" />
                <YAxis tick={{ fontSize: 12 }} stroke="#64748b" />
                <Tooltip />
                <Area type="monotone" dataKey="learningHours" stroke="#1D4ED8" fill="#1D4ED8" fillOpacity={0.15} />
                <Area type="monotone" dataKey="habitCompletions" stroke="#10B981" fill="#10B981" fillOpacity={0.15} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="space-y-4">
          <h2 className="text-base font-semibold">{t.analytics.goalDistribution}</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={goalByCategory}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                <XAxis dataKey="category" tick={{ fontSize: 11 }} stroke="#64748b" />
                <YAxis tick={{ fontSize: 12 }} stroke="#64748b" allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="lg:col-span-2 space-y-4">
          <h2 className="text-base font-semibold">{t.analytics.skillGap}</h2>
          {skillData.length === 0 ? (
            <EmptyState title={t.common.noDataChart} />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={skillData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#64748b" />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} stroke="#64748b" />
                  <Tooltip />
                  <Bar dataKey="current" name={t.skills.currentLevel} fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="target" name={t.skills.targetLevel} fill="#94A3B8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
};

export const SettingsView: React.FC = () => {
  const {
    lang,
    setLang,
    theme,
    setTheme,
    numberFormat,
    setNumberFormat,
    calendarSystem,
    setCalendarSystem,
    t,
  } = useApp();

  return (
    <div className="space-y-6">
      <PageHeader title={t.settings.title} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Panel className="space-y-4">
          <Field label={t.settings.language}>
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value as AppLanguage)}
              className={inputClass}
            >
              <option value="en">English (LTR)</option>
              <option value="de">Deutsch (LTR)</option>
              <option value="fa">فارسی (RTL)</option>
            </select>
          </Field>

          <Field label={t.settings.theme}>
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value as 'light' | 'dark')}
              className={inputClass}
            >
              <option value="light">{t.common.lightTheme}</option>
              <option value="dark">{t.common.darkTheme}</option>
            </select>
          </Field>
        </Panel>

        <Panel className="space-y-4">
          <Field label={t.settings.numberFormat}>
            <select
              value={numberFormat}
              onChange={(e) => setNumberFormat(e.target.value as NumberFormat)}
              className={inputClass}
            >
              <option value="western">{t.settings.westernDigits}</option>
              <option value="persian">{t.settings.persianDigits}</option>
            </select>
          </Field>

          <Field label={t.settings.calendarSystem}>
            <select
              value={calendarSystem}
              onChange={(e) => setCalendarSystem(e.target.value as CalendarSystem)}
              className={inputClass}
            >
              <option value="gregorian">{t.settings.gregorian}</option>
              <option value="jalali">{t.settings.jalali}</option>
            </select>
          </Field>
        </Panel>
      </div>
    </div>
  );
};
