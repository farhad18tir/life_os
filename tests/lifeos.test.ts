import { describe, expect, it } from 'vitest';
import { getTranslations } from '../src/i18n/translations.ts';
import { formatDateLocalized, formatDigits, formatNumber } from '../src/lib/formatters.ts';
import {
  bookSchema,
  goalSchema,
  journalSchema,
  profileUpdateSchema,
  taskSchema,
} from '../src/validation/schemas.ts';

describe('LIFE OS Multilingual & RTL System', () => {
  it('provides complete EN, DE, and FA translation dictionaries', () => {
    const en = getTranslations('en');
    const de = getTranslations('de');
    const fa = getTranslations('fa');

    expect(en.brand).toBe('LIFE OS');
    expect(de.nav.dashboard).toBe('Übersicht');
    expect(fa.nav.dashboard).toBe('داشبورد');

    // Verify all navigation keys exist across all 3 languages
    const navKeys = Object.keys(en.nav) as (keyof typeof en.nav)[];
    for (const key of navKeys) {
      expect(de.nav[key]).toBeTruthy();
      expect(fa.nav[key]).toBeTruthy();
    }
  });

  it('formats Persian digits and Jalali dates accurately', () => {
    expect(formatDigits('2026-11-29', 'persian')).toBe('۲۰۲۶-۱۱-۲۹');
    expect(formatDigits('42', 'western')).toBe('42');
    expect(formatNumber(1250, 'fa', 'persian')).toContain('۱');

    const jalali = formatDateLocalized('2026-03-21', 'fa', 'jalali', 'persian');
    expect(jalali).toBeTruthy();
    expect(jalali).not.toBe('—');
  });
});

describe('LIFE OS Input Validation Schemas', () => {
  it('validates goal creation and rejects invalid payloads', () => {
    const valid = goalSchema.safeParse({
      title: 'Master PostgreSQL',
      category: 'professional',
      horizon: 'medium_term',
      targetMetric: 100,
      currentMetric: 25,
    });
    expect(valid.success).toBe(true);

    const invalid = goalSchema.safeParse({
      title: '',
      category: 'unknown_category',
    });
    expect(invalid.success).toBe(false);
  });

  it('validates task, book, and private-by-default journal schemas', () => {
    expect(taskSchema.safeParse({ title: 'Write tests', priority: 'high' }).success).toBe(true);
    expect(bookSchema.safeParse({ title: 'DDIA', author: 'Martin Kleppmann' }).success).toBe(true);

    const journal = journalSchema.parse({
      title: 'Daily reflection',
      entryDate: '2026-11-29',
    });
    expect(journal.isPrivate).toBe(true);
  });

  it('enforces safe portfolio slug format', () => {
    expect(profileUpdateSchema.safeParse({ portfolioSlug: 'darius-rahimi' }).success).toBe(true);
    expect(profileUpdateSchema.safeParse({ portfolioSlug: '../admin!' }).success).toBe(false);
  });
});

describe('LIFE OS Auth Middleware & Route Guards', () => {
  it('rejects unauthenticated requests with 401 when bearer token is missing', async () => {
    const { requireAuth } = await import('../src/middleware/auth.ts');
    let statusCode = 0;
    let body: unknown = null;
    const mockReq = { headers: {} } as never;
    const mockRes = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(payload: unknown) {
        body = payload;
        return this;
      },
    } as never;
    let nextCalled = false;

    await requireAuth(mockReq, mockRes, () => {
      nextCalled = true;
    });

    expect(nextCalled).toBe(false);
    expect(statusCode).toBe(401);
    expect((body as { error: string }).error).toContain('Unauthorized');
  });
});
