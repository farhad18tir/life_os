import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  achievements,
  books,
  certificates,
  educations,
  events,
  goals,
  habitRecords,
  habits,
  journalEntries,
  learningActivities,
  mediaItems,
  milestones,
  portfolioItems,
  profiles,
  projectMilestones,
  projectSkills,
  projects,
  skills,
  subtasks,
  tasks,
  users,
  workExperiences,
} from './schema.ts';

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName = ''
) {
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email: email || `${uid}@user.local`,
        displayName,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: email || `${uid}@user.local`,
          updatedAt: new Date(),
        },
      })
      .returning();

    const user = result[0];

    const slugBase = (displayName || email.split('@')[0] || 'member')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 28);
    const defaultSlug = `${slugBase || 'member'}-${user.id}`;

    await db
      .insert(profiles)
      .values({
        userId: user.id,
        fullName: displayName || email.split('@')[0] || 'LIFE OS Member',
        contactEmail: email,
        portfolioSlug: defaultSlug,
      })
      .onConflictDoNothing({ target: profiles.userId });

    return user;
  } catch (error) {
    console.error('Failed to get or create user:', error);
    throw new Error('Failed to synchronize user account.', { cause: error });
  }
}

export async function getUserById(userId: number) {
  try {
    const rows = await db.select().from(users).where(eq(users.id, userId));
    return rows[0] || null;
  } catch (error) {
    console.error('Failed to fetch user:', error);
    throw new Error('Failed to load user account.', { cause: error });
  }
}

export async function updateUserPreferences(
  userId: number,
  prefs: {
    displayName?: string;
    preferredLang?: string;
    preferredTheme?: string;
    numberFormat?: string;
    calendarSystem?: string;
    dashboardLayout?: string[];
  }
) {
  try {
    const [updated] = await db
      .update(users)
      .set({
        ...prefs,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();
    return updated;
  } catch (error) {
    console.error('Failed to update user preferences:', error);
    throw new Error('Failed to update preferences.', { cause: error });
  }
}

export async function seedSampleDataForUser(userId: number) {
  try {
    const existingGoals = await db
      .select({ id: goals.id })
      .from(goals)
      .where(eq(goals.userId, userId));
    if (existingGoals.length > 0) {
      return { seeded: false, message: 'Workspace already contains user data.' };
    }

    const today = new Date();
    const fmt = (d: Date) => d.toISOString().slice(0, 10);
    const addDays = (days: number) => {
      const d = new Date(today);
      d.setDate(d.getDate() + days);
      return fmt(d);
    };

    // Update profile with rich starter portfolio fields
    await db
      .update(profiles)
      .set({
        headline: 'Principal Systems Architect & Product Engineer',
        shortIntro:
          'Designing resilient distributed platforms, multilingual knowledge tools, and human-centered software.',
        biography:
          'Over a decade of experience leading full-stack architecture, TypeScript systems, and database engineering across Europe and remote product teams.',
        location: 'Berlin, Germany',
        avatarUrl: '/src/assets/images/avatar_architect_portrait_1795954440778.jpg',
        technicalSkills: [
          'TypeScript',
          'PostgreSQL',
          'React',
          'Node.js',
          'Docker',
          'System Design',
        ],
        softSkills: [
          'Technical Leadership',
          'Product Strategy',
          'Cross-Cultural Communication',
        ],
        languages: [
          { name: 'English', level: 'C2' },
          { name: 'German', level: 'B2' },
          { name: 'Persian', level: 'Native' },
        ],
        interests: ['Systems Architecture', 'Typography', 'Philosophy of Technology', 'Endurance Running'],
        publications: [
          {
            title: 'Designing Multilingual RTL/LTR Web Platforms',
            venue: 'Systems Engineering Journal',
            year: '2025',
          },
        ],
        socialLinks: [
          { label: 'GitHub', url: 'https://github.com' },
          { label: 'LinkedIn', url: 'https://linkedin.com' },
        ],
        isPortfolioPublic: true,
        updatedAt: new Date(),
      })
      .where(eq(profiles.userId, userId));

    // Goals
    const [g1, g2, g3] = await db
      .insert(goals)
      .values([
        {
          userId,
          title: 'Ship Distributed Knowledge Platform v2',
          description: 'Architect and launch a production-grade multilingual knowledge & productivity suite.',
          horizon: 'medium_term',
          category: 'professional',
          priority: 'high',
          status: 'active',
          targetMetric: 100,
          currentMetric: 68,
          unit: '%',
          progress: 68,
          startDate: addDays(-30),
          targetDate: addDays(45),
        },
        {
          userId,
          title: 'Complete C1 German Fluency Milestone',
          description: 'Read 6 German technical/literary books and practice speaking 4x per week.',
          horizon: 'long_term',
          category: 'educational',
          priority: 'medium',
          status: 'active',
          targetMetric: 120,
          currentMetric: 74,
          unit: 'hrs',
          progress: 62,
          startDate: addDays(-60),
          targetDate: addDays(90),
        },
        {
          userId,
          title: 'Half-Marathon Endurance Base',
          description: 'Build consistent aerobic mileage without injury.',
          horizon: 'short_term',
          category: 'health',
          priority: 'medium',
          status: 'active',
          targetMetric: 21,
          currentMetric: 14,
          unit: 'km',
          progress: 67,
          startDate: addDays(-21),
          targetDate: addDays(30),
        },
      ])
      .returning();

    await db.insert(milestones).values([
      { userId, goalId: g1.id, title: 'PostgreSQL schema & ownership guards', isCompleted: true, dueDate: addDays(-15), sortOrder: 1 },
      { userId, goalId: g1.id, title: 'Multilingual EN/DE/FA RTL system', isCompleted: true, dueDate: addDays(-5), sortOrder: 2 },
      { userId, goalId: g1.id, title: 'Docker & Nginx production rollout', isCompleted: false, dueDate: addDays(20), sortOrder: 3 },
      { userId, goalId: g2.id, title: 'Finish B2.2 grammar & idiom workbook', isCompleted: true, dueDate: addDays(-10), sortOrder: 1 },
      { userId, goalId: g2.id, title: 'Pass mock Goethe C1 reading exam', isCompleted: false, dueDate: addDays(35), sortOrder: 2 },
    ]);

    // Projects
    const [p1, p2] = await db
      .insert(projects)
      .values([
        {
          userId,
          title: 'LIFE OS Core Architecture',
          description: 'Integrated personal operating system combining productivity, learning, and public portfolio.',
          category: 'Engineering',
          status: 'active',
          startDate: addDays(-25),
          endDate: addDays(30),
          objectives: 'Unify tasks, goals, habits, and portfolio under strict user isolation.',
          progress: 72,
          coverImageUrl: '/src/assets/images/portfolio_workspace_cover_1795954441101.jpg',
          goalId: g1.id,
          isPublicPortfolio: true,
          portfolioSummary: 'Full-stack TypeScript & PostgreSQL personal operating system with EN/DE/FA RTL support.',
        },
        {
          userId,
          title: 'Bilingual Technical Essay Series',
          description: 'Curated essays on software craftsmanship, calm interfaces, and personal knowledge.',
          category: 'Writing',
          status: 'completed',
          startDate: addDays(-90),
          endDate: addDays(-10),
          objectives: 'Publish 8 long-form essays with architectural diagrams.',
          progress: 100,
          coverImageUrl: '/src/assets/images/library_editorial_still_1795954441632.jpg',
          isPublicPortfolio: true,
          portfolioSummary: 'Eight editorial essays examining calm software design and database modeling.',
        },
      ])
      .returning();

    await db.insert(projectMilestones).values([
      { userId, projectId: p1.id, title: 'Database modeling & Drizzle migrations', isCompleted: true, dueDate: addDays(-12) },
      { userId, projectId: p1.id, title: 'Analytics & Cross-module search', isCompleted: false, dueDate: addDays(14) },
    ]);

    // Tasks
    const [t1] = await db
      .insert(tasks)
      .values([
        {
          userId,
          title: 'Finalize PostgreSQL query indexes for search',
          description: 'Verify latency across goals, projects, and journal entries.',
          priority: 'high',
          status: 'in_progress',
          startDate: fmt(today),
          dueDate: addDays(2),
          estimatedMinutes: 60,
          actualMinutes: 35,
          goalId: g1.id,
          projectId: p1.id,
        },
        {
          userId,
          title: 'Review German C1 essay draft',
          description: 'Refine connectors and academic vocabulary.',
          priority: 'medium',
          status: 'todo',
          startDate: fmt(today),
          dueDate: addDays(4),
          estimatedMinutes: 45,
          goalId: g2.id,
        },
        {
          userId,
          title: '10km tempo endurance run',
          description: 'Morning loop along the river.',
          priority: 'medium',
          status: 'done',
          startDate: addDays(-1),
          dueDate: addDays(-1),
          estimatedMinutes: 55,
          actualMinutes: 52,
          completedAt: addDays(-1),
          goalId: g3.id,
        },
      ])
      .returning();

    await db.insert(subtasks).values([
      { userId, taskId: t1.id, title: 'Inspect query plan on goals_user_idx', isCompleted: true },
      { userId, taskId: t1.id, title: 'Add integration test for ownership guard', isCompleted: false },
    ]);

    // Events
    await db.insert(events).values([
      {
        userId,
        title: 'Architecture Review & Weekly Planning',
        description: 'Review active milestones and next week priorities.',
        eventType: 'meeting',
        startDate: fmt(today),
        startTime: '10:00',
        endTime: '11:00',
        location: 'Studio Desk',
        projectId: p1.id,
      },
      {
        userId,
        title: 'German Conversation Session',
        description: '45-minute structured speaking practice.',
        eventType: 'learning',
        startDate: addDays(1),
        startTime: '18:00',
        endTime: '18:45',
        goalId: g2.id,
      },
      {
        userId,
        title: 'Production Deployment Dry Run',
        description: 'Verify Docker Compose & Nginx reverse proxy on Ubuntu staging.',
        eventType: 'deadline',
        startDate: addDays(5),
        startTime: '14:00',
        endTime: '15:30',
        projectId: p1.id,
      },
    ]);

    // Habits + 7 days history
    const [h1, h2, h3] = await db
      .insert(habits)
      .values([
        { userId, title: 'Deep Technical Reading', description: '30 minutes uninterrupted reading', category: 'learning', frequency: 'daily', targetDaysPerWeek: 7 },
        { userId, title: 'Systems Coding Practice', description: 'Focused architecture or algorithm practice', category: 'craft', frequency: 'daily', targetDaysPerWeek: 5 },
        { userId, title: 'Morning Run / Mobility', description: 'Physical conditioning & focus', category: 'health', frequency: 'daily', targetDaysPerWeek: 5 },
      ])
      .returning();

    const habitRecs: { userId: number; habitId: number; recordDate: string; completed: boolean }[] = [];
    for (let i = 0; i < 10; i++) {
      const d = addDays(-i);
      if (i % 4 !== 3) habitRecs.push({ userId, habitId: h1.id, recordDate: d, completed: true });
      if (i % 3 !== 2) habitRecs.push({ userId, habitId: h2.id, recordDate: d, completed: true });
      if (i % 2 === 0) habitRecs.push({ userId, habitId: h3.id, recordDate: d, completed: true });
    }
    await db.insert(habitRecords).values(habitRecs);

    // Skills & Learning
    const [s1, s2] = await db
      .insert(skills)
      .values([
        { userId, name: 'PostgreSQL Performance & Modeling', category: 'Data Engineering', currentLevel: 82, targetLevel: 95, description: 'Schema normalization, indexing, query planning.', evidence: 'Designed 25-table normalized LIFE OS schema.', isPublic: true },
        { userId, name: 'Multilingual UI & RTL Architecture', category: 'Frontend Systems', currentLevel: 78, targetLevel: 92, description: 'Logical CSS properties, Jalali/Gregorian formatting, i18n.', evidence: 'Built EN/DE/FA LIFE OS interface.', isPublic: true },
      ])
      .returning();

    await db.insert(projectSkills).values([
      { userId, projectId: p1.id, skillId: s1.id },
      { userId, projectId: p1.id, skillId: s2.id },
    ]);

    await db.insert(learningActivities).values([
      { userId, skillId: s1.id, goalId: g1.id, projectId: p1.id, title: 'Designing Data-Intensive Applications Ch. 7', activityType: 'book', provider: "O'Reilly", durationMinutes: 140, progress: 100, status: 'completed', activityDate: addDays(-4) },
      { userId, skillId: s2.id, goalId: g1.id, title: 'Bidirectional Typography & CSS Logical Properties', activityType: 'research', provider: 'W3C', durationMinutes: 90, progress: 80, status: 'in_progress', activityDate: addDays(-1) },
    ]);

    // Books & Media
    await db.insert(books).values([
      { userId, title: 'Designing Data-Intensive Applications', author: 'Martin Kleppmann', category: 'Systems', language: 'English', publicationYear: 2017, status: 'completed', completionDate: addDays(-12), rating: 5, keyInsights: 'Reliable systems isolate failure domains and treat state transitions explicitly.', goalId: g1.id },
      { userId, title: 'The Architecture of Happiness', author: 'Alain de Botton', category: 'Design & Philosophy', language: 'English', publicationYear: 2006, status: 'reading', startDate: addDays(-6), rating: 4, keyInsights: 'Our physical and digital environments quietly shape our habits of thought.' },
    ]);

    await db.insert(mediaItems).values([
      { userId, title: 'Rams', mediaType: 'documentary', releaseYear: 2018, genre: 'Design', language: 'English / German', status: 'completed', rating: 5, watchedDate: addDays(-9), isFavorite: true, notes: 'Less, but better — clarity through subtraction.' },
      { userId, title: 'Dark', mediaType: 'series', releaseYear: 2017, genre: 'Sci-Fi', language: 'German', status: 'watching', rating: 5, notes: 'Great German listening practice.' },
    ]);

    // Journal
    await db.insert(journalEntries).values([
      {
        userId,
        title: 'Clarity Through Connected Modules',
        content: 'When tasks link directly to long-term goals and books feed into skills, daily execution gains meaning without adding noise.',
        entryType: 'reflection',
        category: 'Productivity',
        entryDate: fmt(today),
        goalId: g1.id,
        projectId: p1.id,
        isPrivate: true,
      },
    ]);

    // Education, Experience, Certificates, Achievements, Portfolio
    await db.insert(educations).values([
      { userId, institution: 'Technical University of Munich', degree: 'M.Sc.', fieldOfStudy: 'Computer Science', startDate: '2016', endDate: '2018', description: 'Distributed systems and human-computer interaction.', isPublic: true },
    ]);

    await db.insert(workExperiences).values([
      { userId, company: 'Nordic Systems Studio', role: 'Principal Product Architect', location: 'Berlin', startDate: '2022', endDate: '', isCurrent: true, description: 'Leading architecture for collaborative knowledge software and PostgreSQL infrastructure.', isPublic: true },
    ]);

    await db.insert(certificates).values([
      { userId, title: 'PostgreSQL Professional Administration', issuer: 'Linux Foundation', issueDate: '2024-05', credentialId: 'PG-2024-8841', isPublic: true },
    ]);

    await db.insert(achievements).values([
      { userId, title: 'Zero-Downtime Multi-Region Migration', description: 'Migrated 4TB production PostgreSQL cluster with zero user-facing downtime.', date: '2025-03', category: 'Engineering', projectId: p1.id, isPublic: true },
    ]);

    await db.insert(portfolioItems).values([
      { userId, title: 'LIFE OS — Personal Operating System', subtitle: 'Multilingual Architecture', description: 'Full-stack life management platform in English, German, and Persian.', category: 'Product Engineering', projectId: p1.id, imageUrl: '/src/assets/images/portfolio_workspace_cover_1795954441101.jpg', highlights: ['EN / DE / FA RTL', 'PostgreSQL + Drizzle', 'Public Portfolio'], isPublic: true, sortOrder: 1 },
      { userId, title: 'Editorial Knowledge Monographs', subtitle: 'Design Essays', description: 'Curated series on calm software and architectural simplicity.', category: 'Writing', projectId: p2.id, imageUrl: '/src/assets/images/library_editorial_still_1795954441632.jpg', highlights: ['8 Published Essays', 'Bilingual'], isPublic: true, sortOrder: 2 },
    ]);

    return { seeded: true, message: 'Sample workspace data created.' };
  } catch (error) {
    console.error('Failed to seed sample data:', error);
    throw new Error('Failed to load sample workspace data.', { cause: error });
  }
}
