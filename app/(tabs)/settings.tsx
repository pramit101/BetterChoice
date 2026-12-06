import { SwipeToHome } from "@/components/swipe-to-home";
import { authFetch } from "@/services/api";
import { openPrivacy, openSupport, openTerms } from "@/services/legal";
import { timing } from "@/services/moti";
import { useTheme } from "@/services/ThemeContext";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { MotiView } from "moti";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { IP } from "../../constants/IP";
import { deleteAccount } from "../../services/account";
import { useAuth } from "../../services/AuthContext";
import { logOut } from "../../services/authprovider";
import { planEvents } from "../../services/planEvents";
import { manageSubscription } from "../../services/purchases";
import { useSubscription } from "../../services/SubscriptionContext";

const GOALS = [
  "Lose weight",
  "Maintain weight",
  "Gain muscle",
  "Improve health",
];
const ACTIVITY_LEVELS = [
  "Sedentary",
  "Lightly active",
  "Moderately active",
  "Very active",
  "Extremely active",
];
const GENDERS = ["Male", "Female", "Other"];

// ─── Subcomponents ────────────────────────────────────────────────────────────

function SectionHeader({ label, dark }: { label: string; dark: boolean }) {
  return (
    <Text style={[styles.sectionHeader, dark && styles.sectionHeaderDark]}>
      {label}
    </Text>
  );
}

function ProfileRow({
  label,
  value,
  onPress,
  dark,
  last,
}: {
  label: string;
  value: string;
  onPress: () => void;
  dark: boolean;
  last?: boolean;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={[
        styles.row,
        dark && styles.rowDark,
        last && { borderBottomWidth: 0 },
      ]}
    >
      <Text style={[styles.rowLabel, dark && styles.rowLabelDark]}>
        {label}
      </Text>
      <View style={styles.rowRight}>
        <Text style={[styles.rowValue, dark && styles.rowValueDark]}>
          {value || "—"}
        </Text>
        <Text style={styles.rowChevron}>›</Text>
      </View>
    </TouchableOpacity>
  );
}

function OptionPicker({
  visible,
  title,
  options,
  selected,
  onSelect,
  onClose,
  dark,
}: {
  visible: boolean;
  title: string;
  options: string[];
  selected: string;
  onSelect: (v: string) => void;
  onClose: () => void;
  dark: boolean;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={[styles.modalSheet, dark && styles.modalSheetDark]}>
          <View style={styles.modalHandle} />
          <Text style={[styles.modalTitle, dark && styles.modalTitleDark]}>
            {title}
          </Text>
          {options.map((opt) => (
            <TouchableOpacity
              key={opt}
              onPress={() => {
                onSelect(opt);
                onClose();
              }}
              style={[styles.optionRow, dark && styles.optionRowDark]}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.optionText,
                  dark && styles.optionTextDark,
                  selected === opt && styles.optionTextSelected,
                ]}
              >
                {opt}
              </Text>
              {selected === opt && <Text style={styles.optionCheck}>✓</Text>}
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            onPress={onClose}
            style={styles.modalCancel}
            activeOpacity={0.7}
          >
            <Text style={styles.modalCancelText}>Cancel</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function InputModal({
  visible,
  label,
  value,
  unit,
  onSave,
  onClose,
  dark,
}: {
  visible: boolean;
  label: string;
  value: string;
  unit?: string;
  onSave: (v: string) => void;
  onClose: () => void;
  dark: boolean;
}) {
  const [val, setVal] = useState(value);
  useEffect(() => {
    setVal(value);
  }, [visible]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <Pressable style={styles.modalOverlay} onPress={onClose}>
          <Pressable style={[styles.modalSheet, dark && styles.modalSheetDark]}>
            <View style={styles.modalHandle} />
            <Text style={[styles.modalTitle, dark && styles.modalTitleDark]}>
              Edit {label}
            </Text>
            <View style={[styles.inputWrap, dark && styles.inputWrapDark]}>
              <TextInput
                style={[styles.modalInput, dark && styles.modalInputDark]}
                value={val}
                onChangeText={setVal}
                keyboardType="numeric"
                placeholder={`Enter ${label.toLowerCase()}`}
                placeholderTextColor={dark ? "#4a7a61" : "#7aaa91"}
                autoFocus={visible}
                returnKeyType="done"
                onSubmitEditing={() => {
                  onSave(val);
                  onClose();
                }}
              />
              {unit ? <Text style={styles.inputUnit}>{unit}</Text> : null}
            </View>
            <TouchableOpacity
              onPress={() => {
                onSave(val);
                onClose();
              }}
              activeOpacity={0.85}
              style={styles.modalSaveWrap}
            >
              <LinearGradient
                colors={["#2db87a", "#0d3d2b"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.modalSave}
              >
                <Text style={styles.modalSaveText}>Done</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onClose}
              style={styles.modalCancel}
              activeOpacity={0.7}
            >
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function DeleteAccountModal({
  visible,
  onClose,
  isPremium,
  dark,
}: {
  visible: boolean;
  onClose: () => void;
  isPremium: boolean;
  dark: boolean;
}) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const close = () => {
    if (deleting) return;
    setPassword("");
    setError(null);
    onClose();
  };

  const handleDelete = async () => {
    setDeleting(true);
    setError(null);
    try {
      // On success Firebase signs the user out and the app returns to sign-up.
      await deleteAccount(password);
    } catch (e: any) {
      setError(e?.message ?? "Something went wrong. Please try again.");
      setDeleting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={close}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <Pressable style={styles.modalOverlay} onPress={close}>
          <Pressable style={[styles.modalSheet, dark && styles.modalSheetDark]}>
            <View style={styles.modalHandle} />
            <Text style={[styles.modalTitle, dark && styles.modalTitleDark]}>
              Delete account
            </Text>
            <Text style={[styles.deleteBody, dark && styles.deleteBodyDark]}>
              This permanently deletes your profile, meal and exercise history,
              photos and plan. It can&apos;t be undone.
            </Text>
            {isPremium && (
              <View style={styles.deleteNotice}>
                <Text style={styles.deleteNoticeText}>
                  Deleting your account doesn&apos;t cancel your Premium
                  subscription. Cancel it first in Settings → Manage
                  subscription, or in your Apple ID settings.
                </Text>
              </View>
            )}
            <View style={[styles.inputWrap, dark && styles.inputWrapDark]}>
              <TextInput
                style={[styles.modalInput, dark && styles.modalInputDark]}
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  setError(null);
                }}
                placeholder="Enter your password to confirm"
                placeholderTextColor={dark ? "#4a7a61" : "#7aaa91"}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="current-password"
                textContentType="password"
                editable={!deleting}
              />
            </View>
            {error && <Text style={styles.deleteError}>{error}</Text>}
            <TouchableOpacity
              onPress={handleDelete}
              disabled={!password || deleting}
              activeOpacity={0.85}
              style={[
                styles.deleteBtn,
                (!password || deleting) && { opacity: 0.5 },
              ]}
            >
              {deleting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.modalSaveText}>Delete my account</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              onPress={close}
              style={styles.modalCancel}
              activeOpacity={0.7}
            >
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function Settings() {
  const { user, profile } = useAuth();
  const { quota, isPremium } = useSubscription();
  const router = useRouter();
  const { dark, mode, setMode } = useTheme();
  const usingSystemTheme = mode === "system";

  const [saving, setSaving] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [dirty, setDirty] = useState(false);

  // Local editable state — seeded from profile on mount
  const [age, setAge] = useState("");
  const [weight, setWeight] = useState("");
  const [height, setHeight] = useState("");
  const [gender, setGender] = useState("");
  const [goal, setGoal] = useState("");
  const [activityLevel, setActivityLevel] = useState("");

  // Modal state
  const [inputModal, setInputModal] = useState<{
    visible: boolean;
    field: "age" | "weight" | "height" | null;
  }>({ visible: false, field: null });
  const [goalPicker, setGoalPicker] = useState(false);
  const [activityPicker, setActivityPicker] = useState(false);
  const [genderPicker, setGenderPicker] = useState(false);

  // Fetch fresh profile data directly (AuthContext profile may be partial)
  useEffect(() => {
    if (!user) return;
    authFetch(`${IP}/api/user/${user.uid}`)
      .then((r) => r.json())
      .then((data) => {
        setAge(String(data.age ?? ""));
        setWeight(String(data.weight ?? ""));
        setHeight(String(data.height ?? ""));
        setGender(data.gender ?? "");
        setGoal(data.goal ?? "");
        setActivityLevel(data.activityLevel ?? "");
      })
      .catch(() => {});
  }, [user]);

  const markDirty = (setter: (v: string) => void) => (v: string) => {
    setter(v);
    setDirty(true);
  };

  const handleSaveAll = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const res = await authFetch(`${IP}/api/profile/${user.uid}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          age,
          weight,
          height,
          gender,
          goal,
          activityLevel,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setDirty(false);
        planEvents.emitPlanUpdated(); // tell home screen to re-fetch
        Alert.alert(
          "Profile updated",
          `Your calorie target has been recalculated to ${data.targetCalories} kcal/day.`,
        );
      } else {
        Alert.alert("Error", "Failed to save. Please try again.");
      }
    } catch {
      Alert.alert("Error", "Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    setLogoutLoading(true);
    await logOut();
    setLogoutLoading(false);
  };

  const activeField = inputModal.field;
  const fieldMeta: Record<
    string,
    { label: string; value: string; unit: string; setter: (v: string) => void }
  > = {
    age: { label: "Age", value: age, unit: "yrs", setter: markDirty(setAge) },
    weight: {
      label: "Weight",
      value: weight,
      unit: "kg",
      setter: markDirty(setWeight),
    },
    height: {
      label: "Height",
      value: height,
      unit: "cm",
      setter: markDirty(setHeight),
    },
  };

  return (
    <SwipeToHome>
      <SafeAreaView
        style={[styles.root, dark && styles.rootDark]}
        edges={["top"]}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <MotiView
            from={{ opacity: 0, translateY: -12 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={timing(500, 100)}
            style={styles.header}
          >
            <LinearGradient
              colors={["#2db87a", "#0d3d2b"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.avatar}
            >
              <Text style={styles.avatarText}>
                {(user?.displayName ?? user?.email ?? "U")[0].toUpperCase()}
              </Text>
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={[styles.headerName, dark && styles.textDark]}>
                {user?.displayName ?? "Your Profile"}
              </Text>
              <Text style={styles.headerEmail}>{user?.email}</Text>
            </View>
          </MotiView>

          {/* Appearance */}
          <MotiView
            from={{ opacity: 0, translateY: 16 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={timing(500, 80)}
          >
            <SectionHeader label="APPEARANCE" dark={dark} />
            <View style={[styles.card, dark && styles.cardDark]}>
              <View
                style={[
                  styles.row,
                  {
                    borderBottomWidth: 1,
                    borderBottomColor: "rgba(45,184,122,0.08)",
                  },
                ]}
              >
                <Text style={[styles.rowLabel, dark && styles.rowLabelDark]}>
                  Use system default
                </Text>
                <Switch
                  value={usingSystemTheme}
                  onValueChange={(enabled) =>
                    setMode(enabled ? "system" : dark ? "dark" : "light")
                  }
                  trackColor={{
                    false: "rgba(45,184,122,0.2)",
                    true: "#2db87a",
                  }}
                  thumbColor="#fff"
                />
              </View>
              <View style={[styles.row, { borderBottomWidth: 0 }]}>
                <Text style={[styles.rowLabel, dark && styles.rowLabelDark]}>
                  Dark mode
                </Text>
                <Switch
                  value={dark}
                  onValueChange={(val) => setMode(val ? "dark" : "light")}
                  disabled={usingSystemTheme}
                  trackColor={{
                    false: "rgba(45,184,122,0.2)",
                    true: "#2db87a",
                  }}
                  thumbColor="#fff"
                />
              </View>
            </View>
          </MotiView>

          {/* Profile */}
          <MotiView
            from={{ opacity: 0, translateY: 16 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={timing(500, 160)}
          >
            <SectionHeader label="YOUR PROFILE" dark={dark} />
            <View style={[styles.card, dark && styles.cardDark]}>
              <ProfileRow
                label="Age"
                value={age ? `${age} yrs` : "—"}
                onPress={() => setInputModal({ visible: true, field: "age" })}
                dark={dark}
              />
              <ProfileRow
                label="Weight"
                value={weight ? `${weight} kg` : "—"}
                onPress={() =>
                  setInputModal({ visible: true, field: "weight" })
                }
                dark={dark}
              />
              <ProfileRow
                label="Height"
                value={height ? `${height} cm` : "—"}
                onPress={() =>
                  setInputModal({ visible: true, field: "height" })
                }
                dark={dark}
              />
              <ProfileRow
                label="Gender"
                value={gender || "—"}
                onPress={() => setGenderPicker(true)}
                dark={dark}
              />
              <ProfileRow
                label="Goal"
                value={goal || "—"}
                onPress={() => setGoalPicker(true)}
                dark={dark}
              />
              <ProfileRow
                label="Activity level"
                value={activityLevel || "—"}
                onPress={() => setActivityPicker(true)}
                dark={dark}
                last
              />
            </View>

            {dirty && (
              <TouchableOpacity
                onPress={handleSaveAll}
                disabled={saving}
                activeOpacity={0.85}
                style={styles.saveBtnWrap}
              >
                <LinearGradient
                  colors={["#2db87a", "#0d3d2b"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.saveBtn}
                >
                  {saving ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.saveBtnText}>
                      Save & recalculate targets
                    </Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            )}
          </MotiView>

          {/* Premium */}
          <MotiView
            from={{ opacity: 0, translateY: 16 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={timing(500, 200)}
          >
            <SectionHeader label="PREMIUM" dark={dark} />
            <View style={[styles.card, dark && styles.cardDark]}>
              {isPremium ? (
                <>
                  <ProfileRow
                    label="Plan"
                    value={
                      quota?.subscription?.billingPeriod === "YEARLY"
                        ? "Premium · Yearly"
                        : "Premium · Monthly"
                    }
                    onPress={manageSubscription}
                    dark={dark}
                  />
                  {quota?.subscription?.pendingBillingPeriod && (
                    <ProfileRow
                      label="Switching to"
                      value={`${
                        quota.subscription.pendingBillingPeriod === "YEARLY"
                          ? "Yearly"
                          : "Monthly"
                      } on ${new Date(
                        quota.subscription.currentPeriodEnd,
                      ).toLocaleDateString(undefined, {
                        day: "numeric",
                        month: "short",
                      })}`}
                      onPress={manageSubscription}
                      dark={dark}
                    />
                  )}
                  <ProfileRow
                    label="AI scans"
                    value={quota ? `${quota.remaining} left this month` : "—"}
                    onPress={() => {}}
                    dark={dark}
                  />
                  <ProfileRow
                    label="Manage subscription"
                    value="App Store"
                    onPress={manageSubscription}
                    dark={dark}
                    last
                  />
                </>
              ) : (
                <>
                  <ProfileRow
                    label="AI scans"
                    value={
                      quota
                        ? `${quota.remaining} of ${quota.limit} free left`
                        : "—"
                    }
                    onPress={() => router.push("/paywall")}
                    dark={dark}
                  />
                  <TouchableOpacity
                    onPress={() => router.push("/paywall")}
                    activeOpacity={0.7}
                    style={[styles.row, { borderBottomWidth: 0 }]}
                  >
                    <Text style={styles.upgradeText}>Upgrade to Premium</Text>
                    <Text style={styles.rowChevron}>›</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </MotiView>

          {/* Legal */}
          <MotiView
            from={{ opacity: 0, translateY: 16 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={timing(500, 220)}
          >
            <SectionHeader label="HELP & LEGAL" dark={dark} />
            <View style={[styles.card, dark && styles.cardDark]}>
              <ProfileRow
                label="Help & Support"
                value="Open"
                onPress={openSupport}
                dark={dark}
              />
              <ProfileRow
                label="Privacy Policy"
                value="View"
                onPress={openPrivacy}
                dark={dark}
              />
              <ProfileRow
                label="Terms & Conditions"
                value="View"
                onPress={openTerms}
                dark={dark}
                last
              />
            </View>
          </MotiView>

          {/* Account */}
          <MotiView
            from={{ opacity: 0, translateY: 16 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={timing(500, 240)}
          >
            <SectionHeader label="ACCOUNT" dark={dark} />
            <View style={[styles.card, dark && styles.cardDark]}>
              <TouchableOpacity
                onPress={handleLogout}
                disabled={logoutLoading}
                activeOpacity={0.7}
                style={[styles.row, dark && styles.rowDark]}
              >
                {logoutLoading ? (
                  <ActivityIndicator color="#e05555" style={{ flex: 1 }} />
                ) : (
                  <Text style={styles.logoutText}>Log out</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setShowDelete(true)}
                activeOpacity={0.7}
                style={[styles.row, { borderBottomWidth: 0 }]}
              >
                <Text style={styles.deleteRowText}>Delete account</Text>
              </TouchableOpacity>
            </View>
          </MotiView>

          <Text style={styles.version}>BetterChoice · v1.0.0</Text>
        </ScrollView>

        {/* Modals */}
        <DeleteAccountModal
          visible={showDelete}
          onClose={() => setShowDelete(false)}
          isPremium={isPremium}
          dark={dark}
        />
        {activeField && fieldMeta[activeField] && (
          <InputModal
            visible={inputModal.visible}
            label={fieldMeta[activeField].label}
            value={fieldMeta[activeField].value}
            unit={fieldMeta[activeField].unit}
            onSave={fieldMeta[activeField].setter}
            onClose={() => setInputModal({ visible: false, field: null })}
            dark={dark}
          />
        )}
        <OptionPicker
          visible={genderPicker}
          title="Select gender"
          options={GENDERS}
          selected={gender}
          onSelect={(v) => {
            markDirty(setGender)(v);
          }}
          onClose={() => setGenderPicker(false)}
          dark={dark}
        />
        <OptionPicker
          visible={goalPicker}
          title="Select goal"
          options={GOALS}
          selected={goal}
          onSelect={(v) => {
            markDirty(setGoal)(v);
          }}
          onClose={() => setGoalPicker(false)}
          dark={dark}
        />
        <OptionPicker
          visible={activityPicker}
          title="Activity level"
          options={ACTIVITY_LEVELS}
          selected={activityLevel}
          onSelect={(v) => {
            markDirty(setActivityLevel)(v);
          }}
          onClose={() => setActivityPicker(false)}
          dark={dark}
        />
      </SafeAreaView>
    </SwipeToHome>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#f4fbf7" },
  rootDark: { backgroundColor: "#081410" },
  scroll: { paddingHorizontal: 20, paddingBottom: 48, paddingTop: 8 },

  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 28,
    marginTop: 8,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#2db87a",
    shadowColor: "#2db87a",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  avatarText: { color: "#fff", fontSize: 22, fontWeight: "700" },
  headerName: { fontSize: 18, fontWeight: "600", color: "#0a2318" },
  headerEmail: { fontSize: 13, color: "#7aaa91", marginTop: 2 },
  textDark: { color: "#e0f5ec" },

  sectionHeader: {
    fontSize: 11,
    fontWeight: "600",
    color: "#7aaa91",
    letterSpacing: 1.2,
    marginBottom: 8,
    marginLeft: 4,
  },
  sectionHeaderDark: { color: "#3d7a5e" },

  card: {
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(45,184,122,0.12)",
    marginBottom: 12,
    overflow: "hidden",
    shadowColor: "#0d3d2b",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  cardDark: {
    backgroundColor: "#0f2018",
    borderColor: "rgba(45,184,122,0.15)",
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(45,184,122,0.08)",
  },
  rowDark: { borderBottomColor: "rgba(45,184,122,0.1)" },
  rowLabel: { fontSize: 15, color: "#0a2318", fontWeight: "500" },
  rowLabelDark: { color: "#c8edd8" },
  rowRight: { flexDirection: "row", alignItems: "center", gap: 6 },
  rowValue: { fontSize: 14, color: "#7aaa91" },
  rowValueDark: { color: "#3d7a5e" },
  rowChevron: { fontSize: 20, color: "#2db87a", marginTop: -1 },

  saveBtnWrap: {
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: 24,
    backgroundColor: "#1a6644",
    shadowColor: "#2db87a",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 4,
  },
  saveBtn: {
    paddingVertical: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnText: { color: "#fff", fontSize: 15, fontWeight: "600" },

  deleteRowText: { fontSize: 15, color: "#e05555", fontWeight: "bold" },
  deleteBody: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: "#3d6b55",
    marginBottom: 14,
  },
  deleteBodyDark: { color: "#9ccdb4" },
  deleteNotice: {
    backgroundColor: "rgba(224,85,85,0.1)",
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  deleteNoticeText: {
    fontSize: 13,
    lineHeight: 18,
    color: "#c24444",
    fontWeight: "500",
  },
  deleteError: {
    color: "#e05555",
    fontSize: 13,
    marginTop: -4,
    marginBottom: 10,
  },
  deleteBtn: {
    backgroundColor: "#e05555",
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: "center",
    marginTop: 4,
  },
  upgradeText: { fontSize: 15, fontWeight: "600", color: "#2db87a" },
  logoutText: { fontSize: 15, fontWeight: "600", color: "#e05555" },
  version: {
    textAlign: "center",
    fontSize: 12,
    color: "#7aaa91",
    marginTop: 8,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    paddingBottom: Platform.OS === "ios" ? 40 : 24,
  },
  modalSheetDark: { backgroundColor: "#0f2018" },
  modalHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(45,184,122,0.3)",
    alignSelf: "center",
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#0a2318",
    marginBottom: 20,
  },
  modalTitleDark: { color: "#e0f5ec" },

  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#e8faf2",
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "rgba(45,184,122,0.2)",
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  inputWrapDark: {
    backgroundColor: "#0a1a10",
    borderColor: "rgba(45,184,122,0.25)",
  },
  modalInput: { flex: 1, paddingVertical: 14, fontSize: 16, color: "#0a2318" },
  modalInputDark: { color: "#e0f5ec" },
  inputUnit: { fontSize: 14, color: "#7aaa91", marginLeft: 4 },

  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(45,184,122,0.08)",
  },
  optionRowDark: { borderBottomColor: "rgba(45,184,122,0.1)" },
  optionText: { fontSize: 15, color: "#0a2318" },
  optionTextDark: { color: "#c8edd8" },
  optionTextSelected: { color: "#2db87a", fontWeight: "600" },
  optionCheck: { color: "#2db87a", fontSize: 16, fontWeight: "700" },

  modalSaveWrap: {
    borderRadius: 14,
    overflow: "hidden",
    marginTop: 4,
    marginBottom: 8,
    backgroundColor: "#1a6644",
    shadowColor: "#2db87a",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 4,
  },
  modalSave: { paddingVertical: 15, alignItems: "center" },
  modalSaveText: { color: "#fff", fontSize: 15, fontWeight: "600" },
  modalCancel: { alignItems: "center", paddingVertical: 12 },
  modalCancelText: { fontSize: 14, color: "#7aaa91" },
});
