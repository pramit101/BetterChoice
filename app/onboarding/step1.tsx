import { useAuth } from "@/services/AuthContext";
import { authFetch } from "@/services/api";
import { useTheme } from "@/services/ThemeContext";
import DateTimePicker from "@react-native-community/datetimepicker";
import { router } from "expo-router";
import { Activity, Dumbbell, Flame, Scale } from "lucide-react-native";
import { MotiText, MotiView } from "moti";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { IP } from "../../constants/IP";

const GOALS = [
  { label: "Lose Weight", value: "lose", icon: Flame },
  { label: "Build Muscle", value: "build", icon: Dumbbell },
  { label: "Gain Weight", value: "gain", icon: Scale },
  { label: "Maintain", value: "maintain", icon: Activity },
];

const GENDERS = [
  { label: "Male", value: "male" },
  { label: "Female", value: "female" },
  { label: "Other", value: "other" },
];

const ACTIVITIES = [
  { label: "Sedentary (Little to no exercise)", value: "sedentary" },
  { label: "Lightly Active (1-3 days/week)", value: "lightly_active" },
  { label: "Moderately Active (3-5 days/week)", value: "moderately_active" },
  { label: "Very Active (6-7 days/week)", value: "very_active" },
];

export default function OnboardingStep1() {
  const { user, refreshProfile } = useAuth();
  const { dark } = useTheme();

  const [age, setAge] = useState("");
  const [weight, setWeight] = useState("");
  const [goal, setGoal] = useState("");
  const [activityLevel, setActivityLevel] = useState("");
  const [height, setHeight] = useState("");
  const [gender, setGender] = useState("");
  const [weightGain, setWeightGain] = useState(false);
  const [weightLoss, setWeightLoss] = useState(false);
  const [Gain, setGain] = useState("");
  const [Loss, setLoss] = useState("");
  const [targetDate, setTargetDate] = useState(new Date());

  const firstName = user?.displayName ? user.displayName.split(" ")[0] : "Friend";

  if (!user || !user.displayName) {
    return (
      <SafeAreaView style={[styles.container, dark && styles.containerDark]}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color="#2E8B57" size="large" />
        </View>
      </SafeAreaView>
    );
  }

  const handleGoal = (item: string) => {
    setGoal(item);
    if (item === "lose") {
      setGain(""); setWeightLoss(true); setWeightGain(false);
    } else if (item === "gain") {
      setLoss(""); setWeightGain(true); setWeightLoss(false);
    } else {
      setLoss(""); setGain(""); setWeightGain(false); setWeightLoss(false);
    }
  };

  const onChangeDate = (_: any, selectedDate?: Date) => {
    if (selectedDate) setTargetDate(selectedDate);
  };

  const handleComplete = async () => {
    if (!age || !weight || !goal || !activityLevel || !gender || !height || !targetDate ||
      (weightGain && !Gain) || (weightLoss && !Loss)) {
      Alert.alert("Hold On!", "Please fill out all the fields so the AI can build your perfect plan.");
      return;
    }
    if (weightGain && Gain <= weight) {
      Alert.alert("Weight Error", "Your target weight gain is less than the current weight!");
      return;
    }
    if (weightLoss && Loss >= weight) {
      Alert.alert("Weight Error", "Your target weight loss is more than the current weight!");
      return;
    }
    if (targetDate) {
      const today = new Date();
      const msPerWeek = 1000 * 60 * 60 * 24 * 7;
      const weeksDifference = (targetDate.getTime() - today.getTime()) / msPerWeek;
      if (weightGain || weightLoss) {
        const weightDiff = weightGain ? Number(Gain) - Number(weight) : Number(weight) - Number(Loss);
        const ratePerWeek = weightDiff / weeksDifference;
        if (weeksDifference < 2) {
          Alert.alert("Too soon", "Please give yourself at least 2 weeks to see healthy progress!");
          return;
        }
        if (ratePerWeek > 1.2) {
          Alert.alert("Too aggressive", `${ratePerWeek.toFixed(1)}kg/week is too aggressive. Pick a later date.`);
          return;
        }
      }
    }

    router.push("/onboarding/step2");
    try {
      await authFetch(`${IP}/api/onboarding`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firebaseUid: user.uid,
          email: user.email,
          name: user.displayName,
          age: parseInt(age, 10),
          weight: parseFloat(weight),
          goal,
          activityLevel,
          gender,
          targetDate: targetDate.toISOString(),
          Gain,
          Loss,
          height: parseFloat(height),
        }),
      });
    } catch (error) {
      console.error("Submit failed", error);
    }
  };

  const C = {
    bg: dark ? "#081410" : "#F4FBF7",
    card: dark ? "#0f2018" : "#FFFFFF",
    border: dark ? "rgba(45,184,122,0.2)" : "#D1D5DB",
    text: dark ? "#c8edd8" : "#2C3E50",
    textLight: dark ? "#4a7a61" : "#A0AEC0",
    primary: "#2E8B57",
    primaryFaint: dark ? "#0d2818" : "#E8F5E9",
    activeBorder: "#2E8B57",
    activeText: dark ? "#4ade80" : "#2E8B57",
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: C.bg }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === "ios" ? 64 : 0}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <MotiView
            from={{ opacity: 0, translateY: -20 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: "timing", duration: 1000 }}
            style={styles.header}
          >
            <MotiText style={[styles.title, { color: C.primary }]}>Welcome, {firstName}!</MotiText>
            <Text style={[styles.subtitle, { color: C.text }]}>
              Build your ideal plan under 30 seconds
            </Text>
          </MotiView>

          <MotiView
            from={{ opacity: 0, translateY: 20 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: "timing", duration: 1000, delay: 300 }}
            style={styles.form}
          >
            <Text style={[styles.label, { color: C.text }]}>Your Age</Text>
            <TextInput
              style={[styles.input, { backgroundColor: C.card, borderColor: C.border, color: C.text }]}
              placeholder="e.g. 28"
              value={age}
              onChangeText={setAge}
              keyboardType="number-pad"
              placeholderTextColor={C.textLight}
            />

            <Text style={[styles.label, { color: C.text }]}>Your Weight (kg)</Text>
            <TextInput
              style={[styles.input, { backgroundColor: C.card, borderColor: C.border, color: C.text }]}
              placeholder="e.g. 75"
              value={weight}
              onChangeText={setWeight}
              keyboardType="decimal-pad"
              placeholderTextColor={C.textLight}
            />

            <Text style={[styles.label, { color: C.text }]}>Your Height (cm)</Text>
            <TextInput
              style={[styles.input, { backgroundColor: C.card, borderColor: C.border, color: C.text }]}
              placeholder="e.g. 175"
              value={height}
              onChangeText={setHeight}
              keyboardType="number-pad"
              placeholderTextColor={C.textLight}
            />

            <Text style={[styles.label, { color: C.text }]}>Your Gender</Text>
            <View style={styles.buttonGroup}>
              {GENDERS.map((item) => (
                <TouchableOpacity
                  key={item.value}
                  style={[
                    styles.button,
                    { backgroundColor: C.card, borderColor: C.border },
                    gender === item.value && { backgroundColor: C.primaryFaint, borderColor: C.activeBorder },
                  ]}
                  onPress={() => setGender(item.value)}
                >
                  <Text style={[styles.buttonText, { color: C.text }, gender === item.value && { color: C.activeText, fontWeight: "700" }]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.label, { color: C.text }]}>What's your weekly activity level?</Text>
            <View style={styles.buttonGroup}>
              {ACTIVITIES.map((item) => (
                <TouchableOpacity
                  key={item.value}
                  style={[
                    styles.button,
                    { backgroundColor: C.card, borderColor: C.border },
                    activityLevel === item.value && { backgroundColor: C.primaryFaint, borderColor: C.activeBorder },
                  ]}
                  onPress={() => setActivityLevel(item.value)}
                >
                  <Text style={[styles.buttonText, { color: C.text }, activityLevel === item.value && { color: C.activeText, fontWeight: "700" }]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.label, { color: C.text }]}>What is your primary goal?</Text>
            <View style={styles.buttonGroup}>
              {GOALS.map((item) => {
                const IconComponent = item.icon;
                const isActive = goal === item.value;
                return (
                  <TouchableOpacity
                    key={item.value}
                    style={[
                      styles.button,
                      { backgroundColor: C.card, borderColor: C.border },
                      isActive && { backgroundColor: C.primaryFaint, borderColor: C.activeBorder },
                    ]}
                    onPress={() => handleGoal(item.value)}
                  >
                    <IconComponent size={20} color={isActive ? C.activeText : C.text} strokeWidth={1.5} />
                    <Text style={[styles.buttonText, { color: C.text }, isActive && { color: C.activeText, fontWeight: "700" }]}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {weightLoss && (
              <>
                <Text style={[styles.label, { color: C.text }]}>Set Your Target Weight</Text>
                <TextInput
                  key="Loss-input"
                  style={[styles.input, { backgroundColor: C.card, borderColor: C.border, color: C.text }]}
                  placeholder="e.g. Current weight - 5kg"
                  value={Loss}
                  onChangeText={setLoss}
                  keyboardType="number-pad"
                  placeholderTextColor={C.textLight}
                />
              </>
            )}
            {weightGain && (
              <>
                <Text style={[styles.label, { color: C.text }]}>Set Your Target Weight</Text>
                <TextInput
                  key="Gain-input"
                  style={[styles.input, { backgroundColor: C.card, borderColor: C.border, color: C.text }]}
                  placeholder="e.g. Current weight + 5kg"
                  value={Gain}
                  onChangeText={setGain}
                  keyboardType="number-pad"
                  placeholderTextColor={C.textLight}
                />
              </>
            )}

            <Text style={[styles.label, { color: C.text }]}>
              When do you want to achieve your goal?
            </Text>
            <View style={[styles.datePickerWrap, { backgroundColor: C.card, borderColor: C.border }]}>
              <DateTimePicker
                value={targetDate}
                mode="date"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onValueChange={onChangeDate}
                minimumDate={new Date()}
                themeVariant={dark ? "dark" : "light"}
                style={{ alignSelf: "stretch" }}
              />
            </View>
          </MotiView>
        </ScrollView>
      </KeyboardAvoidingView>

      <MotiView
        from={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: "spring", delay: 800 }}
        style={[styles.footer, { backgroundColor: C.bg, borderTopColor: C.border }]}
      >
        <TouchableOpacity style={styles.submitButton} onPress={handleComplete}>
          <Text style={styles.submitButtonText}>Generate My Plan</Text>
        </TouchableOpacity>
        <View style={styles.smallDesc}>
          <Text style={[styles.smallDescText, { color: C.text }]}>
            (Will be reviewed by AI for science-based recommendations)
          </Text>
        </View>
      </MotiView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  containerDark: { backgroundColor: "#081410" },
  scrollContent: { padding: 24, paddingBottom: 100 },
  header: { marginBottom: 40, marginTop: 20, alignItems: "center" },
  title: { fontSize: 38, fontWeight: "800", marginBottom: 8 },
  subtitle: { fontSize: 18, textAlign: "center", fontWeight: "500", opacity: 0.8 },
  form: { gap: 20 },
  label: { fontSize: 16, fontWeight: "700", marginBottom: -10 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
  },
  buttonGroup: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 8 },
  button: {
    borderWidth: 1,
    borderRadius: 20,
    paddingVertical: 10,
    paddingHorizontal: 16,
    minWidth: "45%",
    alignItems: "center",
  },
  buttonText: { fontSize: 14, fontWeight: "600" },
  datePickerWrap: {
    borderWidth: 1,
    borderRadius: 16,
    overflow: "hidden",
    alignItems: "center",
  },
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    padding: 24,
    borderTopWidth: 1,
  },
  submitButton: {
    backgroundColor: "#2E8B57",
    padding: 18,
    borderRadius: 16,
    alignItems: "center",
    shadowColor: "#2E8B57",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 3,
  },
  submitButtonText: { color: "#FFFFFF", fontSize: 18, fontWeight: "800" },
  smallDesc: { alignItems: "center", marginTop: 5 },
  smallDescText: { fontSize: 10, opacity: 0.7 },
});
