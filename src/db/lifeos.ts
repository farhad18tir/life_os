import { and, desc, eq, ilike, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  achievements,
  attachments,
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
  workExperiences,
} from './schema.ts';

function wrapDbError(label: string, error: unknown): never {
  console.error(`DB error [${label}]:`, error);
  throw new Error(`Database operation failed (${label}).`, { cause: error });
}

// ==========================================
// PROFILE & PUBLIC PORTFOLIO
// ==========================================
export async function getProfile(userId: number) {
  try {
    const rows = await db.select().from(profiles).where(eq(profiles.userId, userId));
    return rows[0] || null;
  } catch (e) {
    wrapDbError('getProfile', e);
  }
}

export async function updateProfile(userId: number, data: Record<string, unknown>) {
  try {
    const [updated] = await db
      .update(profiles)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(profiles.userId, userId))
      .returning();
    return updated;
  } catch (e) {
    wrapDbError('updateProfile', e);
  }
}

export async function getPublicPortfolioBySlug(slug: string) {
  try {
    const profRows = await db
      .select()
      .from(profiles)
      .where(and(eq(profiles.portfolioSlug, slug), eq(profiles.isPortfolioPublic, true)));

    const profile = profRows[0];
    if (!profile) return null;

    const vis = profile.visibilityConfig || {};
    const uid = profile.userId;

    const [eduList, expList, certList, achList, skillList, projList, itemList] = await Promise.all([
      vis.education !== false
        ? db.select().from(educations).where(and(eq(educations.userId, uid), eq(educations.isPublic, true)))
        : Promise.resolve([]),
      vis.experience !== false
        ? db.select().from(workExperiences).where(and(eq(workExperiences.userId, uid), eq(workExperiences.isPublic, true)))
        : Promise.resolve([]),
      vis.certificates !== false
        ? db.select().from(certificates).where(and(eq(certificates.userId, uid), eq(certificates.isPublic, true)))
        : Promise.resolve([]),
      vis.achievements !== false
        ? db.select().from(achievements).where(and(eq(achievements.userId, uid), eq(achievements.isPublic, true)))
        : Promise.resolve([]),
      vis.skills !== false
        ? db.select().from(skills).where(and(eq(skills.userId, uid), eq(skills.isPublic, true)))
        : Promise.resolve([]),
      vis.projects !== false
        ? db.select().from(projects).where(and(eq(projects.userId, uid), eq(projects.isPublicPortfolio, true)))
        : Promise.resolve([]),
      vis.projects !== false
        ? db.select().from(portfolioItems).where(and(eq(portfolioItems.userId, uid), eq(portfolioItems.isPublic, true)))
        : Promise.resolve([]),
    ]);

    return {
      profile: {
        fullName: profile.fullName,
        headline: profile.headline,
        shortIntro: profile.shortIntro,
        biography: vis.biography !== false ? profile.biography : '',
        avatarUrl: profile.avatarUrl,
        location: profile.location,
        contactEmail: vis.contact ? profile.contactEmail : '',
        phone: vis.contact ? profile.phone : '',
        website: profile.website,
        socialLinks: vis.socialLinks !== false ? profile.socialLinks : [],
        technicalSkills: vis.skills !== false ? profile.technicalSkills : [],
        softSkills: vis.skills !== false ? profile.softSkills : [],
        languages: profile.languages,
        interests: vis.interests !== false ? profile.interests : [],
        publications: vis.publications !== false ? profile.publications : [],
        portfolioSlug: profile.portfolioSlug,
        portfolioLang: profile.portfolioLang,
        visibilityConfig: vis,
      },
      educations: eduList,
      workExperiences: expList,
      certificates: certList,
      achievements: achList,
      skills: skillList,
      projects: projList,
      portfolioItems: itemList,
    };
  } catch (e) {
    wrapDbError('getPublicPortfolioBySlug', e);
  }
}

// ==========================================
// GOALS & MILESTONES
// ==========================================
export async function listGoals(userId: number) {
  try {
    const goalRows = await db
      .select()
      .from(goals)
      .where(eq(goals.userId, userId))
      .orderBy(desc(goals.updatedAt));
    const milestoneRows = await db
      .select()
      .from(milestones)
      .where(eq(milestones.userId, userId));

    return goalRows.map((g) => ({
      ...g,
      milestones: milestoneRows.filter((m) => m.goalId === g.id),
    }));
  } catch (e) {
    wrapDbError('listGoals', e);
  }
}

export async function createGoal(userId: number, data: typeof goals.$inferInsert) {
  try {
    const [row] = await db.insert(goals).values({ ...data, userId }).returning();
    return { ...row, milestones: [] };
  } catch (e) {
    wrapDbError('createGoal', e);
  }
}

export async function updateGoal(userId: number, id: number, data: Partial<typeof goals.$inferInsert>) {
  try {
    const [row] = await db
      .update(goals)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(goals.id, id), eq(goals.userId, userId)))
      .returning();
    return row || null;
  } catch (e) {
    wrapDbError('updateGoal', e);
  }
}

export async function deleteGoal(userId: number, id: number) {
  try {
    const [row] = await db
      .delete(goals)
      .where(and(eq(goals.id, id), eq(goals.userId, userId)))
      .returning();
    return row || null;
  } catch (e) {
    wrapDbError('deleteGoal', e);
  }
}

export async function createMilestone(userId: number, goalId: number, data: { title: string; dueDate: string; isCompleted: boolean }) {
  try {
    const [goal] = await db.select().from(goals).where(and(eq(goals.id, goalId), eq(goals.userId, userId)));
    if (!goal) return null;
    const [row] = await db
      .insert(milestones)
      .values({ userId, goalId, title: data.title, dueDate: data.dueDate, isCompleted: data.isCompleted })
      .returning();
    await recomputeGoalProgress(userId, goalId);
    return row;
  } catch (e) {
    wrapDbError('createMilestone', e);
  }
}

export async function toggleMilestone(userId: number, milestoneId: number) {
  try {
    const [existing] = await db
      .select()
      .from(milestones)
      .where(and(eq(milestones.id, milestoneId), eq(milestones.userId, userId)));
    if (!existing) return null;

    const nextDone = !existing.isCompleted;
    const [updated] = await db
      .update(milestones)
      .set({
        isCompleted: nextDone,
        completedAt: nextDone ? new Date().toISOString().slice(0, 10) : '',
      })
      .where(and(eq(milestones.id, milestoneId), eq(milestones.userId, userId)))
      .returning();

    await recomputeGoalProgress(userId, existing.goalId);
    return updated;
  } catch (e) {
    wrapDbError('toggleMilestone', e);
  }
}

export async function deleteMilestone(userId: number, milestoneId: number) {
  try {
    const [deleted] = await db
      .delete(milestones)
      .where(and(eq(milestones.id, milestoneId), eq(milestones.userId, userId)))
      .returning();
    if (deleted) {
      await recomputeGoalProgress(userId, deleted.goalId);
    }
    return deleted || null;
  } catch (e) {
    wrapDbError('deleteMilestone', e);
  }
}

async function recomputeGoalProgress(userId: number, goalId: number) {
  const list = await db
    .select()
    .from(milestones)
    .where(and(eq(milestones.goalId, goalId), eq(milestones.userId, userId)));
  if (list.length === 0) return;
  const doneCount = list.filter((m) => m.isCompleted).length;
  const progress = Math.round((doneCount / list.length) * 100);
  await db
    .update(goals)
    .set({ progress, updatedAt: new Date() })
    .where(and(eq(goals.id, goalId), eq(goals.userId, userId)));
}

// ==========================================
// PROJECTS, MILESTONES & PROJECT SKILLS
// ==========================================
export async function listProjects(userId: number) {
  try {
    const [projRows, msRows, psRows] = await Promise.all([
      db.select().from(projects).where(eq(projects.userId, userId)).orderBy(desc(projects.updatedAt)),
      db.select().from(projectMilestones).where(eq(projectMilestones.userId, userId)),
      db.select().from(projectSkills).where(eq(projectSkills.userId, userId)),
    ]);

    return projRows.map((p) => ({
      ...p,
      milestones: msRows.filter((m) => m.projectId === p.id),
      skillIds: psRows.filter((ps) => ps.projectId === p.id).map((ps) => ps.skillId),
    }));
  } catch (e) {
    wrapDbError('listProjects', e);
  }
}

export async function createProject(userId: number, data: typeof projects.$inferInsert) {
  try {
    const [row] = await db.insert(projects).values({ ...data, userId }).returning();
    return { ...row, milestones: [], skillIds: [] };
  } catch (e) {
    wrapDbError('createProject', e);
  }
}

export async function updateProject(userId: number, id: number, data: Partial<typeof projects.$inferInsert>) {
  try {
    const [row] = await db
      .update(projects)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(projects.id, id), eq(projects.userId, userId)))
      .returning();
    return row || null;
  } catch (e) {
    wrapDbError('updateProject', e);
  }
}

export async function deleteProject(userId: number, id: number) {
  try {
    const [row] = await db
      .delete(projects)
      .where(and(eq(projects.id, id), eq(projects.userId, userId)))
      .returning();
    return row || null;
  } catch (e) {
    wrapDbError('deleteProject', e);
  }
}

export async function createProjectMilestone(userId: number, projectId: number, data: { title: string; dueDate: string }) {
  try {
    const [proj] = await db.select().from(projects).where(and(eq(projects.id, projectId), eq(projects.userId, userId)));
    if (!proj) return null;
    const [row] = await db
      .insert(projectMilestones)
      .values({ userId, projectId, title: data.title, dueDate: data.dueDate })
      .returning();
    return row;
  } catch (e) {
    wrapDbError('createProjectMilestone', e);
  }
}

export async function toggleProjectMilestone(userId: number, id: number) {
  try {
    const [existing] = await db
      .select()
      .from(projectMilestones)
      .where(and(eq(projectMilestones.id, id), eq(projectMilestones.userId, userId)));
    if (!existing) return null;
    const [updated] = await db
      .update(projectMilestones)
      .set({ isCompleted: !existing.isCompleted })
      .where(and(eq(projectMilestones.id, id), eq(projectMilestones.userId, userId)))
      .returning();
    return updated;
  } catch (e) {
    wrapDbError('toggleProjectMilestone', e);
  }
}

export async function setProjectSkills(userId: number, projectId: number, skillIds: number[]) {
  try {
    const [proj] = await db.select().from(projects).where(and(eq(projects.id, projectId), eq(projects.userId, userId)));
    if (!proj) return null;
    await db.delete(projectSkills).where(and(eq(projectSkills.projectId, projectId), eq(projectSkills.userId, userId)));
    if (skillIds.length > 0) {
      await db.insert(projectSkills).values(skillIds.map((skillId) => ({ userId, projectId, skillId })));
    }
    return skillIds;
  } catch (e) {
    wrapDbError('setProjectSkills', e);
  }
}

// ==========================================
// TASKS & SUBTASKS
// ==========================================
export async function listTasks(userId: number) {
  try {
    const [taskRows, subRows] = await Promise.all([
      db.select().from(tasks).where(eq(tasks.userId, userId)).orderBy(desc(tasks.createdAt)),
      db.select().from(subtasks).where(eq(subtasks.userId, userId)),
    ]);
    return taskRows.map((t) => ({
      ...t,
      subtasks: subRows.filter((s) => s.taskId === t.id),
    }));
  } catch (e) {
    wrapDbError('listTasks', e);
  }
}

export async function createTask(userId: number, data: typeof tasks.$inferInsert) {
  try {
    const [row] = await db.insert(tasks).values({ ...data, userId }).returning();
    return { ...row, subtasks: [] };
  } catch (e) {
    wrapDbError('createTask', e);
  }
}

export async function updateTask(userId: number, id: number, data: Partial<typeof tasks.$inferInsert>) {
  try {
    const patch = {
      ...data,
      completedAt:
        data.status === 'done' ? new Date().toISOString().slice(0, 10) : data.status ? '' : undefined,
      updatedAt: new Date(),
    };
    const [row] = await db
      .update(tasks)
      .set(patch)
      .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
      .returning();
    return row || null;
  } catch (e) {
    wrapDbError('updateTask', e);
  }
}

export async function deleteTask(userId: number, id: number) {
  try {
    const [row] = await db
      .delete(tasks)
      .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
      .returning();
    return row || null;
  } catch (e) {
    wrapDbError('deleteTask', e);
  }
}

export async function createSubtask(userId: number, taskId: number, title: string) {
  try {
    const [task] = await db.select().from(tasks).where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)));
    if (!task) return null;
    const [row] = await db.insert(subtasks).values({ userId, taskId, title }).returning();
    return row;
  } catch (e) {
    wrapDbError('createSubtask', e);
  }
}

export async function toggleSubtask(userId: number, id: number) {
  try {
    const [existing] = await db
      .select()
      .from(subtasks)
      .where(and(eq(subtasks.id, id), eq(subtasks.userId, userId)));
    if (!existing) return null;
    const [updated] = await db
      .update(subtasks)
      .set({ isCompleted: !existing.isCompleted })
      .where(and(eq(subtasks.id, id), eq(subtasks.userId, userId)))
      .returning();
    return updated;
  } catch (e) {
    wrapDbError('toggleSubtask', e);
  }
}

// ==========================================
// CALENDAR EVENTS
// ==========================================
export async function listEvents(userId: number) {
  try {
    return await db.select().from(events).where(eq(events.userId, userId)).orderBy(events.startDate, events.startTime);
  } catch (e) {
    wrapDbError('listEvents', e);
  }
}

export async function createEvent(userId: number, data: typeof events.$inferInsert) {
  try {
    const [row] = await db.insert(events).values({ ...data, userId }).returning();
    return row;
  } catch (e) {
    wrapDbError('createEvent', e);
  }
}

export async function updateEvent(userId: number, id: number, data: Partial<typeof events.$inferInsert>) {
  try {
    const [row] = await db
      .update(events)
      .set(data)
      .where(and(eq(events.id, id), eq(events.userId, userId)))
      .returning();
    return row || null;
  } catch (e) {
    wrapDbError('updateEvent', e);
  }
}

export async function deleteEvent(userId: number, id: number) {
  try {
    const [row] = await db
      .delete(events)
      .where(and(eq(events.id, id), eq(events.userId, userId)))
      .returning();
    return row || null;
  } catch (e) {
    wrapDbError('deleteEvent', e);
  }
}

// ==========================================
// HABITS & CHECK-INS
// ==========================================
export async function listHabits(userId: number) {
  try {
    const [habitRows, recordRows] = await Promise.all([
      db.select().from(habits).where(eq(habits.userId, userId)).orderBy(habits.createdAt),
      db.select().from(habitRecords).where(eq(habitRecords.userId, userId)),
    ]);

    return habitRows.map((h) => {
      const records = recordRows.filter((r) => r.habitId === h.id && r.completed);
      const datesSet = new Set(records.map((r) => r.recordDate));
      let streak = 0;
      const cursor = new Date();
      for (let i = 0; i < 365; i++) {
        const key = cursor.toISOString().slice(0, 10);
        if (datesSet.has(key)) {
          streak++;
          cursor.setDate(cursor.getDate() - 1);
        } else if (i === 0) {
          cursor.setDate(cursor.getDate() - 1);
        } else {
          break;
        }
      }
      return {
        ...h,
        records,
        streak,
      };
    });
  } catch (e) {
    wrapDbError('listHabits', e);
  }
}

export async function createHabit(userId: number, data: typeof habits.$inferInsert) {
  try {
    const [row] = await db.insert(habits).values({ ...data, userId }).returning();
    return { ...row, records: [], streak: 0 };
  } catch (e) {
    wrapDbError('createHabit', e);
  }
}

export async function deleteHabit(userId: number, id: number) {
  try {
    const [row] = await db
      .delete(habits)
      .where(and(eq(habits.id, id), eq(habits.userId, userId)))
      .returning();
    return row || null;
  } catch (e) {
    wrapDbError('deleteHabit', e);
  }
}

export async function toggleHabitRecord(userId: number, habitId: number, recordDate: string) {
  try {
    const [habit] = await db
      .select()
      .from(habits)
      .where(and(eq(habits.id, habitId), eq(habits.userId, userId)));
    if (!habit) return null;

    const existing = await db
      .select()
      .from(habitRecords)
      .where(and(eq(habitRecords.habitId, habitId), eq(habitRecords.recordDate, recordDate), eq(habitRecords.userId, userId)));

    if (existing.length > 0) {
      await db
        .delete(habitRecords)
        .where(and(eq(habitRecords.id, existing[0].id), eq(habitRecords.userId, userId)));
      return { completed: false, recordDate };
    }

    const [created] = await db
      .insert(habitRecords)
      .values({ userId, habitId, recordDate, completed: true })
      .returning();
    return created;
  } catch (e) {
    wrapDbError('toggleHabitRecord', e);
  }
}

// ==========================================
// SKILLS & LEARNING ACTIVITIES
// ==========================================
export async function listSkills(userId: number) {
  try {
    return await db.select().from(skills).where(eq(skills.userId, userId)).orderBy(desc(skills.currentLevel));
  } catch (e) {
    wrapDbError('listSkills', e);
  }
}

export async function createSkill(userId: number, data: typeof skills.$inferInsert) {
  try {
    const [row] = await db.insert(skills).values({ ...data, userId }).returning();
    return row;
  } catch (e) {
    wrapDbError('createSkill', e);
  }
}

export async function updateSkill(userId: number, id: number, data: Partial<typeof skills.$inferInsert>) {
  try {
    const [row] = await db
      .update(skills)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(skills.id, id), eq(skills.userId, userId)))
      .returning();
    return row || null;
  } catch (e) {
    wrapDbError('updateSkill', e);
  }
}

export async function deleteSkill(userId: number, id: number) {
  try {
    const [row] = await db.delete(skills).where(and(eq(skills.id, id), eq(skills.userId, userId))).returning();
    return row || null;
  } catch (e) {
    wrapDbError('deleteSkill', e);
  }
}

export async function listLearningActivities(userId: number) {
  try {
    return await db.select().from(learningActivities).where(eq(learningActivities.userId, userId)).orderBy(desc(learningActivities.createdAt));
  } catch (e) {
    wrapDbError('listLearningActivities', e);
  }
}

export async function createLearningActivity(userId: number, data: typeof learningActivities.$inferInsert) {
  try {
    const [row] = await db.insert(learningActivities).values({ ...data, userId }).returning();
    return row;
  } catch (e) {
    wrapDbError('createLearningActivity', e);
  }
}

export async function updateLearningActivity(userId: number, id: number, data: Partial<typeof learningActivities.$inferInsert>) {
  try {
    const [row] = await db
      .update(learningActivities)
      .set(data)
      .where(and(eq(learningActivities.id, id), eq(learningActivities.userId, userId)))
      .returning();
    return row || null;
  } catch (e) {
    wrapDbError('updateLearningActivity', e);
  }
}

export async function deleteLearningActivity(userId: number, id: number) {
  try {
    const [row] = await db
      .delete(learningActivities)
      .where(and(eq(learningActivities.id, id), eq(learningActivities.userId, userId)))
      .returning();
    return row || null;
  } catch (e) {
    wrapDbError('deleteLearningActivity', e);
  }
}

// ==========================================
// BOOKS & MEDIA & JOURNAL
// ==========================================
export async function listBooks(userId: number) {
  try {
    return await db.select().from(books).where(eq(books.userId, userId)).orderBy(desc(books.updatedAt));
  } catch (e) {
    wrapDbError('listBooks', e);
  }
}

export async function createBook(userId: number, data: typeof books.$inferInsert) {
  try {
    const [row] = await db.insert(books).values({ ...data, userId }).returning();
    return row;
  } catch (e) {
    wrapDbError('createBook', e);
  }
}

export async function updateBook(userId: number, id: number, data: Partial<typeof books.$inferInsert>) {
  try {
    const [row] = await db
      .update(books)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(books.id, id), eq(books.userId, userId)))
      .returning();
    return row || null;
  } catch (e) {
    wrapDbError('updateBook', e);
  }
}

export async function deleteBook(userId: number, id: number) {
  try {
    const [row] = await db.delete(books).where(and(eq(books.id, id), eq(books.userId, userId))).returning();
    return row || null;
  } catch (e) {
    wrapDbError('deleteBook', e);
  }
}

export async function listMedia(userId: number) {
  try {
    return await db.select().from(mediaItems).where(eq(mediaItems.userId, userId)).orderBy(desc(mediaItems.updatedAt));
  } catch (e) {
    wrapDbError('listMedia', e);
  }
}

export async function createMedia(userId: number, data: typeof mediaItems.$inferInsert) {
  try {
    const [row] = await db.insert(mediaItems).values({ ...data, userId }).returning();
    return row;
  } catch (e) {
    wrapDbError('createMedia', e);
  }
}

export async function updateMedia(userId: number, id: number, data: Partial<typeof mediaItems.$inferInsert>) {
  try {
    const [row] = await db
      .update(mediaItems)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(mediaItems.id, id), eq(mediaItems.userId, userId)))
      .returning();
    return row || null;
  } catch (e) {
    wrapDbError('updateMedia', e);
  }
}

export async function deleteMedia(userId: number, id: number) {
  try {
    const [row] = await db.delete(mediaItems).where(and(eq(mediaItems.id, id), eq(mediaItems.userId, userId))).returning();
    return row || null;
  } catch (e) {
    wrapDbError('deleteMedia', e);
  }
}

export async function listJournalEntries(userId: number) {
  try {
    return await db.select().from(journalEntries).where(eq(journalEntries.userId, userId)).orderBy(desc(journalEntries.entryDate), desc(journalEntries.createdAt));
  } catch (e) {
    wrapDbError('listJournalEntries', e);
  }
}

export async function createJournalEntry(userId: number, data: typeof journalEntries.$inferInsert) {
  try {
    const [row] = await db.insert(journalEntries).values({ ...data, userId }).returning();
    return row;
  } catch (e) {
    wrapDbError('createJournalEntry', e);
  }
}

export async function updateJournalEntry(userId: number, id: number, data: Partial<typeof journalEntries.$inferInsert>) {
  try {
    const [row] = await db
      .update(journalEntries)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(journalEntries.id, id), eq(journalEntries.userId, userId)))
      .returning();
    return row || null;
  } catch (e) {
    wrapDbError('updateJournalEntry', e);
  }
}

export async function deleteJournalEntry(userId: number, id: number) {
  try {
    const [row] = await db.delete(journalEntries).where(and(eq(journalEntries.id, id), eq(journalEntries.userId, userId))).returning();
    return row || null;
  } catch (e) {
    wrapDbError('deleteJournalEntry', e);
  }
}

// ==========================================
// CREDENTIALS & PORTFOLIO ITEMS
// ==========================================
export async function listCredentials(userId: number) {
  try {
    const [edu, exp, cert, ach, port] = await Promise.all([
      db.select().from(educations).where(eq(educations.userId, userId)),
      db.select().from(workExperiences).where(eq(workExperiences.userId, userId)),
      db.select().from(certificates).where(eq(certificates.userId, userId)),
      db.select().from(achievements).where(eq(achievements.userId, userId)),
      db.select().from(portfolioItems).where(eq(portfolioItems.userId, userId)),
    ]);
    return { educations: edu, workExperiences: exp, certificates: cert, achievements: ach, portfolioItems: port };
  } catch (e) {
    wrapDbError('listCredentials', e);
  }
}

export async function createEducation(userId: number, data: typeof educations.$inferInsert) {
  try {
    const [row] = await db.insert(educations).values({ ...data, userId }).returning();
    return row;
  } catch (e) {
    wrapDbError('createEducation', e);
  }
}

export async function deleteEducation(userId: number, id: number) {
  try {
    const [row] = await db.delete(educations).where(and(eq(educations.id, id), eq(educations.userId, userId))).returning();
    return row || null;
  } catch (e) {
    wrapDbError('deleteEducation', e);
  }
}

export async function createWorkExperience(userId: number, data: typeof workExperiences.$inferInsert) {
  try {
    const [row] = await db.insert(workExperiences).values({ ...data, userId }).returning();
    return row;
  } catch (e) {
    wrapDbError('createWorkExperience', e);
  }
}

export async function deleteWorkExperience(userId: number, id: number) {
  try {
    const [row] = await db.delete(workExperiences).where(and(eq(workExperiences.id, id), eq(workExperiences.userId, userId))).returning();
    return row || null;
  } catch (e) {
    wrapDbError('deleteWorkExperience', e);
  }
}

export async function createCertificate(userId: number, data: typeof certificates.$inferInsert) {
  try {
    const [row] = await db.insert(certificates).values({ ...data, userId }).returning();
    return row;
  } catch (e) {
    wrapDbError('createCertificate', e);
  }
}

export async function deleteCertificate(userId: number, id: number) {
  try {
    const [row] = await db.delete(certificates).where(and(eq(certificates.id, id), eq(certificates.userId, userId))).returning();
    return row || null;
  } catch (e) {
    wrapDbError('deleteCertificate', e);
  }
}

export async function createAchievement(userId: number, data: typeof achievements.$inferInsert) {
  try {
    const [row] = await db.insert(achievements).values({ ...data, userId }).returning();
    return row;
  } catch (e) {
    wrapDbError('createAchievement', e);
  }
}

export async function deleteAchievement(userId: number, id: number) {
  try {
    const [row] = await db.delete(achievements).where(and(eq(achievements.id, id), eq(achievements.userId, userId))).returning();
    return row || null;
  } catch (e) {
    wrapDbError('deleteAchievement', e);
  }
}

export async function createPortfolioItem(userId: number, data: typeof portfolioItems.$inferInsert) {
  try {
    const [row] = await db.insert(portfolioItems).values({ ...data, userId }).returning();
    return row;
  } catch (e) {
    wrapDbError('createPortfolioItem', e);
  }
}

export async function deletePortfolioItem(userId: number, id: number) {
  try {
    const [row] = await db.delete(portfolioItems).where(and(eq(portfolioItems.id, id), eq(portfolioItems.userId, userId))).returning();
    return row || null;
  } catch (e) {
    wrapDbError('deletePortfolioItem', e);
  }
}

// ==========================================
// ATTACHMENTS
// ==========================================
export async function createAttachment(userId: number, data: typeof attachments.$inferInsert) {
  try {
    const [row] = await db.insert(attachments).values({ ...data, userId }).returning();
    return row;
  } catch (e) {
    wrapDbError('createAttachment', e);
  }
}

export async function getAttachmentById(id: number) {
  try {
    const rows = await db.select().from(attachments).where(eq(attachments.id, id));
    return rows[0] || null;
  } catch (e) {
    wrapDbError('getAttachmentById', e);
  }
}

export async function listAttachments(userId: number) {
  try {
    return await db.select().from(attachments).where(eq(attachments.userId, userId)).orderBy(desc(attachments.createdAt));
  } catch (e) {
    wrapDbError('listAttachments', e);
  }
}

// ==========================================
// DASHBOARD, ANALYTICS & GLOBAL SEARCH
// ==========================================
export async function getDashboardAndAnalytics(userId: number) {
  try {
    const [
      goalList,
      projectList,
      taskList,
      eventList,
      habitList,
      skillList,
      learningList,
      bookList,
      mediaList,
      journalList,
      achList,
    ] = await Promise.all([
      listGoals(userId),
      listProjects(userId),
      listTasks(userId),
      listEvents(userId),
      listHabits(userId),
      listSkills(userId),
      listLearningActivities(userId),
      listBooks(userId),
      listMedia(userId),
      listJournalEntries(userId),
      db.select().from(achievements).where(eq(achievements.userId, userId)),
    ]);

    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);

    // Build 7-day real habit & productivity series from database records
    const weeklySeries = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      const habitCompletions = habitList.reduce(
        (acc, h) => acc + (h.records.some((r) => r.recordDate === dateStr) ? 1 : 0),
        0
      );
      const tasksCompleted = taskList.filter((t) => t.completedAt === dateStr).length;
      const learningMins = learningList
        .filter((l) => l.activityDate === dateStr)
        .reduce((sum, l) => sum + l.durationMinutes, 0);

      weeklySeries.push({
        date: dateStr,
        label: dateStr.slice(5),
        habitCompletions,
        tasksCompleted,
        learningHours: Number((learningMins / 60).toFixed(1)),
      });
    }

    return {
      todayStr,
      goals: goalList,
      projects: projectList,
      tasks: taskList,
      events: eventList,
      habits: habitList,
      skills: skillList,
      learningActivities: learningList,
      books: bookList,
      media: mediaList,
      journalEntries: journalList,
      achievements: achList,
      analytics: {
        weeklySeries,
        totalLearningHours: Number(
          (learningList.reduce((acc, l) => acc + l.durationMinutes, 0) / 60).toFixed(1)
        ),
        completedTasksCount: taskList.filter((t) => t.status === 'done').length,
        activeGoalsCount: goalList.filter((g) => g.status === 'active').length,
        completedGoalsCount: goalList.filter((g) => g.status === 'completed').length,
        completedBooksCount: bookList.filter((b) => b.status === 'completed').length,
        completedMediaCount: mediaList.filter((m) => m.status === 'completed').length,
      },
    };
  } catch (e) {
    wrapDbError('getDashboardAndAnalytics', e);
  }
}

export async function globalSearch(userId: number, query: string) {
  try {
    const q = `%${query.trim()}%`;
    if (!query.trim()) return [];

    const [gRows, pRows, tRows, sRows, bRows, mRows, jRows, eRows] = await Promise.all([
      db.select().from(goals).where(and(eq(goals.userId, userId), or(ilike(goals.title, q), ilike(goals.description, q), ilike(goals.category, q)))),
      db.select().from(projects).where(and(eq(projects.userId, userId), or(ilike(projects.title, q), ilike(projects.description, q), ilike(projects.category, q)))),
      db.select().from(tasks).where(and(eq(tasks.userId, userId), or(ilike(tasks.title, q), ilike(tasks.description, q), ilike(tasks.status, q)))),
      db.select().from(skills).where(and(eq(skills.userId, userId), or(ilike(skills.name, q), ilike(skills.category, q), ilike(skills.description, q)))),
      db.select().from(books).where(and(eq(books.userId, userId), or(ilike(books.title, q), ilike(books.author, q), ilike(books.category, q)))),
      db.select().from(mediaItems).where(and(eq(mediaItems.userId, userId), or(ilike(mediaItems.title, q), ilike(mediaItems.genre, q)))),
      db.select().from(journalEntries).where(and(eq(journalEntries.userId, userId), or(ilike(journalEntries.title, q), ilike(journalEntries.content, q), ilike(journalEntries.category, q)))),
      db.select().from(events).where(and(eq(events.userId, userId), or(ilike(events.title, q), ilike(events.description, q)))),
    ]);

    return [
      ...gRows.map((r) => ({ module: 'goals', id: r.id, title: r.title, subtitle: `${r.category} · ${r.status}` })),
      ...pRows.map((r) => ({ module: 'projects', id: r.id, title: r.title, subtitle: `${r.category} · ${r.status}` })),
      ...tRows.map((r) => ({ module: 'tasks', id: r.id, title: r.title, subtitle: `${r.priority} · ${r.status}` })),
      ...sRows.map((r) => ({ module: 'skills', id: r.id, title: r.name, subtitle: `${r.category} · ${r.currentLevel}%` })),
      ...bRows.map((r) => ({ module: 'books', id: r.id, title: r.title, subtitle: `${r.author} · ${r.status}` })),
      ...mRows.map((r) => ({ module: 'media', id: r.id, title: r.title, subtitle: `${r.mediaType} · ${r.status}` })),
      ...jRows.map((r) => ({ module: 'journal', id: r.id, title: r.title, subtitle: `${r.entryType} · ${r.entryDate}` })),
      ...eRows.map((r) => ({ module: 'calendar', id: r.id, title: r.title, subtitle: `${r.startDate} · ${r.startTime}` })),
    ];
  } catch (e) {
    wrapDbError('globalSearch', e);
  }
}
