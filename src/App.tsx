import { useEffect, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext.tsx';
import { AppShell, NavTab } from './components/layout/AppShell.tsx';
import { DashboardView } from './components/modules/DashboardView.tsx';
import { GoalsView } from './components/modules/GoalsView.tsx';
import { ProjectsView, TasksView } from './components/modules/TasksProjectsView.tsx';
import { CalendarView, HabitsView } from './components/modules/CalendarHabitsView.tsx';
import {
  JournalView,
  LibraryView,
  SkillsView,
} from './components/modules/SkillsLibraryJournalView.tsx';
import {
  AnalyticsView,
  PortfolioBuilderView,
  ProfileView,
  PublicPortfolioPage,
  SettingsView,
} from './components/modules/ProfilePortfolioAnalyticsView.tsx';

function LifeOsRouter() {
  const { authReady, profile } = useApp();
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [publicSlug, setPublicSlug] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('portfolio');
  });
  const [previewPublic, setPreviewPublic] = useState(false);

  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      setPublicSlug(params.get('portfolio'));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  if (publicSlug) {
    return (
      <PublicPortfolioPage
        slug={publicSlug}
        onBack={() => {
          const url = new URL(window.location.href);
          url.searchParams.delete('portfolio');
          window.history.pushState({}, '', url.toString());
          setPublicSlug(null);
        }}
      />
    );
  }

  if (previewPublic) {
    return (
      <PublicPortfolioPage
        slug={profile.portfolioSlug && profile.isPortfolioPublic ? undefined : undefined}
        onBack={() => setPreviewPublic(false)}
      />
    );
  }

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#0B0F17] text-sm text-slate-500">
        Loading LIFE OS...
      </div>
    );
  }

  return (
    <AppShell
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onOpenPublicPortfolio={() => setPreviewPublic(true)}
    >
      {activeTab === 'dashboard' && <DashboardView onNavigate={setActiveTab} />}
      {activeTab === 'goals' && <GoalsView />}
      {activeTab === 'tasks' && <TasksView />}
      {activeTab === 'projects' && <ProjectsView />}
      {activeTab === 'calendar' && <CalendarView />}
      {activeTab === 'habits' && <HabitsView />}
      {activeTab === 'skills' && <SkillsView />}
      {activeTab === 'library' && <LibraryView />}
      {activeTab === 'journal' && <JournalView />}
      {activeTab === 'profile' && <ProfileView />}
      {activeTab === 'portfolio' && (
        <PortfolioBuilderView onOpenPublicPortfolio={() => setPreviewPublic(true)} />
      )}
      {activeTab === 'analytics' && <AnalyticsView />}
      {activeTab === 'settings' && <SettingsView />}
    </AppShell>
  );
}

export default function App() {
  return (
    <AppProvider>
      <LifeOsRouter />
    </AppProvider>
  );
}
