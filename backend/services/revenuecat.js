import { timingSafeEqual } from "crypto";
import prisma from "./db.js";

// RevenueCat product id → our billing period. "monthly"/"yearly" are the
// Test Store products; the premium_* ids are the App Store Connect ones.
const PRODUCT_PERIODS = {
  monthly: "MONTHLY",
  yearly: "YEARLY",
  premium_monthly: "MONTHLY",
  premium_yearly: "YEARLY",
};

const SUPPORTED_STORES = ["APP_STORE", "PLAY_STORE", "STRIPE", "PROMOTIONAL", "TEST_STORE"];

// Events that mean "the user has (or still has) paid access".
const ACTIVE_EVENTS = [
  "INITIAL_PURCHASE",
  "RENEWAL",
  "UNCANCELLATION",
  "SUBSCRIPTION_EXTENDED",
  "TEMPORARY_ENTITLEMENT_GRANT",
  "REFUND_REVERSED",
];

export function isAuthorizedWebhook(req) {
  const expected = process.env.REVENUECAT_WEBHOOK_AUTH;
  const received = req.headers.authorization ?? "";
  if (!expected) return false;

  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Purchases made before login get an anonymous id; the real Firebase uid
// then shows up in the aliases.
function findFirebaseUid(event) {
  const ids = [event.app_user_id, event.original_app_user_id, ...(event.aliases ?? [])];
  return ids.find((id) => id && !id.startsWith("$RCAnonymousID:")) ?? null;
}

/** Works out the new status/period for a subscription event, or null to ignore it. */
function deriveState(event) {
  const now = Date.now();
  const expiresAt = event.expiration_at_ms;

  if (ACTIVE_EVENTS.includes(event.type)) {
    return { status: "ACTIVE", willRenew: true, currentPeriodEnd: expiresAt };
  }

  switch (event.type) {
    case "CANCELLATION":
      // CUSTOMER_SUPPORT = Apple/Google refunded the purchase → access ends now.
      if (event.cancel_reason === "CUSTOMER_SUPPORT") {
        return { status: "EXPIRED", willRenew: false, currentPeriodEnd: Math.min(expiresAt ?? now, now), force: true };
      }
      return { status: "CANCELLED", willRenew: false, currentPeriodEnd: expiresAt };

    case "EXPIRATION":
      return { status: "EXPIRED", willRenew: false, currentPeriodEnd: expiresAt };

    case "BILLING_ISSUE": {
      const graceEnd = event.grace_period_expiration_at_ms;
      if (graceEnd && graceEnd > now) {
        return { status: "IN_GRACE_PERIOD", willRenew: true, currentPeriodEnd: graceEnd };
      }
      return { status: "BILLING_ISSUE", willRenew: true, currentPeriodEnd: expiresAt };
    }

    default:
      // TEST, PRODUCT_CHANGE (a RENEWAL follows when it takes effect),
      // SUBSCRIPTION_PAUSED, NON_RENEWING_PURCHASE, etc.
      return null;
  }
}

/**
 * Applies one RevenueCat webhook event to the Subscription table.
 * Returns a short string describing what happened (for logs/response).
 */
export async function handleRevenueCatEvent(event) {
  if (!event?.type) return "ignored: no event";

  if (event.type === "TRANSFER") return handleTransfer(event);

  const state = deriveState(event);
  if (!state) return `ignored: ${event.type}`;

  const billingPeriod = PRODUCT_PERIODS[event.product_id];
  if (!billingPeriod) return `ignored: unknown product ${event.product_id}`;
  if (!SUPPORTED_STORES.includes(event.store)) return `ignored: store ${event.store}`;
  if (!state.currentPeriodEnd) return `ignored: ${event.type} without expiration`;

  const firebaseUid = findFirebaseUid(event);
  if (!firebaseUid) return "ignored: anonymous user";

  const user = await prisma.user.findUnique({ where: { firebaseUid } });
  if (!user) return `ignored: no user for ${firebaseUid}`;

  const existing = await prisma.subscription.findUnique({ where: { userId: user.id } });

  // Webhooks can arrive out of order. An event about an older period (e.g. a
  // late EXPIRATION after the RENEWAL) must not overwrite newer state.
  const periodEnd = new Date(state.currentPeriodEnd);
  if (existing && !state.force && periodEnd < existing.currentPeriodEnd) {
    return `ignored: stale ${event.type}`;
  }

  const data = {
    status: state.status,
    billingPeriod,
    provider: event.store,
    productId: event.product_id,
    providerRef: event.original_transaction_id ?? event.transaction_id,
    currentPeriodStart: new Date(event.purchased_at_ms ?? Date.now()),
    currentPeriodEnd: periodEnd,
    willRenew: state.willRenew,
  };

  await prisma.subscription.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...data },
    update: data,
  });

  return `applied: ${event.type} → ${state.status}`;
}

// The store account's subscription moved to a different app user
// (e.g. "Restore Purchases" while signed into another account).
async function handleTransfer(event) {
  const fromUids = (event.transferred_from ?? []).filter((id) => !id.startsWith("$RCAnonymousID:"));
  const toUid = (event.transferred_to ?? []).find((id) => !id.startsWith("$RCAnonymousID:"));

  const fromUsers = await prisma.user.findMany({ where: { firebaseUid: { in: fromUids } } });
  const toUser = toUid ? await prisma.user.findUnique({ where: { firebaseUid: toUid } }) : null;

  return prisma.$transaction(async (tx) => {
    const fromSub = await tx.subscription.findFirst({
      where: { userId: { in: fromUsers.map((u) => u.id) } },
    });
    if (!fromSub) return "ignored: TRANSFER with nothing to move";

    await tx.subscription.delete({ where: { id: fromSub.id } });
    if (!toUser) return "applied: TRANSFER (removed from old user)";

    // The new owner's old row (if any) is replaced by the transferred one.
    await tx.subscription.deleteMany({ where: { userId: toUser.id } });
    const { id, createdAt, updatedAt, userId, ...rest } = fromSub;
    await tx.subscription.create({ data: { ...rest, userId: toUser.id } });
    return "applied: TRANSFER";
  });
}
