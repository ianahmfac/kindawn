import { z } from 'zod';

import { isCalendarDateString } from '@/domain/age/calendar';
import { err, ok, type Result } from '@/lib/result';

const calendarDateSchema = z
  .string()
  .refine(isCalendarDateString, { message: 'Expected a YYYY-MM-DD calendar date' });

const httpsUrlSchema = z.string().refine(
  (value) => {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' || url.protocol === 'http:';
    } catch {
      return false;
    }
  },
  { message: 'Expected an http(s) URL' },
);

const sha256Schema = z
  .string()
  .regex(/^[a-f0-9]{64}$/, { message: 'Expected a lowercase 64-character SHA-256 hex digest' });

export const CONTENT_FAMILY_IDS = ['who-growth', 'cdc-milestones', 'cdc-milk-storage'] as const;

export const contentReviewerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  role: z.string().trim().min(1).max(120),
  reviewedAt: calendarDateSchema,
});

export const contentSourceFileSchema = z.object({
  path: z.string().trim().min(1).max(300),
  sha256: sha256Schema,
  bytes: z.number().int().nonnegative(),
});

export const contentManifestSchema = z.object({
  id: z.enum(CONTENT_FAMILY_IDS),
  publisher: z.string().trim().min(1).max(160),
  title: z.string().trim().min(1).max(240),
  versionLabel: z.string().trim().min(1).max(120),
  sourceUrl: httpsUrlSchema,
  retrievedAt: calendarDateSchema,
  sourceFiles: z.array(contentSourceFileSchema).min(1),
  transformation: z.object({
    script: z.string().trim().min(1).max(300),
    version: z.string().trim().min(1).max(60),
  }),
  reviewer: contentReviewerSchema.nullable(),
  licenseNote: z.string().trim().min(1).max(600),
});

export type ContentFamilyId = (typeof CONTENT_FAMILY_IDS)[number];
export type ContentReviewer = z.infer<typeof contentReviewerSchema>;
export type ContentManifest = z.infer<typeof contentManifestSchema>;

/**
 * Validates a bundled content manifest. A null reviewer is valid for storage,
 * but the manifest is then unreviewed and must not back reviewed Indonesian copy.
 */
export function validateContentManifest(input: unknown): Result<ContentManifest, string[]> {
  const parsed = contentManifestSchema.safeParse(input);
  if (parsed.success) return ok(parsed.data);
  return err(
    parsed.error.issues.map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join('.') : 'manifest';
      return `${path}: ${issue.message}`;
    }),
  );
}

export function isHealthContentReviewed(manifest: ContentManifest): boolean {
  return manifest.reviewer !== null;
}
