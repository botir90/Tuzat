import { z } from 'zod';

/** Public info about a master shown on offers, jobs and the master's page. */
/** Badges on master cards (design: Badge). Earned, never bought. */
export const MASTER_BADGES = ['TOP', 'VERIFIED', 'ON_TIME'] as const;
export type MasterBadge = (typeof MASTER_BADGES)[number];

export const masterCardSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  photoUrl: z.string().nullable(),
  ratingAvg: z.number(),
  ratingCount: z.number().int(),
  completedJobsCount: z.number().int(),
  verified: z.boolean(),
  badges: z.array(z.enum(MASTER_BADGES)),
});
export type MasterCard = z.infer<typeof masterCardSchema>;

/** A master in the "Top masters" carousel on the customer home screen. */
export const topMasterSchema = masterCardSchema.extend({
  /** Main category (the first one the master chose). */
  categoryName: z.object({ 'uz-Latn': z.string(), 'uz-Cyrl': z.string(), ru: z.string() }),
});
export type TopMaster = z.infer<typeof topMasterSchema>;

/** Master's printable QR card: the public profile link and what the card shows. */
export const masterQrCardSchema = z.object({
  /** Public profile link (opens the app if installed, otherwise a web page). */
  url: z.string(),
  master: masterCardSchema,
  /** Main trade (the first one the master chose). */
  categoryName: z
    .object({ 'uz-Latn': z.string(), 'uz-Cyrl': z.string(), ru: z.string() })
    .nullable(),
});
export type MasterQrCard = z.infer<typeof masterQrCardSchema>;
