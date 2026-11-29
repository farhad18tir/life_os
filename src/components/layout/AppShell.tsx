import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Calendar,
  CheckSquare,
  Compass,
  FolderKanban,
  Globe,
  GraduationCap,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Moon,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
  Repeat,
  Search,
  Settings,
  Sun,
  Target,
  UserCircle,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { apiRequest } from '../../lib/apiClient.ts';
import { AppLanguage } from '../../lib/formatters.ts';
import { Button, Modal } from '../ui/Primitives.tsx';

export type NavTab =
  | 'dashboard'
  | 'goals'
  | 'tasks'
  | 'projects'
  | 'calendar'
  | 'habits'
  | 'skills'
  | 'library'
  | 'journal'
  | 'profile'
  | 'portfolio'
  | 'analytics'
  | 'settings';

interface SearchResult {
  module: string;
  id: number;
  title: string;
  subtitle: string;
}

export const AppShell: React.FC<{
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenPublicPortfolio: () => void;
  children: React.ReactNode;
}> = ({ activeTab, onSelectTab, onOpenPublicPortfolio, children }) => {
  const {
    firebaseUser,
    isDemoMode,
    loginWithGoogle,
    logout,
    profile,
    workspace,
    lang,
    setLang,
    theme,
    setTheme,
    t,
    bannerMessage,
    setBannerMessage,
  } = useApp();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  const navItems: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { id: 'goals', label: t.nav.goals, icon: Target },
    { id: 'tasks', label: t.nav.tasks, icon: CheckSquare },
    { id: 'projects', label: t.nav.projects, icon: FolderKanban },
    { id: 'calendar', label: t.nav.calendar, icon: Calendar },
    { id: 'habits', label: t.nav.habits, icon: Repeat },
    { id: 'skills', label: t.nav.skills, icon: GraduationCap },
    { id: 'library', label: t.nav.library, icon: BookOpen },
    { id: 'journal', label: t.nav.journal, icon: NotebookPen },
    { id: 'profile', label: t.nav.profile, icon: UserCircle },
    { id: 'portfolio', label: t.nav.portfolio, icon: Compass },
    { id: 'analytics', label: t.nav.analytics, icon: BarChart3 },
    { id: 'settings', label: t.nav.settings, icon: Settings },
  ];

  const handleSearch = async (q: string) => {
    setSearchQuery(q);
    const trimmed = q.trim().toLowerCase();
    if (!trimmed) {
      setSearchResults([]);
      return;
    }

    if (firebaseUser && !isDemoMode) {
      setSearching(true);
      try {
        const res = await apiRequest<{ results: SearchResult[] }>(
          `/api/search?q=${encodeURIComponent(q)}`
        );
        setSearchResults(res.results || []);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
      return;
    }

    // Client search in Demo Preview mode
    const local: SearchResult[] = [
      ...workspace.goals
        .filter((g) => g.title.toLowerCase().includes(trimmed) || g.category.toLowerCase().includes(trimmed))
        .map((g) => ({ module: 'goals', id: g.id, title: g.title, subtitle: `${g.category} · ${g.status}` })),
      ...workspace.projects
        .filter((p) => p.title.toLowerCase().includes(trimmed) || p.category.toLowerCase().includes(trimmed))
        .map((p) => ({ module: 'projects', id: p.id, title: p.title, subtitle: `${p.category} · ${p.status}` })),
      ...workspace.tasks
        .filter((tk) => tk.title.toLowerCase().includes(trimmed))
        .map((tk) => ({ module: 'tasks', id: tk.id, title: tk.title, subtitle: `${tk.priority} · ${tk.status}` })),
      ...workspace.skills
        .filter((s) => s.name.toLowerCase().includes(trimmed))
        .map((s) => ({ module: 'skills', id: s.id, title: s.name, subtitle: `${s.category} · ${s.currentLevel}%` })),
      ...workspace.books
        .filter((b) => b.title.toLowerCase().includes(trimmed) || b.author.toLowerCase().includes(trimmed))
        .map((b) => ({ module: 'library', id: b.id, title: b.title, subtitle: `${b.author} · ${b.status}` })),
      ...workspace.journalEntries
        .filter((j) => j.title.toLowerCase().includes(trimmed) || j.content.toLowerCase().includes(trimmed))
        .map((j) => ({ module: 'journal', id: j.id, title: j.title, subtitle: `${j.entryType} · ${j.entryDate}` })),
    ];
    setSearchResults(local);
  };

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-[#0E1420] border-e border-slate-200 dark:border-slate-800">
      <div className="flex items-center justify-between h-16 px-4 border-b border-slate-200 dark:border-slate-800">
        {!collapsed && (
          <span className="font-display font-bold text-base tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            {t.brand}
          </span>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:inline-flex p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          aria-label="Toggle sidebar"
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          aria-label="Close menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                setMobileOpen(false);
              }}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200 dark:border-slate-800">
        {firebaseUser ? (
          <div className="flex items-center justify-between gap-2">
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                  {profile.fullName || firebaseUser.displayName || firebaseUser.email}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {firebaseUser.email}
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={logout}
              title={t.auth.signOut}
              className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <Button
            variant="primary"
            size="sm"
            className="w-full"
            onClick={loginWithGoogle}
          >
            <LogIn className="w-4 h-4" />
            {!collapsed && <span>{t.auth.signInGoogle}</span>}
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ${
          collapsed ? 'w-[68px]' : 'w-[252px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full">{SidebarContent}</div>
          <div
            className="flex-1 bg-slate-950/40"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 bg-white/90 dark:bg-[#0E1420]/90 backdrop-blur border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2.5 px-3 py-1.5 w-48 sm:w-80 text-xs text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t.common.searchPlaceholder}</span>
            </button>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Language Selector */}
            <div className="inline-flex items-center bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-0.5">
              <Globe className="w-3.5 h-3.5 text-slate-500 mx-1.5 hidden sm:block" />
              {(['en', 'de', 'fa'] as AppLanguage[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-2 py-1 text-xs font-medium rounded-md uppercase transition-colors cursor-pointer ${
                    lang === code
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Toggle theme"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            {/* Primary CTA: Public Portfolio View */}
            <Button variant="secondary" size="sm" onClick={onOpenPublicPortfolio}>
              <span className="hidden sm:inline">{t.portfolio.previewPublic}</span>
              <span className="sm:hidden">{t.nav.portfolio}</span>
            </Button>
          </div>
        </header>

        {/* Demo Mode or Feedback Banner */}
        {(!firebaseUser || isDemoMode) && (
          <div className="px-4 sm:px-6 py-2.5 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-slate-700 dark:text-slate-300">{t.auth.demoBanner}</span>
            <Button variant="primary" size="sm" onClick={loginWithGoogle}>
              <LogIn className="w-3.5 h-3.5" />
              {t.auth.signInGoogle}
            </Button>
          </div>
        )}

        {bannerMessage && (
          <div className="px-4 sm:px-6 py-2.5 bg-blue-50 dark:bg-blue-950/60 border-b border-blue-200 dark:border-blue-900 flex items-center justify-between gap-3 text-xs text-blue-900 dark:text-blue-200">
            <span>{bannerMessage}</span>
            <button
              type="button"
              onClick={() => setBannerMessage(null)}
              className="p-1 hover:opacity-75 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <main className="flex-1 px-4 sm:px-8 py-6 max-w-[1280px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Global Search Modal */}
      <Modal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title={t.common.searchPlaceholder}
      >
        <div className="space-y-4">
          <input
            type="text"
            autoFocus
            value={searchQuery}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder={t.common.searchPlaceholder}
            className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/30"
          />
          {searching && <p className="text-xs text-slate-500">{t.common.loading}</p>}
          {!searching && searchQuery.trim() && searchResults.length === 0 && (
            <p className="text-sm text-slate-500 py-4 text-center">{t.common.searchEmpty}</p>
          )}
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
            {searchResults.map((res, idx) => (
              <button
                key={`${res.module}-${res.id}-${idx}`}
                type="button"
                onClick={() => {
                  const target: NavTab =
                    res.module === 'books' || res.module === 'media'
                      ? 'library'
                      : (res.module as NavTab);
                  onSelectTab(target);
                  setSearchOpen(false);
                }}
                className="w-full text-start py-2.5 px-2 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg transition-colors cursor-pointer"
              >
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {res.title}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {res.module} · {res.subtitle}
                </p>
              </button>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
};
