import prisma from "./db.js";

export const FREE_SCAN_LIMIT = 1; // lifetime
export const PREMIUM_MONTHLY_SCAN_LIMIT = 150; // per calendar month (UTC)

// Statuses that still grant access until currentPeriodEnd.
// CANCELLED = auto-renew turned off, but the period is already paid for.
const ENTITLED_STATUSES = ["ACTIVE", "IN_GRACE_PERIOD", "CANCELLED"];

export function isPremium(subscription, now = new Date()) {
  return (
    !!subscription &&
    ENTITLED_STATUSES.includes(subscription.status) &&
    subscription.currentPeriodEnd > now
  );
}

function startOfUtcMonth(d) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}

function startOfNextUtcMonth(d) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
}

async function computeQuota(db, userId, now = new Date()) {
  const subscription = await db.subscription.findUnique({ where: { userId } });

  if (isPremium(subscription, now)) {
    const used = await db.aiScan.count({
      where: {
        userId,
        tier: "PREMIUM",
        createdAt: { gte: startOfUtcMonth(now) },
      },
    });
    return {
      tier: "PREMIUM",
      used,
      limit: PREMIUM_MONTHLY_SCAN_LIMIT,
      remaining: Math.max(0, PREMIUM_MONTHLY_SCAN_LIMIT - used),
      resetsAt: startOfNextUtcMonth(now),
      subscription: {
        status: subscription.status,
        billingPeriod: subscription.billingPeriod,
        currentPeriodEnd: subscription.currentPeriodEnd,
        willRenew: subscription.willRenew,
      },
    };
  }

  const used = await db.aiScan.count({ where: { userId, tier: "FREE" } });
  return {
    tier: "FREE",
    used,
    limit: FREE_SCAN_LIMIT,
    remaining: Math.max(0, FREE_SCAN_LIMIT - used),
    resetsAt: null,
    subscription: null,
  };
}

export function getScanQuota(userId) {
  return computeQuota(prisma, userId);
}

/**
 * Atomically checks quota and records a scan. The user row is locked so two
 * simultaneous scans can't both slip under the limit.
 * Returns { allowed, scanId, quota }; quota reflects the state after this scan.
 */
export async function consumeScan(userId) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;

    const quota = await computeQuota(tx, userId);
    if (quota.remaining <= 0) return { allowed: false, scanId: null, quota };

    const scan = await tx.aiScan.create({
      data: { userId, tier: quota.tier },
    });
    return {
      allowed: true,
      scanId: scan.id,
      quota: { ...quota, used: quota.used + 1, remaining: quota.remaining - 1 },
    };
  });
}

// Give the scan back when the AI call fails, so users aren't charged for errors.
export async function refundScan(scanId) {
  await prisma.aiScan.deleteMany({ where: { id: scanId } });
}
