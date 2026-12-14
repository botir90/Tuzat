import type { AppContext } from '../context';
import { AppError } from '../lib/errors';

/** A job in these states still needs both sides: the account can't be deleted yet. */
const ACTIVE_JOB = ['ACCEPTED', 'ON_THE_WAY', 'IN_PROGRESS'] as const;

/**
 * "Delete my account" (Google Play requires it). Personal data is removed; finished jobs,
 * payments and reviews stay for accounting and fairness to the other side, without the
 * person's name or phone. The phone number can register again as a brand-new account.
 */
export async function deleteAccount(ctx: AppContext, userId: string): Promise<void> {
  const { prisma } = ctx;
  const active = await prisma.job.count({
    where: {
      OR: [{ customerId: userId }, { masterId: userId }],
      status: { in: [...ACTIVE_JOB] },
    },
  });
  // Money still held or frozen for this person's job also has to be settled first.
  const heldMoney = await prisma.payment.count({
    where: {
      status: { in: ['HELD', 'FROZEN', 'PENDING'] },
      job: { OR: [{ customerId: userId }, { masterId: userId }] },
    },
  });
  if (active > 0 || heldMoney > 0) throw new AppError('ACTIVE_JOBS', 409);

  const now = ctx.now();
  await prisma.$transaction(async (tx) => {
    // Open requests disappear from the masters' feed.
    await tx.request.updateMany({
      where: { customerId: userId, status: 'OPEN' },
      data: { status: 'CANCELLED' },
    });
    // A relative's name and phone ("for another person") are not ours to keep.
    await tx.request.updateMany({
      where: { customerId: userId, recipientPhone: { not: null } },
      data: { recipientName: null, recipientPhone: null },
    });
    await tx.offer.updateMany({
      where: { masterId: userId, status: 'SENT' },
      data: { status: 'WITHDRAWN' },
    });
    await tx.refreshToken.deleteMany({ where: { userId } });
    await tx.pushToken.deleteMany({ where: { userId } });
    await tx.telegramLink.deleteMany({ where: { userId } });
    await tx.telegramLinkCode.deleteMany({ where: { userId } });
    await tx.savedAddress.deleteMany({ where: { userId } });
    await tx.appliance.deleteMany({ where: { userId } });
    await tx.favoriteMaster.deleteMany({ where: { OR: [{ userId }, { masterId: userId }] } });
    await tx.masterProfile.updateMany({
      where: { userId },
      data: {
        isAvailable: false,
        verificationStatus: 'REJECTED',
        rejectionReason: 'Account deleted',
        bio: null,
        photoKey: null,
        workPhotoKeys: [],
      },
    });
    await tx.user.update({
      where: { id: userId },
      data: {
        name: null,
        // Frees the number for a new account; keeps the row for past jobs and payments.
        phone: `deleted:${userId}`,
        referralCode: null,
        isBlocked: true,
        deletedAt: now,
      },
    });
  });
}
