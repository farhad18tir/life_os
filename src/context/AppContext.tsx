import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import { apiRequest, setAuthToken } from '../lib/apiClient.ts';
import { AppLanguage, CalendarSystem, NumberFormat } from '../lib/formatters.ts';
import { getTranslations, TranslationDict } from '../i18n/translations.ts';
import {
  Certificate,
  Education,
  PortfolioItem,
  ProfileData,
  UserAccount,
  WorkExperience,
  WorkspaceSnapshot,
} from '../types/lifeos.ts';
import { createDemoWorkspace, DEMO_CREDENTIALS, DEMO_PROFILE } from '../data/demoPreview.ts';

interface AppContextValue {
  firebaseUser: User | null;
  authReady: boolean;
  isDemoMode: boolean;
  enterDemoMode: () => void;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  account: UserAccount | null;
  profile: ProfileData;
  workspace: WorkspaceSnapshot;
  credentials: {
    educations: Education[];
    workExperiences: WorkExperience[];
    certificates: Certificate[];
    portfolioItems: PortfolioItem[];
  };
  loadingWorkspace: boolean;
  lang: AppLanguage;
  dir: 'ltr' | 'rtl';
  theme: 'light' | 'dark';
  numberFormat: NumberFormat;
  calendarSystem: CalendarSystem;
  t: TranslationDict;
  setLang: (lang: AppLanguage) => Promise<void>;
  setTheme: (theme: 'light' | 'dark') => Promise<void>;
  setNumberFormat: (fmt: NumberFormat) => Promise<void>;
  setCalendarSystem: (cal: CalendarSystem) => Promise<void>;
  setDashboardLayout: (layout: string[]) => Promise<void>;
  refreshAll: () => Promise<void>;
  setWorkspace: React.Dispatch<React.SetStateAction<WorkspaceSnapshot>>;
  setProfile: React.Dispatch<React.SetStateAction<ProfileData>>;
  setCredentials: React.Dispatch<
    React.SetStateAction<{
      educations: Education[];
      workExperiences: WorkExperience[];
      certificates: Certificate[];
      portfolioItems: PortfolioItem[];
    }>
  >;
  loadSampleWorkspace: () => Promise<void>;
  bannerMessage: string | null;
  setBannerMessage: (msg: string | null) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(true);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [profile, setProfile] = useState<ProfileData>(DEMO_PROFILE);
  const [workspace, setWorkspace] = useState<WorkspaceSnapshot>(() => createDemoWorkspace());
  const [credentials, setCredentials] = useState(DEMO_CREDENTIALS);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  const [lang, setLangState] = useState<AppLanguage>('en');
  const [theme, setThemeState] = useState<'light' | 'dark'>('light');
  const [numberFormat, setNumberFormatState] = useState<NumberFormat>('western');
  const [calendarSystem, setCalendarSystemState] = useState<CalendarSystem>('gregorian');
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  const dir: 'ltr' | 'rtl' = lang === 'fa' ? 'rtl' : 'ltr';
  const t = getTranslations(lang);

  // Sync HTML attributes for RTL/LTR and Dark/Light
  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = dir;
  }, [lang, dir]);

  useEffect(() => {
    const html = document.documentElement;
    if (theme === 'dark') {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
  }, [theme]);

  const refreshAll = useCallback(async () => {
    if (!auth.currentUser) return;
    setLoadingWorkspace(true);
    try {
      const token = await auth.currentUser.getIdToken();
      setAuthToken(token);
      const [meRes, dashRes, credRes] = await Promise.all([
        apiRequest<{ user: UserAccount; profile: ProfileData }>('/api/me'),
        apiRequest<WorkspaceSnapshot>('/api/dashboard'),
        apiRequest<{
          educations: Education[];
          workExperiences: WorkExperience[];
          certificates: Certificate[];
          portfolioItems: PortfolioItem[];
        }>('/api/credentials'),
      ]);

      setAccount(meRes.user);
      if (meRes.profile) setProfile(meRes.profile);
      setWorkspace(dashRes);
      setCredentials(credRes);

      if (meRes.user) {
        setLangState((meRes.user.preferredLang as AppLanguage) || 'en');
        setThemeState((meRes.user.preferredTheme as 'light' | 'dark') || 'light');
        setNumberFormatState((meRes.user.numberFormat as NumberFormat) || 'western');
        setCalendarSystemState((meRes.user.calendarSystem as CalendarSystem) || 'gregorian');
      }
    } catch (err) {
      console.error('Failed to sync workspace:', err);
      setBannerMessage(err instanceof Error ? err.message : 'Failed to load PostgreSQL workspace.');
    } finally {
      setLoadingWorkspace(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setIsDemoMode(false);
        const token = await user.getIdToken();
        setAuthToken(token);
        await refreshAll();
      } else {
        setAuthToken(null);
        setAccount(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [refreshAll]);

  const loginWithGoogle = async () => {
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      const token = await result.user.getIdToken();
      setAuthToken(token);
      setIsDemoMode(false);
      await refreshAll();
    } catch (err) {
      console.error('Google sign-in failed:', err);
      setBannerMessage(err instanceof Error ? err.message : 'Google sign-in failed.');
    }
  };

  const logout = async () => {
    await signOut(auth);
    setAuthToken(null);
    setAccount(null);
    setIsDemoMode(true);
    setProfile(DEMO_PROFILE);
    setWorkspace(createDemoWorkspace());
    setCredentials(DEMO_CREDENTIALS);
  };

  const enterDemoMode = () => {
    setIsDemoMode(true);
    setProfile(DEMO_PROFILE);
    setWorkspace(createDemoWorkspace());
    setCredentials(DEMO_CREDENTIALS);
  };

  const persistPref = async (patch: Record<string, unknown>) => {
    if (!firebaseUser || isDemoMode) return;
    try {
      const updated = await apiRequest<UserAccount>('/api/me/preferences', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setAccount(updated);
    } catch (err) {
      console.error('Failed to persist preference:', err);
    }
  };

  const setLang = async (next: AppLanguage) => {
    setLangState(next);
    await persistPref({ preferredLang: next });
  };

  const setTheme = async (next: 'light' | 'dark') => {
    setThemeState(next);
    await persistPref({ preferredTheme: next });
  };

  const setNumberFormat = async (next: NumberFormat) => {
    setNumberFormatState(next);
    await persistPref({ numberFormat: next });
  };

  const setCalendarSystem = async (next: CalendarSystem) => {
    setCalendarSystemState(next);
    await persistPref({ calendarSystem: next });
  };

  const setDashboardLayout = async (layout: string[]) => {
    setAccount((prev) => (prev ? { ...prev, dashboardLayout: layout } : prev));
    await persistPref({ dashboardLayout: layout });
  };

  const loadSampleWorkspace = async () => {
    if (!firebaseUser || isDemoMode) return;
    setLoadingWorkspace(true);
    try {
      await apiRequest('/api/workspace/seed-demo', { method: 'POST' });
      await refreshAll();
      setBannerMessage(t.auth.sampleLoaded);
    } catch (err) {
      setBannerMessage(err instanceof Error ? err.message : 'Failed to load sample data.');
    } finally {
      setLoadingWorkspace(false);
    }
  };

  return (
    <AppContext.Provider
      value={{
        firebaseUser,
        authReady,
        isDemoMode,
        enterDemoMode,
        loginWithGoogle,
        logout,
        account,
        profile,
        workspace,
        credentials,
        loadingWorkspace,
        lang,
        dir,
        theme,
        numberFormat,
        calendarSystem,
        t,
        setLang,
        setTheme,
        setNumberFormat,
        setCalendarSystem,
        setDashboardLayout,
        refreshAll,
        setWorkspace,
        setProfile,
        setCredentials,
        loadSampleWorkspace,
        bannerMessage,
        setBannerMessage,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
