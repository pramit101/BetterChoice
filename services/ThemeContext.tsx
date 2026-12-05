import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useContext, useEffect, useState } from "react";
import { AppState, Appearance, ColorSchemeName } from "react-native";

type ThemeMode = "system" | "light" | "dark";

const STORAGE_KEY = "themeMode";
const MODES: ThemeMode[] = ["system", "light", "dark"];

type ThemeContextType = {
  dark: boolean;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextType>({
  dark: false,
  mode: "system",
  setMode: () => {},
});

// Make native UI (alerts, keyboard, pickers, modals) match the app's choice,
// not just our own styled views. "auto" goes back to following the phone.
function applyToNative(mode: ThemeMode) {
  Appearance.setColorScheme(mode === "system" ? "auto" : mode);
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("system");
  const [loaded, setLoaded] = useState(false);
  const [systemScheme, setSystemScheme] = useState<ColorSchemeName | null>(() =>
    Appearance.getColorScheme(),
  );

  // Read the saved choice before the first screen renders, so the app never
  // paints in the system theme and then flips to the saved one.
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        const initial = MODES.includes(saved as ThemeMode)
          ? (saved as ThemeMode)
          : "system";
        applyToNative(initial);
        setModeState(initial);
        setSystemScheme(Appearance.getColorScheme());
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  // iOS briefly switches the app between light and dark while it's in the
  // background (to take app-switcher snapshots), which made the theme flip at
  // random. Only accept changes while the app is active, and re-read the real
  // value when it comes back to the foreground.
  useEffect(() => {
    const appearanceSub = Appearance.addChangeListener(({ colorScheme }) => {
      if (AppState.currentState === "active") setSystemScheme(colorScheme);
    });
    const appStateSub = AppState.addEventListener("change", (state) => {
      if (state === "active") setSystemScheme(Appearance.getColorScheme());
    });
    return () => {
      appearanceSub.remove();
      appStateSub.remove();
    };
  }, []);

  const setMode = (newMode: ThemeMode) => {
    applyToNative(newMode);
    setModeState(newMode);
    // With the override removed, this is the phone's real setting again.
    if (newMode === "system") setSystemScheme(Appearance.getColorScheme());
    AsyncStorage.setItem(STORAGE_KEY, newMode).catch(() => {});
  };

  const dark = mode === "system" ? systemScheme === "dark" : mode === "dark";

  // Keeps the splash screen up for the few milliseconds the read takes.
  if (!loaded) return null;

  return (
    <ThemeContext.Provider value={{ dark, mode, setMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
