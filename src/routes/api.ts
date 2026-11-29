import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express, { Response } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { AuthRequest, requireAuth } from '../middleware/auth.ts';
import { getUserById, seedSampleDataForUser, updateUserPreferences } from '../db/users.ts';
import * as repo from '../db/lifeos.ts';
import {
  achievementSchema,
  bookSchema,
  certificateSchema,
  educationSchema,
  eventSchema,
  goalSchema,
  habitSchema,
  journalSchema,
  learningSchema,
  mediaSchema,
  milestoneSchema,
  portfolioItemSchema,
  preferencesSchema,
  profileUpdateSchema,
  projectSchema,
  skillSchema,
  taskSchema,
  workExperienceSchema,
} from '../validation/schemas.ts';

const router = express.Router();

const uploadsDir = path.resolve(process.cwd(), process.env.UPLOADS_DIR || 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const ALLOWED_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'text/plain',
  'text/markdown',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '');
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIMES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Allowed: JPEG, PNG, WebP, PDF, TXT, MD.'));
    }
  },
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
});

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
});

router.use(apiLimiter);

function parseId(raw: string): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function sendError(res: Response, status: number, message: string) {
  return res.status(status).json({ error: message });
}

// Health check
router.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'life-os', timestamp: new Date().toISOString() });
});

// Public Portfolio endpoint
router.get('/public/portfolio/:slug', async (req, res) => {
  try {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    if (!/^[a-z0-9-]+$/.test(slug)) {
      return sendError(res, 400, 'Invalid portfolio slug.');
    }
    const portfolio = await repo.getPublicPortfolioBySlug(slug);
    if (!portfolio) {
      return sendError(res, 404, 'Portfolio not found or private.');
    }
    res.json(portfolio);
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to load public portfolio.');
  }
});

// Public attachment serving (only if explicitly marked public)
router.get('/public/attachment/:id', async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid attachment ID.');
    const record = await repo.getAttachmentById(id);
    if (!record || !record.isPublic) {
      return sendError(res, 404, 'File not found.');
    }
    const resolved = path.resolve(uploadsDir, record.storedName);
    if (!resolved.startsWith(uploadsDir + path.sep) || !fs.existsSync(resolved)) {
      return sendError(res, 404, 'File not found.');
    }
    res.setHeader('Content-Type', record.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(resolved);
  } catch {
    sendError(res, 500, 'Failed to retrieve file.');
  }
});

// Authenticated user profile & preferences
router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getUserById(req.dbUserId!);
    const profile = await repo.getProfile(req.dbUserId!);
    res.json({ user, profile });
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to load account.');
  }
});

router.patch('/me/preferences', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = preferencesSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid input.');
    const updated = await updateUserPreferences(req.dbUserId!, parsed.data);
    res.json(updated);
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to update preferences.');
  }
});

router.post('/workspace/seed-demo', requireAuth, async (req: AuthRequest, res) => {
  try {
    const result = await seedSampleDataForUser(req.dbUserId!);
    res.json(result);
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to seed sample workspace.');
  }
});

// Dashboard & Analytics & Search
router.get('/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    const data = await repo.getDashboardAndAnalytics(req.dbUserId!);
    res.json(data);
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to load dashboard.');
  }
});

router.get('/search', requireAuth, async (req: AuthRequest, res) => {
  try {
    const q = String(req.query.q || '');
    const results = await repo.globalSearch(req.dbUserId!, q);
    res.json({ results });
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Search failed.');
  }
});

// Profile
router.get('/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await repo.getProfile(req.dbUserId!);
    res.json(profile);
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to load profile.');
  }
});

router.patch('/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid profile data.');
    const updated = await repo.updateProfile(req.dbUserId!, parsed.data);
    res.json(updated);
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to update profile.');
  }
});

// Goals & Milestones
router.get('/goals', requireAuth, async (req: AuthRequest, res) => {
  try {
    res.json(await repo.listGoals(req.dbUserId!));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to load goals.');
  }
});

router.post('/goals', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = goalSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid goal.');
    res.status(201).json(await repo.createGoal(req.dbUserId!, { ...parsed.data, userId: req.dbUserId! }));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to create goal.');
  }
});

router.patch('/goals/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid goal ID.');
    const parsed = goalSchema.partial().safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid goal.');
    const updated = await repo.updateGoal(req.dbUserId!, id, parsed.data);
    if (!updated) return sendError(res, 404, 'Goal not found.');
    res.json(updated);
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to update goal.');
  }
});

router.delete('/goals/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid goal ID.');
    const deleted = await repo.deleteGoal(req.dbUserId!, id);
    if (!deleted) return sendError(res, 404, 'Goal not found.');
    res.json({ deleted: true });
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to delete goal.');
  }
});

router.post('/goals/:id/milestones', requireAuth, async (req: AuthRequest, res) => {
  try {
    const goalId = parseId(req.params.id);
    if (!goalId) return sendError(res, 400, 'Invalid goal ID.');
    const parsed = milestoneSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid milestone.');
    const created = await repo.createMilestone(req.dbUserId!, goalId, parsed.data);
    if (!created) return sendError(res, 404, 'Goal not found.');
    res.status(201).json(created);
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to create milestone.');
  }
});

router.post('/milestones/:id/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid milestone ID.');
    const updated = await repo.toggleMilestone(req.dbUserId!, id);
    if (!updated) return sendError(res, 404, 'Milestone not found.');
    res.json(updated);
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to toggle milestone.');
  }
});

router.delete('/milestones/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid milestone ID.');
    const deleted = await repo.deleteMilestone(req.dbUserId!, id);
    if (!deleted) return sendError(res, 404, 'Milestone not found.');
    res.json({ deleted: true });
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to delete milestone.');
  }
});

// Projects
router.get('/projects', requireAuth, async (req: AuthRequest, res) => {
  try {
    res.json(await repo.listProjects(req.dbUserId!));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to load projects.');
  }
});

router.post('/projects', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = projectSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid project.');
    res.status(201).json(await repo.createProject(req.dbUserId!, { ...parsed.data, userId: req.dbUserId! }));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to create project.');
  }
});

router.patch('/projects/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid project ID.');
    const parsed = projectSchema.partial().safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid project.');
    const updated = await repo.updateProject(req.dbUserId!, id, parsed.data);
    if (!updated) return sendError(res, 404, 'Project not found.');
    res.json(updated);
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to update project.');
  }
});

router.delete('/projects/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid project ID.');
    const deleted = await repo.deleteProject(req.dbUserId!, id);
    if (!deleted) return sendError(res, 404, 'Project not found.');
    res.json({ deleted: true });
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to delete project.');
  }
});

router.post('/projects/:id/milestones', requireAuth, async (req: AuthRequest, res) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) return sendError(res, 400, 'Invalid project ID.');
    const parsed = milestoneSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid milestone.');
    const created = await repo.createProjectMilestone(req.dbUserId!, projectId, parsed.data);
    if (!created) return sendError(res, 404, 'Project not found.');
    res.status(201).json(created);
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to create project milestone.');
  }
});

router.post('/project-milestones/:id/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid ID.');
    const updated = await repo.toggleProjectMilestone(req.dbUserId!, id);
    if (!updated) return sendError(res, 404, 'Milestone not found.');
    res.json(updated);
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to toggle milestone.');
  }
});

router.put('/projects/:id/skills', requireAuth, async (req: AuthRequest, res) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) return sendError(res, 400, 'Invalid project ID.');
    const skillIds = Array.isArray(req.body?.skillIds)
      ? req.body.skillIds.map(Number).filter((n: number) => Number.isInteger(n) && n > 0)
      : [];
    const updated = await repo.setProjectSkills(req.dbUserId!, projectId, skillIds);
    if (!updated) return sendError(res, 404, 'Project not found.');
    res.json({ skillIds: updated });
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to link skills.');
  }
});

// Tasks & Subtasks
router.get('/tasks', requireAuth, async (req: AuthRequest, res) => {
  try {
    res.json(await repo.listTasks(req.dbUserId!));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to load tasks.');
  }
});

router.post('/tasks', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = taskSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid task.');
    res.status(201).json(await repo.createTask(req.dbUserId!, { ...parsed.data, userId: req.dbUserId! }));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to create task.');
  }
});

router.patch('/tasks/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid task ID.');
    const parsed = taskSchema.partial().safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid task.');
    const updated = await repo.updateTask(req.dbUserId!, id, parsed.data);
    if (!updated) return sendError(res, 404, 'Task not found.');
    res.json(updated);
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to update task.');
  }
});

router.delete('/tasks/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid task ID.');
    const deleted = await repo.deleteTask(req.dbUserId!, id);
    if (!deleted) return sendError(res, 404, 'Task not found.');
    res.json({ deleted: true });
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to delete task.');
  }
});

router.post('/tasks/:id/subtasks', requireAuth, async (req: AuthRequest, res) => {
  try {
    const taskId = parseId(req.params.id);
    const title = String(req.body?.title || '').trim();
    if (!taskId || !title) return sendError(res, 400, 'Task ID and title are required.');
    const created = await repo.createSubtask(req.dbUserId!, taskId, title);
    if (!created) return sendError(res, 404, 'Task not found.');
    res.status(201).json(created);
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to create subtask.');
  }
});

router.post('/subtasks/:id/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid subtask ID.');
    const updated = await repo.toggleSubtask(req.dbUserId!, id);
    if (!updated) return sendError(res, 404, 'Subtask not found.');
    res.json(updated);
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to toggle subtask.');
  }
});

// Events
router.get('/events', requireAuth, async (req: AuthRequest, res) => {
  try {
    res.json(await repo.listEvents(req.dbUserId!));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to load events.');
  }
});

router.post('/events', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = eventSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid event.');
    res.status(201).json(await repo.createEvent(req.dbUserId!, { ...parsed.data, userId: req.dbUserId! }));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to create event.');
  }
});

router.patch('/events/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid event ID.');
    const parsed = eventSchema.partial().safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid event.');
    const updated = await repo.updateEvent(req.dbUserId!, id, parsed.data);
    if (!updated) return sendError(res, 404, 'Event not found.');
    res.json(updated);
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to update event.');
  }
});

router.delete('/events/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid event ID.');
    const deleted = await repo.deleteEvent(req.dbUserId!, id);
    if (!deleted) return sendError(res, 404, 'Event not found.');
    res.json({ deleted: true });
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to delete event.');
  }
});

// Habits
router.get('/habits', requireAuth, async (req: AuthRequest, res) => {
  try {
    res.json(await repo.listHabits(req.dbUserId!));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to load habits.');
  }
});

router.post('/habits', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = habitSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid habit.');
    res.status(201).json(await repo.createHabit(req.dbUserId!, { ...parsed.data, userId: req.dbUserId! }));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to create habit.');
  }
});

router.delete('/habits/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid habit ID.');
    const deleted = await repo.deleteHabit(req.dbUserId!, id);
    if (!deleted) return sendError(res, 404, 'Habit not found.');
    res.json({ deleted: true });
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to delete habit.');
  }
});

router.post('/habits/:id/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    const date = String(req.body?.date || new Date().toISOString().slice(0, 10));
    if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return sendError(res, 400, 'Invalid habit ID or date.');
    }
    const result = await repo.toggleHabitRecord(req.dbUserId!, id, date);
    if (!result) return sendError(res, 404, 'Habit not found.');
    res.json(result);
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to toggle habit.');
  }
});

// Skills & Learning
router.get('/skills', requireAuth, async (req: AuthRequest, res) => {
  try {
    res.json(await repo.listSkills(req.dbUserId!));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to load skills.');
  }
});

router.post('/skills', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = skillSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid skill.');
    res.status(201).json(await repo.createSkill(req.dbUserId!, { ...parsed.data, userId: req.dbUserId! }));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to create skill.');
  }
});

router.patch('/skills/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid skill ID.');
    const parsed = skillSchema.partial().safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid skill.');
    const updated = await repo.updateSkill(req.dbUserId!, id, parsed.data);
    if (!updated) return sendError(res, 404, 'Skill not found.');
    res.json(updated);
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to update skill.');
  }
});

router.delete('/skills/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid skill ID.');
    const deleted = await repo.deleteSkill(req.dbUserId!, id);
    if (!deleted) return sendError(res, 404, 'Skill not found.');
    res.json({ deleted: true });
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to delete skill.');
  }
});

router.get('/learning', requireAuth, async (req: AuthRequest, res) => {
  try {
    res.json(await repo.listLearningActivities(req.dbUserId!));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to load learning activities.');
  }
});

router.post('/learning', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = learningSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid learning entry.');
    res.status(201).json(await repo.createLearningActivity(req.dbUserId!, { ...parsed.data, userId: req.dbUserId! }));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to create learning entry.');
  }
});

router.patch('/learning/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid learning ID.');
    const parsed = learningSchema.partial().safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid learning entry.');
    const updated = await repo.updateLearningActivity(req.dbUserId!, id, parsed.data);
    if (!updated) return sendError(res, 404, 'Learning activity not found.');
    res.json(updated);
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to update learning entry.');
  }
});

router.delete('/learning/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid learning ID.');
    const deleted = await repo.deleteLearningActivity(req.dbUserId!, id);
    if (!deleted) return sendError(res, 404, 'Learning activity not found.');
    res.json({ deleted: true });
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to delete learning entry.');
  }
});

// Books, Media, Journal
router.get('/books', requireAuth, async (req: AuthRequest, res) => {
  try {
    res.json(await repo.listBooks(req.dbUserId!));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to load books.');
  }
});

router.post('/books', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = bookSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid book.');
    res.status(201).json(await repo.createBook(req.dbUserId!, { ...parsed.data, userId: req.dbUserId! }));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to create book.');
  }
});

router.patch('/books/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid book ID.');
    const parsed = bookSchema.partial().safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid book.');
    const updated = await repo.updateBook(req.dbUserId!, id, parsed.data);
    if (!updated) return sendError(res, 404, 'Book not found.');
    res.json(updated);
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to update book.');
  }
});

router.delete('/books/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid book ID.');
    const deleted = await repo.deleteBook(req.dbUserId!, id);
    if (!deleted) return sendError(res, 404, 'Book not found.');
    res.json({ deleted: true });
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to delete book.');
  }
});

router.get('/media', requireAuth, async (req: AuthRequest, res) => {
  try {
    res.json(await repo.listMedia(req.dbUserId!));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to load media.');
  }
});

router.post('/media', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = mediaSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid media.');
    res.status(201).json(await repo.createMedia(req.dbUserId!, { ...parsed.data, userId: req.dbUserId! }));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to create media.');
  }
});

router.patch('/media/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid media ID.');
    const parsed = mediaSchema.partial().safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid media.');
    const updated = await repo.updateMedia(req.dbUserId!, id, parsed.data);
    if (!updated) return sendError(res, 404, 'Media item not found.');
    res.json(updated);
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to update media.');
  }
});

router.delete('/media/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid media ID.');
    const deleted = await repo.deleteMedia(req.dbUserId!, id);
    if (!deleted) return sendError(res, 404, 'Media item not found.');
    res.json({ deleted: true });
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to delete media.');
  }
});

router.get('/journal', requireAuth, async (req: AuthRequest, res) => {
  try {
    res.json(await repo.listJournalEntries(req.dbUserId!));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to load journal.');
  }
});

router.post('/journal', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = journalSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid journal entry.');
    res.status(201).json(await repo.createJournalEntry(req.dbUserId!, { ...parsed.data, userId: req.dbUserId! }));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to create journal entry.');
  }
});

router.patch('/journal/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid journal ID.');
    const parsed = journalSchema.partial().safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid journal entry.');
    const updated = await repo.updateJournalEntry(req.dbUserId!, id, parsed.data);
    if (!updated) return sendError(res, 404, 'Journal entry not found.');
    res.json(updated);
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to update journal entry.');
  }
});

router.delete('/journal/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid journal ID.');
    const deleted = await repo.deleteJournalEntry(req.dbUserId!, id);
    if (!deleted) return sendError(res, 404, 'Journal entry not found.');
    res.json({ deleted: true });
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to delete journal entry.');
  }
});

// Credentials & Portfolio Builder
router.get('/credentials', requireAuth, async (req: AuthRequest, res) => {
  try {
    res.json(await repo.listCredentials(req.dbUserId!));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to load credentials.');
  }
});

router.post('/educations', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = educationSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid education entry.');
    res.status(201).json(await repo.createEducation(req.dbUserId!, { ...parsed.data, userId: req.dbUserId! }));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to add education.');
  }
});

router.delete('/educations/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) return sendError(res, 400, 'Invalid ID.');
  const deleted = await repo.deleteEducation(req.dbUserId!, id);
  if (!deleted) return sendError(res, 404, 'Not found.');
  res.json({ deleted: true });
});

router.post('/experiences', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = workExperienceSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid experience.');
    res.status(201).json(await repo.createWorkExperience(req.dbUserId!, { ...parsed.data, userId: req.dbUserId! }));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to add experience.');
  }
});

router.delete('/experiences/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) return sendError(res, 400, 'Invalid ID.');
  const deleted = await repo.deleteWorkExperience(req.dbUserId!, id);
  if (!deleted) return sendError(res, 404, 'Not found.');
  res.json({ deleted: true });
});

router.post('/certificates', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = certificateSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid certificate.');
    res.status(201).json(await repo.createCertificate(req.dbUserId!, { ...parsed.data, userId: req.dbUserId! }));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to add certificate.');
  }
});

router.delete('/certificates/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) return sendError(res, 400, 'Invalid ID.');
  const deleted = await repo.deleteCertificate(req.dbUserId!, id);
  if (!deleted) return sendError(res, 404, 'Not found.');
  res.json({ deleted: true });
});

router.post('/achievements', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = achievementSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid achievement.');
    res.status(201).json(await repo.createAchievement(req.dbUserId!, { ...parsed.data, userId: req.dbUserId! }));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to add achievement.');
  }
});

router.delete('/achievements/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) return sendError(res, 400, 'Invalid ID.');
  const deleted = await repo.deleteAchievement(req.dbUserId!, id);
  if (!deleted) return sendError(res, 404, 'Not found.');
  res.json({ deleted: true });
});

router.post('/portfolio-items', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = portfolioItemSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, parsed.error.issues[0]?.message || 'Invalid portfolio item.');
    res.status(201).json(await repo.createPortfolioItem(req.dbUserId!, { ...parsed.data, userId: req.dbUserId! }));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to add portfolio item.');
  }
});

router.delete('/portfolio-items/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = parseId(req.params.id);
  if (!id) return sendError(res, 400, 'Invalid ID.');
  const deleted = await repo.deletePortfolioItem(req.dbUserId!, id);
  if (!deleted) return sendError(res, 404, 'Not found.');
  res.json({ deleted: true });
});

// Secure file uploads & authenticated downloads
router.post('/uploads', requireAuth, uploadLimiter, upload.single('file'), async (req: AuthRequest, res) => {
  try {
    if (!req.file) return sendError(res, 400, 'No file uploaded.');
    const entityType = String(req.body?.entityType || 'general').slice(0, 40);
    const entityId = req.body?.entityId ? parseId(String(req.body.entityId)) : null;
    const isPublic = req.body?.isPublic === 'true';

    const record = await repo.createAttachment(req.dbUserId!, {
      userId: req.dbUserId!,
      originalName: req.file.originalname.slice(0, 200),
      storedName: req.file.filename,
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
      entityType,
      entityId,
      isPublic,
    });

    const url = isPublic ? `/api/public/attachment/${record.id}` : `/api/attachments/${record.id}`;
    res.status(201).json({ ...record, url });
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'File upload failed.');
  }
});

router.get('/attachments', requireAuth, async (req: AuthRequest, res) => {
  try {
    res.json(await repo.listAttachments(req.dbUserId!));
  } catch (e: unknown) {
    sendError(res, 500, e instanceof Error ? e.message : 'Failed to list attachments.');
  }
});

router.get('/attachments/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'Invalid attachment ID.');
    const record = await repo.getAttachmentById(id);
    if (!record || record.userId !== req.dbUserId) {
      return sendError(res, 404, 'Attachment not found.');
    }
    const resolved = path.resolve(uploadsDir, record.storedName);
    if (!resolved.startsWith(uploadsDir + path.sep) || !fs.existsSync(resolved)) {
      return sendError(res, 404, 'Attachment file missing.');
    }
    res.setHeader('Content-Type', record.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(resolved);
  } catch {
    sendError(res, 500, 'Failed to download attachment.');
  }
});

export default router;
