import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  MAX_OPEN_REQUESTS_PER_CUSTOMER,
  MAX_SCHEDULE_DAYS,
  REQUEST_TTL_HOURS,
  createRequestSchema,
  presignUploadSchema,
  type PresignUploadResponse,
  type RequestDto,
  type UploadKind,
} from '@usta/shared';
import { requireUser } from '../auth/authenticate';
import type { AppContext } from '../context';
import { AppError, conflict, notFound } from '../lib/errors';
import { publicStorageEndpoint } from '../storage/public-endpoint';
import { assertUpload, uploadPrefix } from '../storage/uploads';
import { notifyMastersAboutRequest } from '../master/routes';
import { notifyInBackground } from '../push/notify';
import { requestInclude, toRequestDto } from './dto';
import { expireOldRequests } from './expire';

const idParams = z.object({ id: z.string().min(1) });

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'audio/mp4': 'm4a',
  'audio/m4a': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/mpeg': 'mp3',
};

export function registerRequestRoutes(app: FastifyInstance, ctx: AppContext): void {
  const { prisma, storage } = ctx;

  /** Step 1 of a file upload: get a URL to PUT the file to. */
  app.post('/uploads/presign', async (request): Promise<PresignUploadResponse> => {
    const user = await requireUser(ctx, request);
    const { kind, contentType } = presignUploadSchema.parse(request.body);
    const key = `${uploadPrefix(user.id, kind)}${randomUUID()}.${EXTENSIONS[contentType] ?? 'bin'}`;
    const uploadUrl = await storage.presignUpload(
      key,
      contentType,
      publicStorageEndpoint(ctx.env, request),
    );
    return { key, uploadUrl, headers: { 'Content-Type': contentType } };
  });

  const checkUpload = (userId: string, kind: UploadKind, key: string) =>
    assertUpload(storage, userId, kind, key);

  app.post('/requests', async (request, reply) => {
    const user = await requireUser(ctx, request);
    const body = createRequestSchema.parse(request.body);
    const now = ctx.now();

    const [category, district] = await Promise.all([
      prisma.category.findUnique({ where: { id: body.categoryId } }),
      prisma.district.findUnique({ where: { id: body.districtId }, include: { region: true } }),
    ]);
    if (!category || !category.isActive || !district) throw notFound();
    if (!district.region.isActive) throw new AppError('REGION_NOT_ACTIVE', 400);
    // "Call this master again": the master must still be working with us.
    if (body.masterId) {
      const master = await prisma.masterProfile.findUnique({
        where: { userId: body.masterId },
        include: { user: true },
      });
      const working =
        master &&
        master.verificationStatus === 'VERIFIED' &&
        !master.user.isBlocked &&
        master.userId !== user.id;
      if (!working) throw new AppError('MASTER_NOT_AVAILABLE', 409);
    }

    let scheduledAt: Date | null = null;
    if (body.scheduledAt) {
      scheduledAt = new Date(body.scheduledAt);
      const latest = now.getTime() + MAX_SCHEDULE_DAYS * 86_400_000;
      if (scheduledAt.getTime() <= now.getTime() || scheduledAt.getTime() > latest) {
        throw new AppError('VALIDATION_ERROR', 400);
      }
    }

    // Business rule: at most 3 open requests per customer (stops spam and fake orders).
    await expireOldRequests(prisma, now);
    const openCount = await prisma.request.count({
      where: { customerId: user.id, status: 'OPEN' },
    });
    if (openCount >= MAX_OPEN_REQUESTS_PER_CUSTOMER) {
      throw new AppError('TOO_MANY_OPEN_REQUESTS', 400);
    }

    await Promise.all([
      ...body.photoKeys.map((key) => checkUpload(user.id, 'request-photo', key)),
      body.voiceKey ? checkUpload(user.id, 'request-voice', body.voiceKey) : undefined,
    ]);

    const created = await prisma.request.create({
      data: {
        customerId: user.id,
        categoryId: category.id,
        districtId: district.id,
        description: body.description || null,
        photoKeys: body.photoKeys,
        voiceKey: body.voiceKey ?? null,
        address: body.address,
        landmark: body.landmark || null,
        lat: body.lat ?? null,
        lng: body.lng ?? null,
        desiredTime: body.desiredTime,
        scheduledAt,
        isEmergency: body.isEmergency,
        preferredMasterId: body.masterId ?? null,
        recipientName: body.recipient?.name ?? null,
        recipientPhone: body.recipient?.phone ?? null,
        createdAt: now,
        expiresAt: new Date(now.getTime() + REQUEST_TTL_HOURS * 3_600_000),
      },
      include: requestInclude,
    });

    // Tell matching masters (push), or only the chosen master. Runs in the background.
    notifyInBackground(ctx, notifyMastersAboutRequest(ctx, created.id));

    const dto = await toRequestDto(created, storage, publicStorageEndpoint(ctx.env, request), {
      revealAddress: true,
    });
    return reply.code(201).send(dto);
  });

  /** The chosen master didn't answer: let every matching master see the request. */
  app.post('/requests/:id/open-to-all', async (request): Promise<RequestDto> => {
    const user = await requireUser(ctx, request);
    const { id } = idParams.parse(request.params);
    const { count } = await prisma.request.updateMany({
      where: { id, customerId: user.id, status: 'OPEN', preferredMasterId: { not: null } },
      data: { preferredMasterId: null },
    });
    if (count === 0) {
      const exists = await prisma.request.findFirst({ where: { id, customerId: user.id } });
      if (!exists) throw notFound();
    } else {
      notifyInBackground(ctx, notifyMastersAboutRequest(ctx, id));
    }
    const row = await prisma.request.findUniqueOrThrow({ where: { id }, include: requestInclude });
    return toRequestDto(row, storage, publicStorageEndpoint(ctx.env, request), {
      revealAddress: true,
    });
  });

  /** "My requests", newest first. */
  app.get('/requests/mine', async (request): Promise<RequestDto[]> => {
    const user = await requireUser(ctx, request);
    await expireOldRequests(prisma, ctx.now());
    const rows = await prisma.request.findMany({
      where: { customerId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        ...requestInclude,
        _count: { select: { offers: { where: { status: { in: ['SENT', 'ACCEPTED'] } } } } },
      },
    });
    const endpoint = publicStorageEndpoint(ctx.env, request);
    return Promise.all(
      rows.map((row) => toRequestDto(row, storage, endpoint, { revealAddress: true })),
    );
  });

  app.get('/requests/:id', async (request): Promise<RequestDto> => {
    const user = await requireUser(ctx, request);
    const { id } = idParams.parse(request.params);
    await expireOldRequests(prisma, ctx.now());
    const row = await prisma.request.findUnique({ where: { id }, include: requestInclude });
    // Not your request → "not found" (don't reveal that it exists).
    if (!row || row.customerId !== user.id) throw notFound();
    return toRequestDto(row, storage, publicStorageEndpoint(ctx.env, request), {
      revealAddress: true,
    });
  });

  app.post('/requests/:id/cancel', async (request): Promise<RequestDto> => {
    const user = await requireUser(ctx, request);
    const { id } = idParams.parse(request.params);
    await expireOldRequests(prisma, ctx.now());
    const row = await prisma.request.findUnique({ where: { id } });
    if (!row || row.customerId !== user.id) throw notFound();
    if (row.status !== 'OPEN') throw conflict();

    const updated = await prisma.request.update({
      where: { id },
      data: { status: 'CANCELLED' },
      include: requestInclude,
    });
    return toRequestDto(updated, storage, publicStorageEndpoint(ctx.env, request), {
      revealAddress: true,
    });
  });
}
