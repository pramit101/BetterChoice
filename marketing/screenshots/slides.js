// Edit the text here, then run ./render.sh.
// `image` is a raw screenshot from your phone in ./raw/ (PNG or JPG).
// `chip` is an optional floating card beside the phone (set to null to hide);
// `top` (px from the top of the 2796px canvas) moves it off important content.
// The first three slides show in App Store search results, so lead with the best.
window.SLIDES = [
  {
    image: "raw/home.png",
    eyebrow: "YOUR DAY AT A GLANCE",
    title: "Hit your macros,\neffortlessly",
    subtitle: "Calories, protein, carbs & fat — all in one view",
    chip: { icon: "🎯", text: "1,594 kcal left today", top: 1985 },
  },
  {
    image: "raw/ai-scan.png",
    eyebrow: "AI PHOTO SCAN",
    title: "Snap a photo.\nGet the macros.",
    subtitle: "AI estimates calories & macros in seconds",
    chip: { icon: "📸", text: "780 kcal · 54g protein" },
  },
  {
    image: "raw/plan.png",
    eyebrow: "PERSONAL PLAN",
    title: "A plan built\naround you",
    subtitle: "Daily calorie & macro targets for your goal",
    chip: { icon: "✨", text: "Made for your goal", top: 2110 },
  },
  {
    image: "raw/setup.png",
    eyebrow: "QUICK SETUP",
    title: "Set up in\nunder 30 seconds",
    subtitle: "A few details and your plan is ready",
    chip: null,
  },
  {
    image: "raw/barcode.png",
    eyebrow: "BARCODE SCANNER",
    title: "Scan any\nbarcode",
    subtitle: "Instant nutrition for packaged food",
    chip: { icon: "⚡", text: "Nutrition in seconds" },
  },
  {
    image: "raw/home-dark.png",
    eyebrow: "DARK MODE",
    title: "Easy on the eyes,\nday or night",
    subtitle: "A calm design that follows your iPhone",
    chip: null,
  },
];
