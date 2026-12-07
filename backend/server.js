import { GoogleGenerativeAI } from "@google/generative-ai";
import cors from "cors";
import * as dotenv from "dotenv";
import express from "express";
import { generateMealPlanPrompt, imagePrompt } from "./ai.ts";
import customFoods from "./customFoods.js";
import { deleteAccountData } from "./services/account.js";
import { authGate, ownUidParam } from "./services/auth.js";
import {
  handleRevenueCatEvent,
  isAuthorizedWebhook,
} from "./services/revenuecat.js";
import prisma from "./services/db.js"; // Your Prisma client file
import {
  consumeBarcodeScan,
  consumeScan,
  getScanQuota,
  refundBarcodeScan,
  refundScan,
} from "./services/entitlements.js";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ limit: "10mb", extended: true }));
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Used by the host to check the server is up (no database call, so it stays cheap).
app.get("/health", (req, res) => res.json({ ok: true }));

// Everything below needs a signed-in user, and can only touch that user's data.
app.use(authGate);
app.param("firebaseUid", ownUidParam);
app.param("uid", ownUidParam);
const USDA_KEY = process.env.USDA_KEY;

/** Start of calendar day in the server’s local timezone (must match exercise `date` storage). */
function startOfLocalDay(d = new Date()) {
  const t = new Date(d);
  t.setHours(0, 0, 0, 0);
  return t;
}

function endOfLocalDay(dayStart) {
  const t = new Date(dayStart);
  t.setDate(t.getDate() + 1);
  return t;
}

app.post("/api/onboarding", async (req, res) => {
  const {
    firebaseUid,
    email,
    name,
    age,
    weight,
    goal,
    activityLevel,
    gender,
    height,
    targetDate,
    Gain,
    Loss,
  } = req.body;
  const gainValue = Gain ? parseFloat(Gain) : null;
  const lossValue = Loss ? parseFloat(Loss) : null;

  try {
    const user = await prisma.$transaction(async (tx) => {
      const user = await tx.user.upsert({
        where: { firebaseUid },
        update: {
          onboarded: false,
          name,
        },
        create: {
          firebaseUid,
          email,
          name,
          onboarded: false,
        },
      });

      await tx.profile.upsert({
        where: {
          userId: user.id,
        },
        update: {
          age,
          weight,
          goal,
          activityLevel,
          gender,
          height,
          targetData: new Date(targetDate),
          Gain: gainValue,
          Lose: lossValue,
        },
        create: {
          userId: user.id,
          age,
          weight,
          goal,
          activityLevel,
          gender,
          height,
          targetData: new Date(targetDate),
          Gain: gainValue,
          Lose: lossValue,
        },
      });

      return user;
    }, { timeout: 10000, maxWait: 10000 });

    // Fetch fresh profile after transaction
    const fullUser = await prisma.user.findUnique({
      where: { firebaseUid },
      include: {
        profile: true,
        healthPlan: true,
      },
    });

    // Prevent regenerating if plan already exists
    if (!fullUser.healthPlan) {
      console.log("Generating initial AI plan...");

      const model = genAI.getGenerativeModel({
        model: "models/gemini-2.5-flash",
      });

      const prompt = generateMealPlanPrompt(fullUser.profile);

      const result = await model.generateContent(prompt);
      const text = result.response.text();

      const cleanJson = text.replace(/```json|```/g, "").trim();

      const plan = JSON.parse(cleanJson);

      await prisma.healthPlan.create({
        data: {
          userId: user.id,
          targetCalories: Number(plan.targetCalories),
          targetProtein: Number(plan.targetProtein),
          targetCarb: Number(plan.targetCarb),
          targetFat: Number(plan.targetFat),
          aiPlanDetails: plan,
        },
      });
    }

    res.status(200).json({
      message: "Onboarding completed successfully",
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      error: "Failed onboarding process",
    });
  }
});

app.get("/api/health-plan/:firebaseUid", async (req, res) => {
  const { firebaseUid } = req.params;

  try {
    const user = await prisma.user.findUnique({
      where: { firebaseUid },
      include: {
        healthPlan: true,
      },
    });

    if (!user || !user.healthPlan) {
      return res.status(404).json({
        error: "Health plan not found",
      });
    }

    res.json({
      targetCalories: user.healthPlan.targetCalories,
      targetProtein: user.healthPlan.targetProtein,
      targetCarb: user.healthPlan.targetCarb,
      targetFat: user.healthPlan.targetFat,
      ...user.healthPlan.aiPlanDetails,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      error: "Failed to fetch health plan",
    });
  }
});

app.post("/api/complete-onboarding/:firebaseUid", async (req, res) => {
  await prisma.user.update({
    where: { firebaseUid: req.params.firebaseUid },
    data: { onboarded: true },
  });
  res.json({ success: true });
});

app.get("/api/user/:firebaseUid", async (req, res) => {
  const { firebaseUid } = req.params;

  try {
    // We use findUnique and include the profile relation
    // so the frontend gets age, weight, and isOnboarded status in one go.
    const user = await prisma.user.findUnique({
      where: { firebaseUid: firebaseUid },
      include: {
        profile: true, // This joins the UserProfile table
      },
    });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Return the user and profile merged or nested
    res.status(200).json({
      isOnboarded: user.onboarded,
      ...user.profile, // Spreads age, weight, goal, activityLevel
      email: user.email,
      name: user.name,
    });
  } catch (error) {
    console.error("Error fetching user from Prisma:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── Profile update (recalculates health plan) ─────────────────────────────────
app.put("/api/profile/:firebaseUid", async (req, res) => {
  const { firebaseUid } = req.params;
  const { age, weight, goal, activityLevel, gender, height } = req.body;

  try {
    const user = await prisma.user.findUnique({ where: { firebaseUid } });
    if (!user) return res.status(404).json({ error: "User not found" });

    await prisma.profile.update({
      where: { userId: user.id },
      data: {
        age: age !== undefined ? Number(age) : undefined,
        weight: weight !== undefined ? Number(weight) : undefined,
        goal: goal ?? undefined,
        activityLevel: activityLevel ?? undefined,
        gender: gender ?? undefined,
        height: height !== undefined ? Number(height) : undefined,
      },
    });

    // Regenerate health plan with updated profile
    const updatedProfile = await prisma.profile.findUnique({
      where: { userId: user.id },
    });

    const model = genAI.getGenerativeModel({ model: "models/gemini-2.5-flash" });
    const prompt = generateMealPlanPrompt(updatedProfile);
    const result = await model.generateContent(prompt);
    const cleanJson = result.response.text().replace(/```json|```/g, "").trim();
    const plan = JSON.parse(cleanJson);

    await prisma.healthPlan.upsert({
      where: { userId: user.id },
      update: {
        targetCalories: Number(plan.targetCalories),
        targetProtein: Number(plan.targetProtein),
        targetCarb: Number(plan.targetCarb),
        targetFat: Number(plan.targetFat),
        aiPlanDetails: plan,
        generatedAt: new Date(),
      },
      create: {
        userId: user.id,
        targetCalories: Number(plan.targetCalories),
        targetProtein: Number(plan.targetProtein),
        targetCarb: Number(plan.targetCarb),
        targetFat: Number(plan.targetFat),
        aiPlanDetails: plan,
      },
    });

    res.json({ ok: true, targetCalories: plan.targetCalories });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to update profile" });
  }
});

// Food based search and homescreen server-side starts here

app.get("/api/food/search", async (req, res) => {
  const { q } = req.query;

  // Hit both APIs in parallel
  const [usdaRes, offRes] = await Promise.allSettled([
    fetch(
      `https://api.nal.usda.gov/fdc/v1/foods/search?query=${q}&api_key=${USDA_KEY}&pageSize=10`,
    ),
    fetch(
      `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${q}&json=1&page_size=10`,
    ),
  ]);

  let usdaFoods = [];
  let offProducts = [];

  if (usdaRes.status === "fulfilled" && usdaRes.value.ok) {
    const contentType = usdaRes.value.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const data = await usdaRes.value.json();
      usdaFoods = data.foods ?? [];
    }
  }
  if (offRes.status === "fulfilled" && offRes.value.ok) {
    const contentType = offRes.value.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const data = await offRes.value.json();
      offProducts = data.products ?? [];
    }
  }

  // Normalise both into same format
  const results = [
    ...usdaFoods.map((f) => ({
      id: f.fdcId,
      name: f.description,
      calories:
        f.foodNutrients.find((n) => n.nutrientName === "Energy")?.value ?? 0,
      protein:
        f.foodNutrients.find((n) => n.nutrientName === "Protein")?.value ?? 0,
      carbs:
        f.foodNutrients.find(
          (n) => n.nutrientName === "Carbohydrate, by difference",
        )?.value ?? 0,
      fat:
        f.foodNutrients.find((n) => n.nutrientName === "Total lipid (fat)")
          ?.value ?? 0,
      source: "usda",
      per: "100g",
    })),
    ...offProducts
      .map((p) => ({
        id: p._id,
        name: p.product_name,
        calories: p.nutriments?.["energy-kcal_100g"] ?? 0,
        protein: p.nutriments?.proteins_100g ?? 0,
        carbs: p.nutriments?.carbohydrates_100g ?? 0,
        fat: p.nutriments?.fat_100g ?? 0,
        source: "off",
        per: "100g",
      }))
      .filter((p) => p.name),
  ];

  const q_lower = q.toLowerCase();
  const customMatches = customFoods.filter((f) =>
    f.name.toLowerCase().includes(q_lower),
  );

  res.json([...customMatches, ...results]);
});

app.post("/api/food/analyse-photo", async (req, res) => {
  const { imageBase64 } = req.body;
  const { firebaseUid } = req;

  if (!imageBase64) {
    return res.status(400).json({
      message: "Image not supplied / Field to receive image",
    });
  }

  let scan;
  try {
    const user = await prisma.user.findUnique({ where: { firebaseUid } });
    if (!user) return res.status(404).json({ message: "User not found" });
    scan = await consumeScan(user.id);
  } catch (error) {
    console.error("Error checking scan quota:", error);
    return res.status(500).json({ error: "Internal server error" });
  }

  const { allowed, scanId, quota } = scan;
  if (!allowed) {
    // 402 tells the client to show the paywall (FREE) or the monthly cap (PREMIUM)
    return res.status(402).json({ error: "scan_limit_reached", quota });
  }

  try {
    console.log("Generating AI Food analysis");

    const model = genAI.getGenerativeModel({
      model: "models/gemini-2.5-flash",
    });

    const prompt = imagePrompt();

    const result = await model.generateContent([
      { inlineData: { data: imageBase64, mimeType: "image/jpeg" } },
      { text: prompt },
    ]);
    const text = result.response.text();

    const cleanJson = text.replace(/```json|```/g, "").trim();

    const response = JSON.parse(cleanJson);

    const FinalResult = {
      name: response.name,
      calories: Number(response.calories),
      protein: Number(response.protein),
      carbs: Number(response.carbs),
      fat: Number(response.fat),
      confidence: response.confidence,
      note: response.note,
      per: "1 serving",
      source: "ai",
      quota,
    };

    return res.status(200).json(FinalResult);
  } catch (error) {
    console.error("AI food analysis failed:", error);
    await refundScan(scanId);
    return res.status(500).json({ error: "AI analysis failed" });
  }
});

// ── Barcode lookup ────────────────────────────────────────────────────────────
// Looks the product up on Open Food Facts. Free users get FREE_BARCODE_LIMIT
// successful lookups ever; premium is unlimited. Not-found and failed lookups
// are refunded.
app.get("/api/food/barcode/:code", async (req, res) => {
  const code = String(req.params.code ?? "").trim();
  if (!/^\d{6,14}$/.test(code)) {
    return res.status(400).json({ error: "invalid_barcode" });
  }

  let scan, userId;
  try {
    const user = await prisma.user.findUnique({
      where: { firebaseUid: req.firebaseUid },
    });
    if (!user) return res.status(404).json({ error: "User not found" });
    userId = user.id;
    scan = await consumeBarcodeScan(userId);
  } catch (error) {
    console.error("Error checking barcode quota:", error);
    return res.status(500).json({ error: "Internal server error" });
  }

  const { allowed, scanId, quota } = scan;
  if (!allowed) {
    return res.status(402).json({ error: "barcode_limit_reached", quota });
  }

  try {
    const off = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,nutriments`,
      {
        headers: { "User-Agent": "BetterChoice/1.0" },
        signal: AbortSignal.timeout(10000),
      },
    );
    const result = off.ok || off.status === 404 ? await off.json() : null;
    if (!result) throw new Error(`Open Food Facts HTTP ${off.status}`);

    if (result.status !== 1 || !result.product) {
      await refundBarcodeScan(scanId);
      return res
        .status(404)
        .json({ error: "not_found", quota: await getScanQuota(userId) });
    }

    const { product_name, nutriments = {} } = result.product;
    return res.status(200).json({
      item: {
        id: code,
        name: product_name || "Unknown Item",
        calories: Math.round(nutriments["energy-kcal_100g"] || 0),
        protein: nutriments.proteins_100g || 0,
        carbs: nutriments.carbohydrates_100g || 0,
        fat: nutriments.fat_100g || 0,
        barcode: code,
        per: "100g",
        source: "off",
      },
      quota,
    });
  } catch (error) {
    console.error("Barcode lookup failed:", error);
    await refundBarcodeScan(scanId);
    return res.status(502).json({ error: "lookup_failed" });
  }
});

// ── RevenueCat webhook ────────────────────────────────────────────────────────
// RevenueCat retries on any non-2xx, so only fail when a retry could help.
app.post("/api/webhooks/revenuecat", async (req, res) => {
  if (!isAuthorizedWebhook(req)) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const result = await handleRevenueCatEvent(req.body?.event);
    console.log(`RevenueCat ${req.body?.event?.id}: ${result}`);
    res.status(200).json({ result });
  } catch (error) {
    console.error("RevenueCat webhook failed:", error);
    res.status(500).json({ error: "Webhook processing failed" });
  }
});

// ── Account deletion ──────────────────────────────────────────────────────────
// Deletes the signed-in user's data. The app then deletes their Firebase login.
app.delete("/api/account", async (req, res) => {
  try {
    const result = await deleteAccountData(req.firebaseUid);
    console.log(`Account deleted for ${req.firebaseUid}:`, result);
    res.json(result);
  } catch (error) {
    console.error("Account deletion failed:", error);
    res.status(500).json({ error: "Failed to delete account" });
  }
});

// ── Subscription / AI scan quota ──────────────────────────────────────────────
app.get("/api/subscription", async (req, res) => {
  const { firebaseUid } = req;

  try {
    const user = await prisma.user.findUnique({ where: { firebaseUid } });
    if (!user) return res.status(404).json({ message: "User not found" });

    res.status(200).json(await getScanQuota(user.id));
  } catch (error) {
    console.error("Error fetching subscription:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.post("/api/meals/recent/log", async (req, res) => {
  const { firebaseUid, MealId, FoodId, quantity, unit, mealType, imageUrl } =
    req.body;
  try {
    const user = await prisma.user.findUnique({ where: { firebaseUid } });
    if (!user) return res.status(404).json({ error: "User not found" });

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const meal = await prisma.meal.upsert({
      where: {
        userId_name_date: {
          userId: user.id,
          name: mealType,
          date: today,
        },
      },
      update: {},
      create: {
        userId: user.id,
        name: mealType,
        date: today,
      },
    });

    const mealItem = await prisma.mealItem.create({
      data: {
        mealId: meal.id,
        foodItemId: FoodId,
        quantity,
        unit,
      },
    });

    res.status(200).json(mealItem);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to log recent meal" });
  }
});

app.post("/api/meals/log", async (req, res) => {
  const {
    firebaseUid,
    mealType,
    foodName,
    quantity,
    unit,
    calories,
    protein,
    carbs,
    fat,
    imageUrl,
    per100g,
  } = req.body;
  try {
    // 1. Get the internal user id from firebaseUid
    const user = await prisma.user.findUnique({ where: { firebaseUid } });
    if (!user) return res.status(404).json({ error: "User not found" });

    // FoodItem holds nutrition per 1 serving (unit "serving") or per 100 g
    // (unit "g"); the meal routes multiply it by the quantity. Builds up to 3
    // send gram-based foods already scaled to the amount eaten, so turn those
    // back into per-100 g values or they'd be multiplied twice.
    const byGrams = unit === "g";
    const grams = Number(quantity);
    const toPer100 = (v) => {
      const n = Number(v ?? 0);
      if (!byGrams || per100g || !(grams > 0)) return Math.round(n);
      return Math.round((n * 100) / grams);
    };
    const nutrition = {
      calories: toPer100(calories),
      protein: toPer100(protein),
      carbs: toPer100(carbs),
      fat: toPer100(fat),
    };

    // 2. Create or find the food item
    const food = await prisma.foodItem.upsert({
      where: { name_calories: { name: foodName, calories: nutrition.calories } },
      update: {},
      create: {
        name: foodName,
        ...nutrition,
        // Gram-based foods (search/barcode results) are shown "per 100g";
        // serving-based ones (AI scans, custom foods) "per 1 serving".
        isCustom: !byGrams,
        imageUri: imageUrl ?? null,
      },
    });

    // 3. Find today's meal of this type or create it
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const meal = await prisma.meal.upsert({
      where: {
        userId_name_date: {
          userId: user.id,
          name: mealType,
          date: today,
        },
      },
      update: {},
      create: {
        userId: user.id,
        name: mealType,
        date: today,
      },
    });

    // 4. Create the MealItem linking meal + food
    const result = await prisma.mealItem.create({
      data: {
        mealId: meal.id,
        foodItemId: food.id,
        quantity,
        unit,
      },
    });

    res.status(200).json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to log meal" });
  }
});

const round1 = (n) => Math.round(n * 10) / 10;

app.get("/api/meals/today/:firebaseUid", async (req, res) => {
  const { firebaseUid } = req.params;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const user = await prisma.user.findUnique({ where: { firebaseUid } });
  if (!user) return res.status(404).json({ error: "User not found" });

  const meals = await prisma.meal.findMany({
    where: {
      userId: user.id,
      date: { gte: today, lt: tomorrow },
    },
    include: {
      items: {
        include: { foodItem: true },
      },
    },
  });

  // Calculate totals across all meals
  let totalCalories = 0,
    totalProtein = 0,
    totalCarbs = 0,
    totalFat = 0;

  const mealsWithTotals = meals.map((meal) => {
    const items = meal.items.map((item) => {
      const scale =
        item.unit === "serving" ? item.quantity : item.quantity / 100;
      const cal = Math.round(item.foodItem.calories * scale);
      const pro = Math.round(item.foodItem.protein * scale * 10) / 10;
      const carb = Math.round((item.foodItem.carbs ?? 0) * scale * 10) / 10;
      const fat = Math.round((item.foodItem.fat ?? 0) * scale * 10) / 10;

      totalCalories += cal;
      totalProtein += pro;
      totalCarbs += carb;
      totalFat += fat;

      return {
        MealId: item.id,
        name: item.foodItem.name,
        quantity: item.quantity,
        unit: item.unit,
        calories: cal,
        protein: pro,
        carbs: carb,
        fat: fat,
        imageUri: item.foodItem.imageUri ?? null,
        per: item.foodItem.isCustom ? "1 serving" : "100g",
        source: item.foodItem.isCustom ? "ai" : "usda",
      };
    });

    return { mealType: meal.name, items };
  });

  res.json({
    meals: mealsWithTotals,
    totals: {
      calories: totalCalories,
      // Summing values rounded to 0.1 leaves float noise (12.299999…).
      protein: round1(totalProtein),
      carbs: round1(totalCarbs),
      fat: round1(totalFat),
    },
  });
});

// Returns calorie totals for the past 7 days (including today) for calendar indicators
app.get("/api/meals/week-summary/:firebaseUid", async (req, res) => {
  const { firebaseUid } = req.params;

  const user = await prisma.user.findUnique({ where: { firebaseUid } });
  if (!user) return res.status(404).json({ error: "User not found" });

  const end = new Date();
  end.setHours(23, 59, 59, 999);
  const start = new Date();
  start.setDate(start.getDate() - 6);
  start.setHours(0, 0, 0, 0);

  const meals = await prisma.meal.findMany({
    where: { userId: user.id, date: { gte: start, lte: end } },
    include: { items: { include: { foodItem: true } } },
  });

  const dailyCalories = {};
  meals.forEach((meal) => {
    const d = meal.date;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    if (!dailyCalories[key]) dailyCalories[key] = 0;
    meal.items.forEach((item) => {
      const scale =
        item.unit === "serving" ? item.quantity : item.quantity / 100;
      dailyCalories[key] += Math.round(item.foodItem.calories * scale);
    });
  });

  const summary = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    summary.push({ date: key, calories: dailyCalories[key] ?? 0 });
  }

  res.json(summary);
});

// Returns meals for a specific date (YYYY-MM-DD)
app.get("/api/meals/date/:firebaseUid/:date", async (req, res) => {
  const { firebaseUid, date } = req.params;

  const [year, month, day] = date.split("-").map(Number);
  const start = new Date(year, month - 1, day, 0, 0, 0, 0);
  const end = new Date(year, month - 1, day + 1, 0, 0, 0, 0);

  const user = await prisma.user.findUnique({ where: { firebaseUid } });
  if (!user) return res.status(404).json({ error: "User not found" });

  const meals = await prisma.meal.findMany({
    where: { userId: user.id, date: { gte: start, lt: end } },
    include: { items: { include: { foodItem: true } } },
  });

  let totalCalories = 0,
    totalProtein = 0,
    totalCarbs = 0,
    totalFat = 0;

  const mealsWithTotals = meals.map((meal) => {
    const items = meal.items.map((item) => {
      const scale =
        item.unit === "serving" ? item.quantity : item.quantity / 100;
      const cal = Math.round(item.foodItem.calories * scale);
      const pro = Math.round(item.foodItem.protein * scale * 10) / 10;
      const carb = Math.round((item.foodItem.carbs ?? 0) * scale * 10) / 10;
      const fat = Math.round((item.foodItem.fat ?? 0) * scale * 10) / 10;
      totalCalories += cal;
      totalProtein += pro;
      totalCarbs += carb;
      totalFat += fat;
      return {
        MealId: item.id,
        name: item.foodItem.name,
        quantity: item.quantity,
        unit: item.unit,
        calories: cal,
        protein: pro,
        carbs: carb,
        fat: fat,
        imageUri: item.foodItem.imageUri ?? null,
        per: item.foodItem.isCustom ? "1 serving" : "100g",
        source: item.foodItem.isCustom ? "ai" : "usda",
      };
    });
    return { mealType: meal.name, items };
  });

  res.json({
    meals: mealsWithTotals,
    totals: {
      calories: totalCalories,
      // Summing values rounded to 0.1 leaves float noise (12.299999…).
      protein: round1(totalProtein),
      carbs: round1(totalCarbs),
      fat: round1(totalFat),
    },
  });
});

app.get("/api/meals/recent/:firebaseUid", async (req, res) => {
  const { firebaseUid } = req.params;

  try {
    const user = await prisma.user.findUnique({ where: { firebaseUid } });
    if (!user) return res.status(404).json({ error: "User not found" });

    // Get the last 20 unique food items this user has ever logged
    const mealItems = await prisma.mealItem.findMany({
      where: {
        meal: { userId: user.id },
      },
      include: {
        foodItem: true,
        meal: true,
      },
      orderBy: {
        meal: { createdAt: "desc" },
      },
      take: 20,
    });

    // Deduplicate by food name — only return each food once
    const seen = new Set();
    const recent = mealItems
      .filter((item) => {
        if (seen.has(item.foodItem.name)) return false;
        seen.add(item.foodItem.name);
        return true;
      })
      .map((item) => ({
        id: item.foodItem.id,
        name: item.foodItem.name,
        calories: item.foodItem.calories,
        protein: item.foodItem.protein,
        carbs: item.foodItem.carbs ?? 0,
        fat: item.foodItem.fat ?? 0,
        imageUri: item.foodItem.imageUri ?? null,
        per: item.foodItem.isCustom ? "1 serving" : "100g",
        source: item.foodItem.isCustom ? "ai" : "usda",
      }));

    res.json(recent);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch recent meals" });
  }
});

app.delete("/api/meals/item/:mealItemId", async (req, res) => {
  const { mealItemId } = req.params;
  try {
    // Only delete items from the signed-in user's own meals.
    const owned = await prisma.mealItem.findFirst({
      where: { id: mealItemId, meal: { user: { firebaseUid: req.firebaseUid } } },
    });
    if (!owned) return res.status(404).json({ error: "Meal item not found" });

    const deleted = await prisma.mealItem.delete({
      where: { id: mealItemId },
    });

    const remaining = await prisma.mealItem.count({
      where: { mealId: deleted.mealId },
    });

    if (remaining === 0) {
      await prisma.meal.delete({
        where: { id: deleted.mealId },
      });
    }

    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to delete meal item" });
  }
});

// Legacy (builds 1–2): sets a single "calories burned today" total. Kept so
// older app versions keep working; newer builds log individual workouts below.
app.post("/saveExercise", async (req, res) => {
  const { firebaseUid, burned } = req.body;
  const caloriesBurned = Number.parseInt(String(burned ?? ""), 10);

  if (!firebaseUid || Number.isNaN(caloriesBurned) || caloriesBurned < 0) {
    return res.status(400).json({
      error: "firebaseUid and a non-negative integer `burned` are required",
    });
  }

  const dayStart = startOfLocalDay();

  try {
    const user = await prisma.user.findUnique({ where: { firebaseUid } });
    if (!user) return res.status(404).json({ error: "User not found" });

    // The legacy total is the day's entry without an activity name.
    const existing = await prisma.exercise.findFirst({
      where: { userId: user.id, date: dayStart, name: null },
    });
    const exercise = existing
      ? await prisma.exercise.update({ where: { id: existing.id }, data: { caloriesBurned } })
      : await prisma.exercise.create({
          data: { userId: user.id, caloriesBurned, date: dayStart },
        });

    res.status(200).json(exercise);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to save exercise" });
  }
});

/** "YYYY-MM-DD" → midnight that day (server time), matching Meal dates. */
function parseDay(dateStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr ?? ""));
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 0, 0, 0, 0);
  return Number.isNaN(d.getTime()) ? null : d;
}

// Workouts for one day, newest first, with the day's total.
app.get("/api/exercise/:firebaseUid/:date", async (req, res) => {
  const { firebaseUid, date } = req.params;
  const dayStart = parseDay(date);
  if (!dayStart) return res.status(400).json({ error: "date must be YYYY-MM-DD" });

  try {
    const user = await prisma.user.findUnique({ where: { firebaseUid } });
    if (!user) return res.status(404).json({ error: "User not found" });

    const exercises = await prisma.exercise.findMany({
      where: { userId: user.id, date: { gte: dayStart, lt: endOfLocalDay(dayStart) } },
      orderBy: { createdAt: "desc" },
    });
    const totalBurned = exercises.reduce((sum, e) => sum + e.caloriesBurned, 0);
    const totalMinutes = exercises.reduce((sum, e) => sum + (e.durationMinutes ?? 0), 0);

    res.json({ exercises, totalBurned, totalMinutes });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch exercise" });
  }
});

// Log one workout.
app.post("/api/exercise", async (req, res) => {
  const { firebaseUid } = req;
  const name = String(req.body?.name ?? "").trim().slice(0, 40);
  const durationMinutes = Number.parseInt(String(req.body?.durationMinutes ?? ""), 10);
  const caloriesBurned = Number.parseInt(String(req.body?.caloriesBurned ?? ""), 10);
  const dayStart = parseDay(req.body?.date) ?? startOfLocalDay();

  if (!name) return res.status(400).json({ error: "name is required" });
  if (Number.isNaN(durationMinutes) || durationMinutes < 1 || durationMinutes > 600) {
    return res.status(400).json({ error: "durationMinutes must be 1–600" });
  }
  if (Number.isNaN(caloriesBurned) || caloriesBurned < 0 || caloriesBurned > 5000) {
    return res.status(400).json({ error: "caloriesBurned must be 0–5000" });
  }

  try {
    const user = await prisma.user.findUnique({ where: { firebaseUid } });
    if (!user) return res.status(404).json({ error: "User not found" });

    const exercise = await prisma.exercise.create({
      data: { userId: user.id, name, durationMinutes, caloriesBurned, date: dayStart },
    });
    res.status(201).json(exercise);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to save exercise" });
  }
});

// Delete one of the signed-in user's workouts.
app.delete("/api/exercise/:exerciseId", async (req, res) => {
  try {
    const { count } = await prisma.exercise.deleteMany({
      where: { id: req.params.exerciseId, user: { firebaseUid: req.firebaseUid } },
    });
    if (count === 0) return res.status(404).json({ error: "Exercise not found" });
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to delete exercise" });
  }
});

app.get("/exercise/:firebaseUid", async (req, res) => {
  const { firebaseUid } = req.params;

  try {
    const user = await prisma.user.findUnique({ where: { firebaseUid } });
    if (!user) return res.status(404).json({ error: "User not found" });

    const today = startOfLocalDay();
    const tomorrow = endOfLocalDay(today);

    const exercises = await prisma.exercise.findMany({
      where: {
        userId: user.id,
        date: { gte: today, lt: tomorrow },
      },
      orderBy: { createdAt: "desc" },
    });

    const totalBurned = exercises.reduce(
      (sum, row) => sum + row.caloriesBurned,
      0,
    );

    res.json({ exercises, totalBurned });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch exercise" });
  }
});

// ── Notification token registration ──────────────────────────────────────────
app.post("/api/notifications/token", async (req, res) => {
  const { firebaseUid, pushToken } = req.body;
  if (!firebaseUid || !pushToken) {
    return res.status(400).json({ error: "firebaseUid and pushToken required" });
  }
  try {
    await prisma.user.update({
      where: { firebaseUid },
      data: { pushToken },
    });
    res.json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to save push token" });
  }
});

// ── Notification status (streak + today's calories) ───────────────────────────
app.get("/api/notifications/status/:uid", async (req, res) => {
  const { uid } = req.params;
  try {
    const user = await prisma.user.findUnique({
      where: { firebaseUid: uid },
      include: { healthPlan: true },
    });
    if (!user) return res.status(404).json({ error: "User not found" });

    // Calories logged today
    const today = startOfLocalDay();
    const tomorrow = endOfLocalDay(today);
    const mealsToday = await prisma.meal.findMany({
      where: { userId: user.id, date: { gte: today, lt: tomorrow } },
      include: {
        items: {
          include: { foodItem: true },
        },
      },
    });
    let calorieToday = 0;
    for (const meal of mealsToday) {
      for (const item of meal.items) {
        const scale = item.unit === "serving" ? item.quantity : item.quantity / 100;
        calorieToday += (item.foodItem.calories ?? 0) * scale;
      }
    }

    // Streak: count consecutive days (ending yesterday) that had any logged meal
    let streak = 0;
    let checkDay = startOfLocalDay(new Date(today.getTime() - 86400000)); // yesterday
    for (let i = 0; i < 30; i++) {
      const nextDay = endOfLocalDay(checkDay);
      const count = await prisma.meal.count({
        where: { userId: user.id, date: { gte: checkDay, lt: nextDay } },
      });
      if (count === 0) break;
      streak++;
      checkDay = new Date(checkDay.getTime() - 86400000);
    }

    res.json({
      streak,
      calorieToday: Math.round(calorieToday),
      targetCalories: user.healthPlan?.targetCalories ?? 2000,
      hasLoggedToday: mealsToday.length > 0,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch notification status" });
  }
});

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
