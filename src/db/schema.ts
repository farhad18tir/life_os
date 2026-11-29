import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// 1. Users — keyed by Firebase Auth UID for Cloud SQL ownership
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').default('').notNull(),
  preferredLang: text('preferred_lang').default('en').notNull(), // en | de | fa
  preferredTheme: text('preferred_theme').default('light').notNull(), // light | dark
  numberFormat: text('number_format').default('western').notNull(), // western | persian
  calendarSystem: text('calendar_system').default('gregorian').notNull(), // gregorian | jalali
  dashboardLayout: jsonb('dashboard_layout').$type<string[]>().default([
    'priorities',
    'goals',
    'habits',
    'projects',
    'analytics',
    'learning',
    'journal',
  ]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 2. Personal & Professional Profile
export const profiles = pgTable('profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  fullName: text('full_name').default('').notNull(),
  headline: text('headline').default('').notNull(),
  shortIntro: text('short_intro').default('').notNull(),
  biography: text('biography').default('').notNull(),
  avatarUrl: text('avatar_url').default('').notNull(),
  location: text('location').default('').notNull(),
  contactEmail: text('contact_email').default('').notNull(),
  phone: text('phone').default('').notNull(),
  website: text('website').default('').notNull(),
  socialLinks: jsonb('social_links')
    .$type<{ label: string; url: string }[]>()
    .default([])
    .notNull(),
  technicalSkills: jsonb('technical_skills').$type<string[]>().default([]).notNull(),
  softSkills: jsonb('soft_skills').$type<string[]>().default([]).notNull(),
  languages: jsonb('languages')
    .$type<{ name: string; level: string }[]>()
    .default([])
    .notNull(),
  interests: jsonb('interests').$type<string[]>().default([]).notNull(),
  publications: jsonb('publications')
    .$type<{ title: string; venue: string; year: string; url?: string }[]>()
    .default([])
    .notNull(),
  portfolioSlug: text('portfolio_slug').unique(),
  portfolioLang: text('portfolio_lang').default('en').notNull(),
  isPortfolioPublic: boolean('is_portfolio_public').default(false).notNull(),
  visibilityConfig: jsonb('visibility_config')
    .$type<Record<string, boolean>>()
    .default({
      contact: false,
      biography: true,
      skills: true,
      education: true,
      experience: true,
      projects: true,
      achievements: true,
      certificates: true,
      publications: true,
      interests: true,
      socialLinks: true,
    })
    .notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 3. Goals & Milestones
export const goals = pgTable(
  'goals',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    description: text('description').default('').notNull(),
    horizon: text('horizon').default('medium_term').notNull(), // short_term | medium_term | long_term
    category: text('category').default('personal').notNull(), // personal | professional | educational | financial | health
    priority: text('priority').default('medium').notNull(), // low | medium | high | critical
    status: text('status').default('active').notNull(), // planned | active | completed | paused | archived
    targetMetric: integer('target_metric').default(100).notNull(),
    currentMetric: integer('current_metric').default(0).notNull(),
    unit: text('unit').default('%').notNull(),
    progress: integer('progress').default(0).notNull(),
    startDate: text('start_date').default('').notNull(),
    targetDate: text('target_date').default('').notNull(),
    completedAt: text('completed_at').default('').notNull(),
    notes: text('notes').default('').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('goals_user_idx').on(table.userId)]
);

export const milestones = pgTable(
  'milestones',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    goalId: integer('goal_id')
      .references(() => goals.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    isCompleted: boolean('is_completed').default(false).notNull(),
    dueDate: text('due_date').default('').notNull(),
    completedAt: text('completed_at').default('').notNull(),
    sortOrder: integer('sort_order').default(0).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('milestones_goal_idx').on(table.goalId)]
);

// 4. Projects & Project Milestones
export const projects = pgTable(
  'projects',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    description: text('description').default('').notNull(),
    category: text('category').default('software').notNull(),
    status: text('status').default('active').notNull(), // planning | active | on_hold | completed | archived
    startDate: text('start_date').default('').notNull(),
    endDate: text('end_date').default('').notNull(),
    objectives: text('objectives').default('').notNull(),
    resources: text('resources').default('').notNull(),
    notes: text('notes').default('').notNull(),
    progress: integer('progress').default(0).notNull(),
    coverImageUrl: text('cover_image_url').default('').notNull(),
    goalId: integer('goal_id').references(() => goals.id, { onDelete: 'set null' }),
    isPublicPortfolio: boolean('is_public_portfolio').default(false).notNull(),
    portfolioSummary: text('portfolio_summary').default('').notNull(),
    liveUrl: text('live_url').default('').notNull(),
    repoUrl: text('repo_url').default('').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('projects_user_idx').on(table.userId)]
);

export const projectMilestones = pgTable(
  'project_milestones',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    projectId: integer('project_id')
      .references(() => projects.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    isCompleted: boolean('is_completed').default(false).notNull(),
    dueDate: text('due_date').default('').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('project_milestones_proj_idx').on(table.projectId)]
);

// 5. Tasks & Subtasks
export const tasks = pgTable(
  'tasks',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    description: text('description').default('').notNull(),
    priority: text('priority').default('medium').notNull(), // low | medium | high | urgent
    status: text('status').default('todo').notNull(), // todo | in_progress | review | done
    startDate: text('start_date').default('').notNull(),
    dueDate: text('due_date').default('').notNull(),
    estimatedMinutes: integer('estimated_minutes').default(30).notNull(),
    actualMinutes: integer('actual_minutes').default(0).notNull(),
    notes: text('notes').default('').notNull(),
    goalId: integer('goal_id').references(() => goals.id, { onDelete: 'set null' }),
    projectId: integer('project_id').references(() => projects.id, { onDelete: 'set null' }),
    completedAt: text('completed_at').default('').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('tasks_user_idx').on(table.userId)]
);

export const subtasks = pgTable(
  'subtasks',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    taskId: integer('task_id')
      .references(() => tasks.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    isCompleted: boolean('is_completed').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('subtasks_task_idx').on(table.taskId)]
);

// 6. Calendar Events
export const events = pgTable(
  'events',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    description: text('description').default('').notNull(),
    eventType: text('event_type').default('personal').notNull(), // personal | meeting | deadline | learning | milestone | reminder
    startDate: text('start_date').notNull(), // YYYY-MM-DD
    startTime: text('start_time').default('09:00').notNull(),
    endTime: text('end_time').default('10:00').notNull(),
    allDay: boolean('all_day').default(false).notNull(),
    location: text('location').default('').notNull(),
    recurrence: text('recurrence').default('none').notNull(), // none | daily | weekly | monthly
    goalId: integer('goal_id').references(() => goals.id, { onDelete: 'set null' }),
    projectId: integer('project_id').references(() => projects.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('events_user_date_idx').on(table.userId, table.startDate)]
);

// 7. Habits & Habit Records
export const habits = pgTable(
  'habits',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    description: text('description').default('').notNull(),
    category: text('category').default('growth').notNull(),
    frequency: text('frequency').default('daily').notNull(), // daily | weekly | custom
    targetDaysPerWeek: integer('target_days_per_week').default(7).notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('habits_user_idx').on(table.userId)]
);

export const habitRecords = pgTable(
  'habit_records',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    habitId: integer('habit_id')
      .references(() => habits.id, { onDelete: 'cascade' })
      .notNull(),
    recordDate: text('record_date').notNull(), // YYYY-MM-DD
    completed: boolean('completed').default(true).notNull(),
    note: text('note').default('').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('habit_record_unique_idx').on(table.habitId, table.recordDate)]
);

// 8. Skills & Learning Activities
export const skills = pgTable(
  'skills',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    category: text('category').default('engineering').notNull(),
    currentLevel: integer('current_level').default(40).notNull(),
    targetLevel: integer('target_level').default(90).notNull(),
    description: text('description').default('').notNull(),
    evidence: text('evidence').default('').notNull(),
    isPublic: boolean('is_public').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('skills_user_idx').on(table.userId)]
);

export const learningActivities = pgTable(
  'learning_activities',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    skillId: integer('skill_id').references(() => skills.id, { onDelete: 'set null' }),
    goalId: integer('goal_id').references(() => goals.id, { onDelete: 'set null' }),
    projectId: integer('project_id').references(() => projects.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    activityType: text('activity_type').default('course').notNull(), // course | book | tutorial | exercise | research | certification | project
    provider: text('provider').default('').notNull(),
    durationMinutes: integer('duration_minutes').default(60).notNull(),
    progress: integer('progress').default(0).notNull(),
    status: text('status').default('in_progress').notNull(), // planned | in_progress | completed
    resourceUrl: text('resource_url').default('').notNull(),
    notes: text('notes').default('').notNull(),
    activityDate: text('activity_date').default('').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('learning_user_idx').on(table.userId)]
);

export const projectSkills = pgTable(
  'project_skills',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    projectId: integer('project_id')
      .references(() => projects.id, { onDelete: 'cascade' })
      .notNull(),
    skillId: integer('skill_id')
      .references(() => skills.id, { onDelete: 'cascade' })
      .notNull(),
  },
  (table) => [uniqueIndex('project_skill_unique_idx').on(table.projectId, table.skillId)]
);

// 9. Professional Credentials: Education, Work Experience, Certificates, Achievements, Portfolio Items
export const educations = pgTable(
  'educations',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    institution: text('institution').notNull(),
    degree: text('degree').notNull(),
    fieldOfStudy: text('field_of_study').default('').notNull(),
    startDate: text('start_date').default('').notNull(),
    endDate: text('end_date').default('').notNull(),
    description: text('description').default('').notNull(),
    isPublic: boolean('is_public').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('educations_user_idx').on(table.userId)]
);

export const workExperiences = pgTable(
  'work_experiences',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    company: text('company').notNull(),
    role: text('role').notNull(),
    location: text('location').default('').notNull(),
    startDate: text('start_date').default('').notNull(),
    endDate: text('end_date').default('').notNull(),
    isCurrent: boolean('is_current').default(false).notNull(),
    description: text('description').default('').notNull(),
    isPublic: boolean('is_public').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('work_exp_user_idx').on(table.userId)]
);

export const certificates = pgTable(
  'certificates',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    issuer: text('issuer').notNull(),
    issueDate: text('issue_date').default('').notNull(),
    credentialId: text('credential_id').default('').notNull(),
    credentialUrl: text('credential_url').default('').notNull(),
    isPublic: boolean('is_public').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('certificates_user_idx').on(table.userId)]
);

export const achievements = pgTable(
  'achievements',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    description: text('description').default('').notNull(),
    date: text('date').default('').notNull(),
    category: text('category').default('career').notNull(),
    goalId: integer('goal_id').references(() => goals.id, { onDelete: 'set null' }),
    projectId: integer('project_id').references(() => projects.id, { onDelete: 'set null' }),
    isPublic: boolean('is_public').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('achievements_user_idx').on(table.userId)]
);

export const portfolioItems = pgTable(
  'portfolio_items',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    subtitle: text('subtitle').default('').notNull(),
    description: text('description').default('').notNull(),
    category: text('category').default('featured').notNull(),
    projectId: integer('project_id').references(() => projects.id, { onDelete: 'set null' }),
    imageUrl: text('image_url').default('').notNull(),
    externalUrl: text('external_url').default('').notNull(),
    highlights: jsonb('highlights').$type<string[]>().default([]).notNull(),
    isPublic: boolean('is_public').default(true).notNull(),
    sortOrder: integer('sort_order').default(0).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('portfolio_items_user_idx').on(table.userId)]
);

// 10. Book Library & Media Library & Reviews
export const books = pgTable(
  'books',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    author: text('author').notNull(),
    category: text('category').default('non-fiction').notNull(),
    language: text('language').default('English').notNull(),
    publicationYear: integer('publication_year'),
    status: text('status').default('want_to_read').notNull(), // want_to_read | reading | completed | paused | abandoned
    startDate: text('start_date').default('').notNull(),
    completionDate: text('completion_date').default('').notNull(),
    rating: integer('rating').default(0).notNull(),
    review: text('review').default('').notNull(),
    notes: text('notes').default('').notNull(),
    keyInsights: text('key_insights').default('').notNull(),
    goalId: integer('goal_id').references(() => goals.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('books_user_idx').on(table.userId)]
);

export const mediaItems = pgTable(
  'media_items',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    mediaType: text('media_type').default('movie').notNull(), // movie | series | documentary | other
    releaseYear: integer('release_year'),
    genre: text('genre').default('').notNull(),
    language: text('language').default('English').notNull(),
    status: text('status').default('want_to_watch').notNull(), // want_to_watch | watching | completed | paused | dropped
    rating: integer('rating').default(0).notNull(),
    review: text('review').default('').notNull(),
    notes: text('notes').default('').notNull(),
    watchedDate: text('watched_date').default('').notNull(),
    isFavorite: boolean('is_favorite').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('media_user_idx').on(table.userId)]
);

// 11. Personal Journal & Knowledge Base
export const journalEntries = pgTable(
  'journal_entries',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    content: text('content').default('').notNull(),
    entryType: text('entry_type').default('daily').notNull(), // daily | reflection | idea | research | learning | project_note
    category: text('category').default('general').notNull(),
    entryDate: text('entry_date').notNull(),
    goalId: integer('goal_id').references(() => goals.id, { onDelete: 'set null' }),
    projectId: integer('project_id').references(() => projects.id, { onDelete: 'set null' }),
    isPrivate: boolean('is_private').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('journal_user_idx').on(table.userId)]
);

// 12. Tags & Tag Links & Attachments
export const tags = pgTable(
  'tags',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('tags_user_name_idx').on(table.userId, table.name)]
);

export const tagLinks = pgTable(
  'tag_links',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    tagId: integer('tag_id')
      .references(() => tags.id, { onDelete: 'cascade' })
      .notNull(),
    entityType: text('entity_type').notNull(), // task | project | goal | book | journal
    entityId: integer('entity_id').notNull(),
  },
  (table) => [index('tag_links_entity_idx').on(table.entityType, table.entityId)]
);

export const attachments = pgTable(
  'attachments',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    originalName: text('original_name').notNull(),
    storedName: text('stored_name').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    entityType: text('entity_type').default('general').notNull(),
    entityId: integer('entity_id'),
    isPublic: boolean('is_public').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('attachments_user_idx').on(table.userId)]
);

// Drizzle Relations
export const usersRelations = relations(users, ({ one, many }) => ({
  profile: one(profiles, { fields: [users.id], references: [profiles.userId] }),
  goals: many(goals),
  projects: many(projects),
  tasks: many(tasks),
  events: many(events),
  habits: many(habits),
  skills: many(skills),
  books: many(books),
  mediaItems: many(mediaItems),
  journalEntries: many(journalEntries),
}));

export const goalsRelations = relations(goals, ({ one, many }) => ({
  user: one(users, { fields: [goals.userId], references: [users.id] }),
  milestones: many(milestones),
  tasks: many(tasks),
  projects: many(projects),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  user: one(users, { fields: [projects.userId], references: [users.id] }),
  goal: one(goals, { fields: [projects.goalId], references: [goals.id] }),
  milestones: many(projectMilestones),
  tasks: many(tasks),
}));

export const tasksRelations = relations(tasks, ({ one, many }) => ({
  user: one(users, { fields: [tasks.userId], references: [users.id] }),
  goal: one(goals, { fields: [tasks.goalId], references: [goals.id] }),
  project: one(projects, { fields: [tasks.projectId], references: [projects.id] }),
  subtasks: many(subtasks),
}));

export const habitsRelations = relations(habits, ({ one, many }) => ({
  user: one(users, { fields: [habits.userId], references: [users.id] }),
  records: many(habitRecords),
}));
