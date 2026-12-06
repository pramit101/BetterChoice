import { IP } from "@/constants/IP";
import { authFetch } from "@/services/api";
import { LinearGradient } from "expo-linear-gradient";
import {
  Activity,
  Bike,
  Dumbbell,
  Flame,
  Flower2,
  Footprints,
  LucideIcon,
  Timer,
  Trash2,
  Trophy,
  Waves,
  X,
  Zap,
} from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

// MET values (Compendium of Physical Activities, moderate effort).
// kcal ≈ MET × body weight (kg) × hours.
const ACTIVITIES: { name: string; met: number; Icon: LucideIcon }[] = [
  { name: "Walking", met: 3.5, Icon: Footprints },
  { name: "Running", met: 9.8, Icon: Zap },
  { name: "Cycling", met: 7.5, Icon: Bike },
  { name: "Gym", met: 5.0, Icon: Dumbbell },
  { name: "Swimming", met: 7.0, Icon: Waves },
  { name: "Yoga", met: 2.5, Icon: Flower2 },
  { name: "Sports", met: 7.0, Icon: Trophy },
  { name: "Other", met: 4.0, Icon: Activity },
];
const QUICK_MINUTES = [15, 30, 45, 60];
const DEFAULT_WEIGHT_KG = 70;

export type ExerciseEntry = {
  id: string;
  name: string | null;
  caloriesBurned: number;
  durationMinutes: number | null;
};

const iconFor = (name: string | null) =>
  ACTIVITIES.find((a) => a.name === name)?.Icon ?? Flame;

type Props = {
  visible: boolean;
  onClose: () => void;
  firebaseUid: string | undefined;
  /** Day being viewed on Home, "YYYY-MM-DD". */
  date: string;
  /** e.g. "Today" or "Sat 5 Dec". */
  dateLabel: string;
  weightKg?: number | null;
  dark: boolean;
  /** Called with the day's new total after adding or deleting a workout. */
  onChanged: (totalBurned: number) => void;
};

export default function ExerciseSheet({
  visible,
  onClose,
  firebaseUid,
  date,
  dateLabel,
  weightKg,
  dark,
  onChanged,
}: Props) {
  const [entries, setEntries] = useState<ExerciseEntry[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [activity, setActivity] = useState<string | null>(null);
  const [minutes, setMinutes] = useState("");
  const [calories, setCalories] = useState("");
  const [caloriesEdited, setCaloriesEdited] = useState(false);
  const [saving, setSaving] = useState(false);

  const weight = weightKg && weightKg > 0 ? weightKg : DEFAULT_WEIGHT_KG;
  const mins = parseInt(minutes, 10);
  const met = ACTIVITIES.find((a) => a.name === activity)?.met;
  const estimate =
    met && mins > 0 ? Math.round((met * weight * mins) / 60) : null;

  // Keep the calories field in step with the estimate until the user edits it.
  useEffect(() => {
    if (!caloriesEdited) setCalories(estimate != null ? String(estimate) : "");
  }, [estimate, caloriesEdited]);

  const totalBurned = entries.reduce((s, e) => s + e.caloriesBurned, 0);
  const totalMinutes = entries.reduce(
    (s, e) => s + (e.durationMinutes ?? 0),
    0,
  );

  const loadEntries = useCallback(async () => {
    if (!firebaseUid) return;
    setLoadingList(true);
    try {
      const res = await authFetch(`${IP}/api/exercise/${firebaseUid}/${date}`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.exercises)) setEntries(data.exercises);
    } catch (e) {
      console.warn("Couldn't load exercise", e);
    } finally {
      setLoadingList(false);
    }
  }, [firebaseUid, date]);

  useEffect(() => {
    if (visible) loadEntries();
  }, [visible, loadEntries]);

  const resetForm = () => {
    setActivity(null);
    setMinutes("");
    setCalories("");
    setCaloriesEdited(false);
  };

  const close = () => {
    resetForm();
    onClose();
  };

  const kcal = parseInt(calories, 10);
  const canSave =
    !!activity && mins >= 1 && mins <= 600 && kcal >= 0 && kcal <= 5000;

  const handleAdd = async () => {
    if (!canSave || !firebaseUid || saving) return;
    setSaving(true);
    try {
      const res = await authFetch(`${IP}/api/exercise`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: activity,
          durationMinutes: mins,
          caloriesBurned: kcal,
          date,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const created: ExerciseEntry = await res.json();
      const next = [created, ...entries];
      setEntries(next);
      onChanged(next.reduce((s, e) => s + e.caloriesBurned, 0));
      resetForm();
    } catch (e) {
      Alert.alert(
        "Couldn't save",
        "Check your connection and try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (entry: ExerciseEntry) => {
    Alert.alert(
      "Remove workout?",
      `${entry.name ?? "Exercise"} · ${entry.caloriesBurned} kcal`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            try {
              const res = await authFetch(`${IP}/api/exercise/${entry.id}`, {
                method: "DELETE",
              });
              if (!res.ok && res.status !== 404) throw new Error();
              const next = entries.filter((e) => e.id !== entry.id);
              setEntries(next);
              onChanged(next.reduce((s, e) => s + e.caloriesBurned, 0));
            } catch {
              Alert.alert("Couldn't remove", "Please try again.");
            }
          },
        },
      ],
    );
  };

  const t = dark ? darkText : lightText;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.overlay} onPress={close} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.sheetWrap}
        pointerEvents="box-none"
      >
        <View style={[styles.sheet, dark && styles.sheetDark]}>
          <View style={styles.handle} />
          <View style={styles.headerRow}>
            <View>
              <Text style={[styles.title, t.strong]}>Log exercise</Text>
              <Text style={[styles.subtitle, t.muted]}>{dateLabel}</Text>
            </View>
            <TouchableOpacity onPress={close} hitSlop={10} style={[styles.closeBtn, dark && styles.closeBtnDark]}>
              <X size={18} color={dark ? "#a9cfbc" : "#3d6653"} />
            </TouchableOpacity>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 28 }}
          >
            {/* Activity */}
            <Text style={[styles.label, t.muted]}>ACTIVITY</Text>
            <View style={styles.chipGrid}>
              {ACTIVITIES.map(({ name, Icon }) => {
                const on = activity === name;
                return (
                  <TouchableOpacity
                    key={name}
                    onPress={() => setActivity(name)}
                    activeOpacity={0.8}
                    style={[
                      styles.activityChip,
                      dark && styles.chipDark,
                      on && styles.chipOn,
                    ]}
                  >
                    <Icon size={20} color={on ? "#fff" : "#2db87a"} />
                    <Text style={[styles.activityText, t.strong, on && styles.chipTextOn]}>
                      {name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Duration */}
            <Text style={[styles.label, t.muted]}>DURATION</Text>
            <View style={styles.row}>
              <View style={[styles.inputBox, dark && styles.inputBoxDark]}>
                <Timer size={18} color="#2db87a" />
                <TextInput
                  value={minutes}
                  onChangeText={(v) => setMinutes(v.replace(/[^0-9]/g, "").slice(0, 3))}
                  keyboardType="number-pad"
                  placeholder="30"
                  placeholderTextColor={dark ? "#4a7a61" : "#9bbcab"}
                  style={[styles.input, t.strong]}
                />
                <Text style={[styles.unit, t.muted]}>min</Text>
              </View>
            </View>
            <View style={[styles.row, { marginTop: 10, gap: 8 }]}>
              {QUICK_MINUTES.map((m) => {
                const on = mins === m;
                return (
                  <TouchableOpacity
                    key={m}
                    onPress={() => setMinutes(String(m))}
                    style={[styles.quickChip, dark && styles.chipDark, on && styles.chipOn]}
                  >
                    <Text style={[styles.quickText, t.strong, on && styles.chipTextOn]}>
                      {m} min
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Calories */}
            <Text style={[styles.label, t.muted]}>CALORIES BURNED</Text>
            <View style={[styles.inputBox, dark && styles.inputBoxDark]}>
              <Flame size={18} color="#f6a623" />
              <TextInput
                value={calories}
                onChangeText={(v) => {
                  setCaloriesEdited(true);
                  setCalories(v.replace(/[^0-9]/g, "").slice(0, 4));
                }}
                keyboardType="number-pad"
                placeholder="—"
                placeholderTextColor={dark ? "#4a7a61" : "#9bbcab"}
                style={[styles.input, t.strong]}
              />
              <Text style={[styles.unit, t.muted]}>kcal</Text>
            </View>
            <Text style={[styles.hint, t.muted]}>
              {caloriesEdited && estimate != null
                ? `Our estimate was ${estimate} kcal.`
                : `Estimated from your weight (${Math.round(weight)} kg). You can change it.`}
            </Text>

            <TouchableOpacity
              onPress={handleAdd}
              disabled={!canSave || saving}
              activeOpacity={0.85}
              style={[styles.addWrap, (!canSave || saving) && { opacity: 0.5 }]}
            >
              <LinearGradient
                colors={["#2db87a", "#1a6644"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.addBtn}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.addText}>Add workout</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>

            {/* Logged workouts */}
            <View style={styles.listHeader}>
              <Text style={[styles.label, t.muted, { marginTop: 0 }]}>LOGGED</Text>
              {entries.length > 0 && (
                <Text style={[styles.totals, t.muted]}>
                  {totalMinutes > 0 ? `${totalMinutes} min · ` : ""}
                  {totalBurned} kcal
                </Text>
              )}
            </View>

            {loadingList && entries.length === 0 ? (
              <ActivityIndicator color="#2db87a" style={{ marginTop: 12 }} />
            ) : entries.length === 0 ? (
              <Text style={[styles.empty, t.muted]}>
                No workouts logged for this day yet.
              </Text>
            ) : (
              <View style={[styles.list, dark && styles.listDark]}>
                {entries.map((e, i) => {
                  const Icon = iconFor(e.name);
                  return (
                    <View
                      key={e.id}
                      style={[
                        styles.entry,
                        i < entries.length - 1 && styles.entryBorder,
                        dark && i < entries.length - 1 && styles.entryBorderDark,
                      ]}
                    >
                      <View style={[styles.entryIcon, dark && styles.entryIconDark]}>
                        <Icon size={18} color="#2db87a" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.entryName, t.strong]}>
                          {e.name ?? "Calories burned"}
                        </Text>
                        {e.durationMinutes ? (
                          <Text style={[styles.entryMeta, t.muted]}>
                            {e.durationMinutes} min
                          </Text>
                        ) : null}
                      </View>
                      <Text style={[styles.entryKcal, t.strong]}>
                        {e.caloriesBurned} kcal
                      </Text>
                      <TouchableOpacity
                        onPress={() => handleDelete(e)}
                        hitSlop={10}
                        style={styles.trash}
                        accessibilityLabel={`Remove ${e.name ?? "exercise"}`}
                      >
                        <Trash2 size={18} color="#e05555" />
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const lightText = StyleSheet.create({
  strong: { color: "#0a2318" },
  muted: { color: "#5f8a74" },
});
const darkText = StyleSheet.create({
  strong: { color: "#e0f5ec" },
  muted: { color: "#8fc1a8" },
});

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.4)" },
  sheetWrap: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    maxHeight: "90%",
    backgroundColor: "#fafdf8",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 22,
    paddingTop: 10,
  },
  sheetDark: { backgroundColor: "#0f2018" },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: "rgba(45,184,122,0.3)",
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  title: { fontSize: 22, fontWeight: "800" },
  subtitle: { fontSize: 14, marginTop: 2 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(45,184,122,0.12)",
  },
  closeBtnDark: { backgroundColor: "rgba(45,184,122,0.18)" },
  label: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,
    marginTop: 18,
    marginBottom: 8,
  },
  chipGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  activityChip: {
    width: "23%",
    flexGrow: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 16,
    gap: 6,
    backgroundColor: "#e8faf2",
    borderWidth: 1.5,
    borderColor: "rgba(45,184,122,0.18)",
  },
  chipDark: { backgroundColor: "#0a1a10", borderColor: "rgba(45,184,122,0.25)" },
  chipOn: { backgroundColor: "#2db87a", borderColor: "#2db87a" },
  chipTextOn: { color: "#fff" },
  activityText: { fontSize: 12, fontWeight: "600" },
  row: { flexDirection: "row", alignItems: "center" },
  inputBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: "#e8faf2",
    borderWidth: 1.5,
    borderColor: "rgba(45,184,122,0.2)",
  },
  inputBoxDark: { backgroundColor: "#0a1a10", borderColor: "rgba(45,184,122,0.25)" },
  input: { flex: 1, fontSize: 17, fontWeight: "600", paddingVertical: 13 },
  unit: { fontSize: 14, fontWeight: "600" },
  quickChip: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: "#e8faf2",
    borderWidth: 1.5,
    borderColor: "rgba(45,184,122,0.18)",
  },
  quickText: { fontSize: 13, fontWeight: "600" },
  hint: { fontSize: 12, marginTop: 8 },
  addWrap: { borderRadius: 16, overflow: "hidden", marginTop: 18, backgroundColor: "#1a6644" },
  addBtn: { paddingVertical: 15, alignItems: "center" },
  addText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  listHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 24,
    marginBottom: 8,
  },
  totals: { fontSize: 13, fontWeight: "600" },
  empty: { fontSize: 14, paddingVertical: 10 },
  list: {
    borderRadius: 18,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "rgba(45,184,122,0.15)",
  },
  listDark: { backgroundColor: "#0a1a10", borderColor: "rgba(45,184,122,0.2)" },
  entry: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  entryBorder: { borderBottomWidth: 1, borderBottomColor: "rgba(45,184,122,0.12)" },
  entryBorderDark: { borderBottomColor: "rgba(45,184,122,0.18)" },
  entryIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#e8faf2",
  },
  entryIconDark: { backgroundColor: "rgba(45,184,122,0.14)" },
  entryName: { fontSize: 15, fontWeight: "700" },
  entryMeta: { fontSize: 13, marginTop: 1 },
  entryKcal: { fontSize: 15, fontWeight: "700" },
  trash: { padding: 4, marginLeft: 4 },
});
