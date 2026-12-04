import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import {
  nextServiceDate,
  shortName,
  upsertApplianceSchema,
  upsertSavedAddressSchema,
  type ActiveGuaranteeDto,
  type ApplianceDto,
  type BeforeAfterDto,
  type FavoriteMasterDto,
  type MyMasterDto,
  type SavedAddressDto,
} from '@usta/shared';
import { requireUser } from '../auth/authenticate';
import { names, toCategoryDto } from '../catalog/dto';
import type { AppContext } from '../context';
import type { Appliance, Category, SavedAddress } from '../generated/prisma/client';
import { toMasterCard } from '../jobs/dto';
import { AppError, notFound } from '../lib/errors';
import { notifyInBackground, notifyUsers } from '../push/notify';
import { publicStorageEndpoint } from '../storage/public-endpoint';

const idParams = z.object({ id: z.string().min(1) });
const MAX_APPLIANCES = 20;
const MAX_ADDRESSES = 10;
const BEFORE_AFTER_LIMIT = 6;
/** "Your masters" on the home screen. */
const MY_MASTERS_LIMIT = 10;

function toApplianceDto(a: Appliance & { category: Category }, now: Date): ApplianceDto {
  const next = nextServiceDate(a.lastServiceAt, a.serviceEveryMonths);
  const category = toCategoryDto(a.category);
  return {
    id: a.id,
    name: a.name,
    category: { id: category.id, name: category.name, icon: category.icon, color: category.color },
    lastServiceAt: a.lastServiceAt?.toISOString() ?? null,
    serviceEveryMonths: a.serviceEveryMonths,
    nextServiceAt: next?.toISOString() ?? null,
    due: next !== null && next <= now,
  };
}

const toAddressDto = (a: SavedAddress & { district: { regionId: string } }): SavedAddressDto => ({
  id: a.id,
  label: a.label,
  regionId: a.district.regionId,
  districtId: a.districtId,
  address: a.address,
  landmark: a.landmark,
  lat: a.lat,
  lng: a.lng,
});

/**
 * Sends "service time has come" once per due date (runs with the 5-minute sweep).
 * Changing the last service date starts a new cycle.
 */
export async function remindAppliances(ctx: AppContext): Promise<void> {
  const now = ctx.now();
  const candidates = await ctx.prisma.appliance.findMany({
    where: { lastServiceAt: { not: null }, reminderSentAt: null },
    take: 500,
  });
  for (const a of candidates) {
    const next = nextServiceDate(a.lastServiceAt, a.serviceEveryMonths);
    if (!next || next > now) continue;
    const { count } = await ctx.prisma.appliance.updateMany({
      where: { id: a.id, reminderSentAt: null },
      data: { reminderSentAt: now },
    });
    if (count === 0) continue;
    notifyInBackground(
      ctx,
      notifyUsers(ctx, [a.userId], 'applianceService', () => ({ name: a.name }), {
        type: 'myhome',
      }),
    );
  }
}

export function registerMyHomeRoutes(app: FastifyInstance, ctx: AppContext): void {
  const { prisma, storage } = ctx;
  const endpoint = (request: FastifyRequest) => publicStorageEndpoint(ctx.env, request);

  // ---------- Appliances ----------

  app.get('/me/appliances', async (request): Promise<ApplianceDto[]> => {
    const user = await requireUser(ctx, request);
    const rows = await prisma.appliance.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'asc' },
      include: { category: true },
    });
    const now = ctx.now();
    // Due ones first.
    return rows.map((r) => toApplianceDto(r, now)).sort((a, b) => Number(b.due) - Number(a.due));
  });

  app.post('/me/appliances', async (request, reply) => {
    const user = await requireUser(ctx, request);
    const body = upsertApplianceSchema.parse(request.body);
    if (!(await prisma.category.findUnique({ where: { id: body.categoryId } }))) throw notFound();
    if ((await prisma.appliance.count({ where: { userId: user.id } })) >= MAX_APPLIANCES) {
      throw new AppError('CONFLICT', 409);
    }
    const created = await prisma.appliance.create({
      data: {
        userId: user.id,
        categoryId: body.categoryId,
        name: body.name,
        lastServiceAt: body.lastServiceAt ? new Date(body.lastServiceAt) : null,
        serviceEveryMonths: body.serviceEveryMonths,
      },
      include: { category: true },
    });
    return reply.code(201).send(toApplianceDto(created, ctx.now()));
  });

  app.put('/me/appliances/:id', async (request): Promise<ApplianceDto> => {
    const user = await requireUser(ctx, request);
    const { id } = idParams.parse(request.params);
    const body = upsertApplianceSchema.parse(request.body);
    const { count } = await prisma.appliance.updateMany({
      where: { id, userId: user.id },
      data: {
        categoryId: body.categoryId,
        name: body.name,
        lastServiceAt: body.lastServiceAt ? new Date(body.lastServiceAt) : null,
        serviceEveryMonths: body.serviceEveryMonths,
        // A new service date starts a new reminder cycle.
        reminderSentAt: null,
      },
    });
    if (count === 0) throw notFound();
    const row = await prisma.appliance.findUniqueOrThrow({
      where: { id },
      include: { category: true },
    });
    return toApplianceDto(row, ctx.now());
  });

  app.delete('/me/appliances/:id', async (request, reply) => {
    const user = await requireUser(ctx, request);
    const { id } = idParams.parse(request.params);
    const { count } = await prisma.appliance.deleteMany({ where: { id, userId: user.id } });
    if (count === 0) throw notFound();
    return reply.code(204).send();
  });

  // ---------- Saved addresses ----------

  app.get('/me/addresses', async (request): Promise<SavedAddressDto[]> => {
    const user = await requireUser(ctx, request);
    const rows = await prisma.savedAddress.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'asc' },
      include: { district: { select: { regionId: true } } },
    });
    return rows.map(toAddressDto);
  });

  app.post('/me/addresses', async (request, reply) => {
    const user = await requireUser(ctx, request);
    const body = upsertSavedAddressSchema.parse(request.body);
    if (!(await prisma.district.findUnique({ where: { id: body.districtId } }))) throw notFound();
    if ((await prisma.savedAddress.count({ where: { userId: user.id } })) >= MAX_ADDRESSES) {
      throw new AppError('CONFLICT', 409);
    }
    const created = await prisma.savedAddress.create({
      data: {
        userId: user.id,
        label: body.label,
        districtId: body.districtId,
        address: body.address,
        landmark: body.landmark || null,
        lat: body.lat ?? null,
        lng: body.lng ?? null,
      },
      include: { district: { select: { regionId: true } } },
    });
    return reply.code(201).send(toAddressDto(created));
  });

  app.delete('/me/addresses/:id', async (request, reply) => {
    const user = await requireUser(ctx, request);
    const { id } = idParams.parse(request.params);
    const { count } = await prisma.savedAddress.deleteMany({ where: { id, userId: user.id } });
    if (count === 0) throw notFound();
    return reply.code(204).send();
  });

  // ---------- Favorite masters ----------

  app.get('/me/favorites', async (request): Promise<FavoriteMasterDto[]> => {
    const user = await requireUser(ctx, request);
    const rows = await prisma.favoriteMaster.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        master: {
          include: {
            masterProfile: { include: { categories: { orderBy: { sortOrder: 'asc' }, take: 1 } } },
          },
        },
      },
    });
    const ep = endpoint(request);
    return Promise.all(
      rows.map(async (r) => ({
        ...(await toMasterCard(r.master, storage, ep)),
        categoryName: r.master.masterProfile?.categories[0]
          ? names(r.master.masterProfile.categories[0])
          : null,
      })),
    );
  });

  app.put('/me/favorites/:id', async (request) => {
    const user = await requireUser(ctx, request);
    const { id } = idParams.parse(request.params);
    const master = await prisma.masterProfile.findUnique({ where: { userId: id } });
    if (!master || master.verificationStatus !== 'VERIFIED') throw notFound();
    await prisma.favoriteMaster.upsert({
      where: { userId_masterId: { userId: user.id, masterId: id } },
      create: { userId: user.id, masterId: id },
      update: {},
    });
    return { favorite: true };
  });

  app.delete('/me/favorites/:id', async (request) => {
    const user = await requireUser(ctx, request);
    const { id } = idParams.parse(request.params);
    await prisma.favoriteMaster.deleteMany({ where: { userId: user.id, masterId: id } });
    return { favorite: false };
  });

  /** Heart button on a master's page: is this master in my favorites? */
  app.get('/me/favorites/:id', async (request) => {
    const user = await requireUser(ctx, request);
    const { id } = idParams.parse(request.params);
    const row = await prisma.favoriteMaster.findUnique({
      where: { userId_masterId: { userId: user.id, masterId: id } },
    });
    return { favorite: Boolean(row) };
  });

  // ---------- "Your masters" (home screen) ----------

  /** Masters this customer finished jobs with, latest first (one row per master). */
  app.get('/me/my-masters', async (request): Promise<MyMasterDto[]> => {
    const user = await requireUser(ctx, request);
    const jobs = await prisma.job.findMany({
      where: { customerId: user.id, status: 'DONE' },
      orderBy: { doneAt: 'desc' },
      take: 100,
      include: {
        master: { include: { masterProfile: true } },
        request: { include: { category: true } },
      },
    });
    const byMaster = new Map<string, { job: (typeof jobs)[number]; count: number }>();
    for (const job of jobs) {
      const seen = byMaster.get(job.masterId);
      if (seen) seen.count += 1;
      else byMaster.set(job.masterId, { job, count: 1 });
    }
    const ep = endpoint(request);
    return Promise.all(
      [...byMaster.values()].slice(0, MY_MASTERS_LIMIT).map(async ({ job, count }) => {
        const category = toCategoryDto(job.request.category);
        const profile = job.master.masterProfile;
        return {
          ...(await toMasterCard(job.master, storage, ep)),
          lastCategory: {
            id: category.id,
            name: category.name,
            icon: category.icon,
            color: category.color,
          },
          lastJobAt: (job.doneAt ?? job.acceptedAt).toISOString(),
          jobsTogether: count,
          canCall:
            !job.master.isBlocked &&
            !job.master.deletedAt &&
            profile?.verificationStatus === 'VERIFIED',
        };
      }),
    );
  });

  // ---------- Active guarantees ----------

  app.get('/me/guarantees', async (request): Promise<ActiveGuaranteeDto[]> => {
    const user = await requireUser(ctx, request);
    const now = ctx.now();
    const jobs = await prisma.job.findMany({
      where: { customerId: user.id, status: 'DONE', guaranteeUntil: { gt: now } },
      orderBy: { guaranteeUntil: 'asc' },
      include: { request: { include: { category: true } }, guaranteeClaims: true },
    });
    return jobs.map((j) => ({
      jobId: j.id,
      categoryName: names(j.request.category),
      guaranteeUntil: j.guaranteeUntil!.toISOString(),
      canClaim: !j.guaranteeClaims.some((c) => c.status === 'OPEN'),
    }));
  });

  // ---------- Home screen: before and after ----------

  /** Finished jobs with a "before" photo (request) and an "after" photo (review), 4+ stars. */
  app.get('/catalog/before-after', async (request): Promise<BeforeAfterDto[]> => {
    const { regionId } = z.object({ regionId: z.string().min(1).optional() }).parse(request.query);
    const reviews = await prisma.review.findMany({
      where: {
        stars: { gte: 4 },
        photoKeys: { isEmpty: false },
        job: {
          request: {
            photoKeys: { isEmpty: false },
            ...(regionId ? { district: { regionId } } : {}),
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: BEFORE_AFTER_LIMIT,
      include: {
        master: true,
        job: { include: { request: { include: { category: true, district: true } } } },
      },
    });
    const ep = endpoint(request);
    return Promise.all(
      reviews.map(async (r) => ({
        jobId: r.jobId,
        beforeUrl: await storage.presignDownload(r.job.request.photoKeys[0]!, ep),
        afterUrl: await storage.presignDownload(r.photoKeys[0]!, ep),
        categoryName: names(r.job.request.category),
        masterName: shortName(r.master.name),
        masterId: r.masterId,
        districtName: names(r.job.request.district),
      })),
    );
  });
}
