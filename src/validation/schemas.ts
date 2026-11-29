import { z } from 'zod';

export const preferencesSchema = z.object({
  displayName: z.string().max(120).optional(),
  preferredLang: z.enum(['en', 'de', 'fa']).optional(),
  preferredTheme: z.enum(['light', 'dark']).optional(),
  numberFormat: z.enum(['western', 'persian']).optional(),
  calendarSystem: z.enum(['gregorian', 'jalali']).optional(),
  dashboardLayout: z.array(z.string()).max(12).optional(),
});

export const profileUpdateSchema = z.object({
  fullName: z.string().max(120).optional(),
  headline: z.string().max(200).optional(),
  shortIntro: z.string().max(500).optional(),
  biography: z.string().max(5000).optional(),
  avatarUrl: z.string().max(500).optional(),
  location: z.string().max(120).optional(),
  contactEmail: z.string().max(160).optional(),
  phone: z.string().max(60).optional(),
  website: z.string().max(300).optional(),
  socialLinks: z
    .array(z.object({ label: z.string().min(1).max(60), url: z.string().min(1).max(300) }))
    .max(20)
    .optional(),
  technicalSkills: z.array(z.string().max(60)).max(50).optional(),
  softSkills: z.array(z.string().max(60)).max(50).optional(),
  languages: z
    .array(z.object({ name: z.string().min(1).max(60), level: z.string().min(1).max(40) }))
    .max(20)
    .optional(),
  interests: z.array(z.string().max(80)).max(30).optional(),
  publications: z
    .array(
      z.object({
        title: z.string().min(1).max(200),
        venue: z.string().max(160).default(''),
        year: z.string().max(12).default(''),
        url: z.string().max(300).optional(),
      })
    )
    .max(30)
    .optional(),
  portfolioSlug: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .min(2)
    .max(60)
    .optional(),
  portfolioLang: z.enum(['en', 'de', 'fa']).optional(),
  isPortfolioPublic: z.boolean().optional(),
  visibilityConfig: z.record(z.string(), z.boolean()).optional(),
});

export const goalSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(3000).default(''),
  horizon: z.enum(['short_term', 'medium_term', 'long_term']).default('medium_term'),
  category: z.enum(['personal', 'professional', 'educational', 'financial', 'health']).default('personal'),
  priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  status: z.enum(['planned', 'active', 'completed', 'paused', 'archived']).default('active'),
  targetMetric: z.coerce.number().int().min(1).max(1000000).default(100),
  currentMetric: z.coerce.number().int().min(0).max(1000000).default(0),
  unit: z.string().max(24).default('%'),
  progress: z.coerce.number().int().min(0).max(100).default(0),
  startDate: z.string().max(20).default(''),
  targetDate: z.string().max(20).default(''),
  notes: z.string().max(5000).default(''),
});

export const milestoneSchema = z.object({
  title: z.string().min(1).max(200),
  dueDate: z.string().max(20).default(''),
  isCompleted: z.boolean().default(false),
});

export const projectSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(4000).default(''),
  category: z.string().max(80).default('Engineering'),
  status: z.enum(['planning', 'active', 'on_hold', 'completed', 'archived']).default('active'),
  startDate: z.string().max(20).default(''),
  endDate: z.string().max(20).default(''),
  objectives: z.string().max(3000).default(''),
  resources: z.string().max(2000).default(''),
  notes: z.string().max(5000).default(''),
  progress: z.coerce.number().int().min(0).max(100).default(0),
  coverImageUrl: z.string().max(500).default(''),
  goalId: z.coerce.number().int().positive().nullable().optional(),
  isPublicPortfolio: z.boolean().default(false),
  portfolioSummary: z.string().max(1000).default(''),
  liveUrl: z.string().max(300).default(''),
  repoUrl: z.string().max(300).default(''),
});

export const taskSchema = z.object({
  title: z.string().min(1).max(220),
  description: z.string().max(3000).default(''),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  status: z.enum(['todo', 'in_progress', 'review', 'done']).default('todo'),
  startDate: z.string().max(20).default(''),
  dueDate: z.string().max(20).default(''),
  estimatedMinutes: z.coerce.number().int().min(0).max(10000).default(30),
  actualMinutes: z.coerce.number().int().min(0).max(10000).default(0),
  notes: z.string().max(3000).default(''),
  goalId: z.coerce.number().int().positive().nullable().optional(),
  projectId: z.coerce.number().int().positive().nullable().optional(),
});

export const eventSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).default(''),
  eventType: z.enum(['personal', 'meeting', 'deadline', 'learning', 'milestone', 'reminder']).default('personal'),
  startDate: z.string().min(8).max(20),
  startTime: z.string().max(10).default('09:00'),
  endTime: z.string().max(10).default('10:00'),
  allDay: z.boolean().default(false),
  location: z.string().max(200).default(''),
  recurrence: z.enum(['none', 'daily', 'weekly', 'monthly']).default('none'),
  goalId: z.coerce.number().int().positive().nullable().optional(),
  projectId: z.coerce.number().int().positive().nullable().optional(),
});

export const habitSchema = z.object({
  title: z.string().min(1).max(160),
  description: z.string().max(1000).default(''),
  category: z.string().max(60).default('growth'),
  frequency: z.enum(['daily', 'weekly', 'custom']).default('daily'),
  targetDaysPerWeek: z.coerce.number().int().min(1).max(7).default(7),
  isActive: z.boolean().default(true),
});

export const skillSchema = z.object({
  name: z.string().min(1).max(120),
  category: z.string().max(80).default('Engineering'),
  currentLevel: z.coerce.number().int().min(0).max(100).default(40),
  targetLevel: z.coerce.number().int().min(0).max(100).default(90),
  description: z.string().max(2000).default(''),
  evidence: z.string().max(2000).default(''),
  isPublic: z.boolean().default(true),
});

export const learningSchema = z.object({
  skillId: z.coerce.number().int().positive().nullable().optional(),
  goalId: z.coerce.number().int().positive().nullable().optional(),
  projectId: z.coerce.number().int().positive().nullable().optional(),
  title: z.string().min(1).max(200),
  activityType: z.enum(['course', 'book', 'tutorial', 'exercise', 'research', 'certification', 'project']).default('course'),
  provider: z.string().max(120).default(''),
  durationMinutes: z.coerce.number().int().min(0).max(50000).default(60),
  progress: z.coerce.number().int().min(0).max(100).default(0),
  status: z.enum(['planned', 'in_progress', 'completed']).default('in_progress'),
  resourceUrl: z.string().max(400).default(''),
  notes: z.string().max(3000).default(''),
  activityDate: z.string().max(20).default(''),
});

export const bookSchema = z.object({
  title: z.string().min(1).max(220),
  author: z.string().min(1).max(160),
  category: z.string().max(80).default('Non-Fiction'),
  language: z.string().max(60).default('English'),
  publicationYear: z.coerce.number().int().min(1000).max(2100).nullable().optional(),
  status: z.enum(['want_to_read', 'reading', 'completed', 'paused', 'abandoned']).default('want_to_read'),
  startDate: z.string().max(20).default(''),
  completionDate: z.string().max(20).default(''),
  rating: z.coerce.number().int().min(0).max(5).default(0),
  review: z.string().max(3000).default(''),
  notes: z.string().max(4000).default(''),
  keyInsights: z.string().max(3000).default(''),
  goalId: z.coerce.number().int().positive().nullable().optional(),
});

export const mediaSchema = z.object({
  title: z.string().min(1).max(220),
  mediaType: z.enum(['movie', 'series', 'documentary', 'other']).default('movie'),
  releaseYear: z.coerce.number().int().min(1880).max(2100).nullable().optional(),
  genre: z.string().max(80).default(''),
  language: z.string().max(60).default('English'),
  status: z.enum(['want_to_watch', 'watching', 'completed', 'paused', 'dropped']).default('want_to_watch'),
  rating: z.coerce.number().int().min(0).max(5).default(0),
  review: z.string().max(3000).default(''),
  notes: z.string().max(3000).default(''),
  watchedDate: z.string().max(20).default(''),
  isFavorite: z.boolean().default(false),
});

export const journalSchema = z.object({
  title: z.string().min(1).max(220),
  content: z.string().max(20000).default(''),
  entryType: z.enum(['daily', 'reflection', 'idea', 'research', 'learning', 'project_note']).default('daily'),
  category: z.string().max(80).default('General'),
  entryDate: z.string().min(8).max(20),
  goalId: z.coerce.number().int().positive().nullable().optional(),
  projectId: z.coerce.number().int().positive().nullable().optional(),
  isPrivate: z.boolean().default(true),
});

export const educationSchema = z.object({
  institution: z.string().min(1).max(160),
  degree: z.string().min(1).max(120),
  fieldOfStudy: z.string().max(120).default(''),
  startDate: z.string().max(20).default(''),
  endDate: z.string().max(20).default(''),
  description: z.string().max(1500).default(''),
  isPublic: z.boolean().default(true),
});

export const workExperienceSchema = z.object({
  company: z.string().min(1).max(160),
  role: z.string().min(1).max(160),
  location: z.string().max(120).default(''),
  startDate: z.string().max(20).default(''),
  endDate: z.string().max(20).default(''),
  isCurrent: z.boolean().default(false),
  description: z.string().max(2500).default(''),
  isPublic: z.boolean().default(true),
});

export const certificateSchema = z.object({
  title: z.string().min(1).max(180),
  issuer: z.string().min(1).max(160),
  issueDate: z.string().max(20).default(''),
  credentialId: z.string().max(120).default(''),
  credentialUrl: z.string().max(400).default(''),
  isPublic: z.boolean().default(true),
});

export const achievementSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).default(''),
  date: z.string().max(20).default(''),
  category: z.string().max(80).default('Career'),
  goalId: z.coerce.number().int().positive().nullable().optional(),
  projectId: z.coerce.number().int().positive().nullable().optional(),
  isPublic: z.boolean().default(true),
});

export const portfolioItemSchema = z.object({
  title: z.string().min(1).max(200),
  subtitle: z.string().max(200).default(''),
  description: z.string().max(3000).default(''),
  category: z.string().max(80).default('Featured'),
  projectId: z.coerce.number().int().positive().nullable().optional(),
  imageUrl: z.string().max(500).default(''),
  externalUrl: z.string().max(400).default(''),
  highlights: z.array(z.string().max(80)).max(12).default([]),
  isPublic: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});
