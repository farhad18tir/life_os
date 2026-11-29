import { AppLanguage, CalendarSystem, NumberFormat } from '../lib/formatters.ts';

export interface UserAccount {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  preferredLang: AppLanguage;
  preferredTheme: 'light' | 'dark';
  numberFormat: NumberFormat;
  calendarSystem: CalendarSystem;
  dashboardLayout: string[];
}

export interface ProfileData {
  id?: number;
  fullName: string;
  headline: string;
  shortIntro: string;
  biography: string;
  avatarUrl: string;
  location: string;
  contactEmail: string;
  phone: string;
  website: string;
  socialLinks: { label: string; url: string }[];
  technicalSkills: string[];
  softSkills: string[];
  languages: { name: string; level: string }[];
  interests: string[];
  publications: { title: string; venue: string; year: string; url?: string }[];
  portfolioSlug: string | null;
  portfolioLang: AppLanguage;
  isPortfolioPublic: boolean;
  visibilityConfig: Record<string, boolean>;
}

export interface Milestone {
  id: number;
  goalId: number;
  title: string;
  isCompleted: boolean;
  dueDate: string;
}

export interface Goal {
  id: number;
  title: string;
  description: string;
  horizon: 'short_term' | 'medium_term' | 'long_term';
  category: 'personal' | 'professional' | 'educational' | 'financial' | 'health';
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: 'planned' | 'active' | 'completed' | 'paused' | 'archived';
  targetMetric: number;
  currentMetric: number;
  unit: string;
  progress: number;
  startDate: string;
  targetDate: string;
  notes: string;
  milestones: Milestone[];
}

export interface ProjectMilestone {
  id: number;
  projectId: number;
  title: string;
  isCompleted: boolean;
  dueDate: string;
}

export interface Project {
  id: number;
  title: string;
  description: string;
  category: string;
  status: 'planning' | 'active' | 'on_hold' | 'completed' | 'archived';
  startDate: string;
  endDate: string;
  objectives: string;
  resources: string;
  notes: string;
  progress: number;
  coverImageUrl: string;
  goalId: number | null;
  isPublicPortfolio: boolean;
  portfolioSummary: string;
  liveUrl: string;
  repoUrl: string;
  milestones: ProjectMilestone[];
  skillIds: number[];
}

export interface Subtask {
  id: number;
  taskId: number;
  title: string;
  isCompleted: boolean;
}

export interface Task {
  id: number;
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'todo' | 'in_progress' | 'review' | 'done';
  startDate: string;
  dueDate: string;
  estimatedMinutes: number;
  actualMinutes: number;
  notes: string;
  goalId: number | null;
  projectId: number | null;
  completedAt: string;
  subtasks: Subtask[];
}

export interface CalendarEvent {
  id: number;
  title: string;
  description: string;
  eventType: 'personal' | 'meeting' | 'deadline' | 'learning' | 'milestone' | 'reminder';
  startDate: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  location: string;
  recurrence: 'none' | 'daily' | 'weekly' | 'monthly';
  goalId: number | null;
  projectId: number | null;
}

export interface HabitRecord {
  id: number;
  habitId: number;
  recordDate: string;
  completed: boolean;
}

export interface Habit {
  id: number;
  title: string;
  description: string;
  category: string;
  frequency: 'daily' | 'weekly' | 'custom';
  targetDaysPerWeek: number;
  isActive: boolean;
  records: HabitRecord[];
  streak: number;
}

export interface Skill {
  id: number;
  name: string;
  category: string;
  currentLevel: number;
  targetLevel: number;
  description: string;
  evidence: string;
  isPublic: boolean;
}

export interface LearningActivity {
  id: number;
  skillId: number | null;
  goalId: number | null;
  projectId: number | null;
  title: string;
  activityType: 'course' | 'book' | 'tutorial' | 'exercise' | 'research' | 'certification' | 'project';
  provider: string;
  durationMinutes: number;
  progress: number;
  status: 'planned' | 'in_progress' | 'completed';
  resourceUrl: string;
  notes: string;
  activityDate: string;
}

export interface Book {
  id: number;
  title: string;
  author: string;
  category: string;
  language: string;
  publicationYear: number | null;
  status: 'want_to_read' | 'reading' | 'completed' | 'paused' | 'abandoned';
  startDate: string;
  completionDate: string;
  rating: number;
  review: string;
  notes: string;
  keyInsights: string;
  goalId: number | null;
}

export interface MediaItem {
  id: number;
  title: string;
  mediaType: 'movie' | 'series' | 'documentary' | 'other';
  releaseYear: number | null;
  genre: string;
  language: string;
  status: 'want_to_watch' | 'watching' | 'completed' | 'paused' | 'dropped';
  rating: number;
  review: string;
  notes: string;
  watchedDate: string;
  isFavorite: boolean;
}

export interface JournalEntry {
  id: number;
  title: string;
  content: string;
  entryType: 'daily' | 'reflection' | 'idea' | 'research' | 'learning' | 'project_note';
  category: string;
  entryDate: string;
  goalId: number | null;
  projectId: number | null;
  isPrivate: boolean;
}

export interface Education {
  id: number;
  institution: string;
  degree: string;
  fieldOfStudy: string;
  startDate: string;
  endDate: string;
  description: string;
  isPublic: boolean;
}

export interface WorkExperience {
  id: number;
  company: string;
  role: string;
  location: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  description: string;
  isPublic: boolean;
}

export interface Certificate {
  id: number;
  title: string;
  issuer: string;
  issueDate: string;
  credentialId: string;
  credentialUrl: string;
  isPublic: boolean;
}

export interface Achievement {
  id: number;
  title: string;
  description: string;
  date: string;
  category: string;
  goalId: number | null;
  projectId: number | null;
  isPublic: boolean;
}

export interface PortfolioItem {
  id: number;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  projectId: number | null;
  imageUrl: string;
  externalUrl: string;
  highlights: string[];
  isPublic: boolean;
  sortOrder: number;
}

export interface WorkspaceSnapshot {
  todayStr: string;
  goals: Goal[];
  projects: Project[];
  tasks: Task[];
  events: CalendarEvent[];
  habits: Habit[];
  skills: Skill[];
  learningActivities: LearningActivity[];
  books: Book[];
  media: MediaItem[];
  journalEntries: JournalEntry[];
  achievements: Achievement[];
  analytics: {
    weeklySeries: {
      date: string;
      label: string;
      habitCompletions: number;
      tasksCompleted: number;
      learningHours: number;
    }[];
    totalLearningHours: number;
    completedTasksCount: number;
    activeGoalsCount: number;
    completedGoalsCount: number;
    completedBooksCount: number;
    completedMediaCount: number;
  };
}
