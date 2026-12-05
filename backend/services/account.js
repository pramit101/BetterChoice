import { createClient } from "@supabase/supabase-js";
import prisma from "./db.js";

const PHOTO_BUCKET = "meal-images";

/**
 * Permanently deletes everything we store about a user: meals, exercise,
 * profile, plan, scan history, subscription record, their own AI food
 * entries and (if configured) their meal photos.
 * The Firebase login itself is deleted by the app afterwards.
 */
export async function deleteAccountData(firebaseUid) {
  const user = await prisma.user.findUnique({ where: { firebaseUid } });
  if (!user) return { deleted: false, photosDeleted: 0 };

  // AI-logged foods carry a photo in this user's storage folder; those food
  // rows are theirs alone, so they go too (shared foods are kept).
  const photoPrefix = `/${PHOTO_BUCKET}/${firebaseUid}/`;
  const ownFoods = await prisma.foodItem.findMany({
    where: {
      imageUri: { contains: photoPrefix },
      mealItems: { some: { meal: { userId: user.id } } },
    },
    select: { id: true },
  });

  await prisma.$transaction(
    async (tx) => {
      await tx.mealItem.deleteMany({ where: { meal: { userId: user.id } } });
      await tx.meal.deleteMany({ where: { userId: user.id } });
      await tx.exercise.deleteMany({ where: { userId: user.id } });
      await tx.aiScan.deleteMany({ where: { userId: user.id } });
      await tx.barcodeScan.deleteMany({ where: { userId: user.id } });
      await tx.subscription.deleteMany({ where: { userId: user.id } });
      await tx.healthPlan.deleteMany({ where: { userId: user.id } });
      await tx.profile.deleteMany({ where: { userId: user.id } });
      await tx.user.delete({ where: { id: user.id } });
      await tx.foodItem.deleteMany({
        where: { id: { in: ownFoods.map((f) => f.id) }, mealItems: { none: {} } },
      });
    },
    { timeout: 20000, maxWait: 10000 },
  );

  return { deleted: true, photosDeleted: await deletePhotos(firebaseUid) };
}

// Needs the Supabase service role key, since photos are uploaded by the app.
// Returns the number removed, or null when storage cleanup isn't configured.
async function deletePhotos(firebaseUid) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.warn("Account deleted but photos kept: SUPABASE_SERVICE_ROLE_KEY not set");
    return null;
  }

  try {
    const storage = createClient(url, key).storage.from(PHOTO_BUCKET);
    let removed = 0;
    // list() pages at 100; keep going until the folder is empty.
    for (;;) {
      const { data, error } = await storage.list(firebaseUid, { limit: 100 });
      if (error) throw error;
      if (!data?.length) break;
      const paths = data.map((f) => `${firebaseUid}/${f.name}`);
      const { error: removeError } = await storage.remove(paths);
      if (removeError) throw removeError;
      removed += paths.length;
    }
    return removed;
  } catch (error) {
    console.error("Failed to delete meal photos:", error);
    return null;
  }
}
