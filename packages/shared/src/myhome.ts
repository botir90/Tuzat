import { z } from 'zod';
import { CATEGORY_COLORS, CATEGORY_ICONS, localizedTextSchema } from './catalog';
import { masterCardSchema } from './cards';

// ---------- "My home" (design/screens/Profile.html) ----------

export const upsertApplianceSchema = z.object({
  categoryId: z.string().min(1),
  name: z.string().trim().min(2).max(60),
  /** Month of the last service, e.g. "2026-03-01T00:00:00.000Z"; null = never/unknown. */
  lastServiceAt: z.iso.datetime().nullable(),
  serviceEveryMonths: z.number().int().min(1).max(60),
});
export type UpsertApplianceBody = z.infer<typeof upsertApplianceSchema>;

export const applianceDtoSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.object({
    id: z.string(),
    name: localizedTextSchema,
    icon: z.enum(CATEGORY_ICONS),
    color: z.enum(CATEGORY_COLORS),
  }),
  lastServiceAt: z.string().nullable(),
  serviceEveryMonths: z.number().int(),
  /** When the next service is due (null when the last service is unknown). */
  nextServiceAt: z.string().nullable(),
  /** The service time has come: show "Call a master". */
  due: z.boolean(),
});
export type ApplianceDto = z.infer<typeof applianceDtoSchema>;

/** Next service date: last service + N months (null when unknown). */
export function nextServiceDate(lastServiceAt: Date | null, everyMonths: number): Date | null {
  if (!lastServiceAt) return null;
  const next = new Date(lastServiceAt);
  next.setUTCMonth(next.getUTCMonth() + everyMonths);
  return next;
}

export const upsertSavedAddressSchema = z.object({
  label: z.string().trim().min(1).max(40),
  districtId: z.string().min(1),
  address: z.string().trim().min(3).max(300),
  landmark: z.string().trim().max(300).optional(),
  lat: z.number().min(37).max(46).optional(),
  lng: z.number().min(55).max(74).optional(),
});
export type UpsertSavedAddressBody = z.infer<typeof upsertSavedAddressSchema>;

export const savedAddressDtoSchema = z.object({
  id: z.string(),
  label: z.string(),
  regionId: z.string(),
  districtId: z.string(),
  address: z.string(),
  landmark: z.string().nullable(),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
});
export type SavedAddressDto = z.infer<typeof savedAddressDtoSchema>;

export const favoriteMasterDtoSchema = masterCardSchema.extend({
  categoryName: localizedTextSchema.nullable(),
});
export type FavoriteMasterDto = z.infer<typeof favoriteMasterDtoSchema>;

/** An active guarantee on the "My home" screen. */
export const activeGuaranteeDtoSchema = z.object({
  jobId: z.string(),
  categoryName: localizedTextSchema,
  guaranteeUntil: z.string(),
  canClaim: z.boolean(),
});
export type ActiveGuaranteeDto = z.infer<typeof activeGuaranteeDtoSchema>;

// ---------- Home screen: "before and after" ----------

export const beforeAfterDtoSchema = z.object({
  jobId: z.string(),
  beforeUrl: z.string(),
  afterUrl: z.string(),
  categoryName: localizedTextSchema,
  /** Short form, e.g. "Sardor A.". */
  masterName: z.string().nullable(),
  masterId: z.string(),
  districtName: localizedTextSchema,
});
export type BeforeAfterDto = z.infer<typeof beforeAfterDtoSchema>;

// ---------- "Your masters" (home screen) ----------

/** A master the customer already used, with what they did last time. */
export const myMasterDtoSchema = masterCardSchema.extend({
  lastCategory: z.object({
    id: z.string(),
    name: localizedTextSchema,
    icon: z.enum(CATEGORY_ICONS),
    color: z.enum(CATEGORY_COLORS),
  }),
  lastJobAt: z.string(),
  jobsTogether: z.number().int(),
  /** false when the master stopped working (blocked, not verified, deleted). */
  canCall: z.boolean(),
});
export type MyMasterDto = z.infer<typeof myMasterDtoSchema>;
