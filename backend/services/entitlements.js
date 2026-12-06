import prisma from "./db.js";

export const FREE_SCAN_LIMIT = 5; // lifetime
export const PREMIUM_MONTHLY_SCAN_LIMIT = 150; // per calendar month (UTC)
export const FREE_BARCODE_LIMIT = 10; // lifetime; premium is unlimited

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

// limit/remaining are null when unlimited.
async function computeBarcodeQuota(db, userId, premium) {
  if (premium) {
    return { tier: "PREMIUM", used: 0, limit: null, remaining: null };
  }
  const used = await db.barcodeScan.count({ where: { userId } });
  return {
    tier: "FREE",
    used,
    limit: FREE_BARCODE_LIMIT,
    remaining: Math.max(0, FREE_BARCODE_LIMIT - used),
  };
}

async function computeQuota(db, userId, now = new Date()) {
  const subscription = await db.subscription.findUnique({ where: { userId } });
  const premium = isPremium(subscription, now);
  const barcode = await computeBarcodeQuota(db, userId, premium);

  if (premium) {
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
        pendingBillingPeriod: subscription.pendingBillingPeriod ?? null,
      },
      barcode,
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
    barcode,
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

/**
 * Same as consumeScan, for barcode lookups. Premium users are unlimited and
 * nothing is recorded (scanId is null). Returns { allowed, scanId, quota }.
 */
export async function consumeBarcodeScan(userId) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;

    const quota = await computeQuota(tx, userId);
    const { barcode } = quota;
    if (barcode.tier === "PREMIUM") return { allowed: true, scanId: null, quota };
    if (barcode.remaining <= 0) return { allowed: false, scanId: null, quota };

    const scan = await tx.barcodeScan.create({ data: { userId } });
    return {
      allowed: true,
      scanId: scan.id,
      quota: {
        ...quota,
        barcode: {
          ...barcode,
          used: barcode.used + 1,
          remaining: barcode.remaining - 1,
        },
      },
    };
  });
}

// Not found or lookup failed: don't count it against the free limit.
export async function refundBarcodeScan(scanId) {
  if (!scanId) return;
  await prisma.barcodeScan.deleteMany({ where: { id: scanId } });
}
