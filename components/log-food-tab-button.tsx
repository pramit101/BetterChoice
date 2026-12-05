import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { Plus } from "lucide-react-native";
import {
  AccessibilityState,
  GestureResponderEvent,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

type Props = {
  onPress?: (e: GestureResponderEvent) => void;
  onLongPress?: ((e: GestureResponderEvent) => void) | null;
  accessibilityState?: AccessibilityState;
  ringColor: string;
};

/**
 * Raised round "Log Food" button in the centre of the tab bar.
 * `ringColor` should match the tab bar background so the button looks cut out.
 */
export function LogFoodTabButton({
  onPress,
  onLongPress,
  accessibilityState,
  ringColor,
}: Props) {
  const selected = !!accessibilityState?.selected;

  return (
    <View style={styles.slot} pointerEvents="box-none">
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress ?? undefined}
        onPressIn={() => {
          if (process.env.EXPO_OS === "ios") {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          }
        }}
        accessibilityRole="button"
        accessibilityLabel="Log food"
        accessibilityState={accessibilityState}
        hitSlop={8}
        style={({ pressed }) => [
          styles.ring,
          { backgroundColor: ringColor, transform: [{ scale: pressed ? 0.94 : 1 }] },
        ]}
      >
        <LinearGradient
          colors={selected ? ["#1a6644", "#0d3d2b"] : ["#2db87a", "#1a6644"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.circle}
        >
          <Plus color="#ffffff" size={24} strokeWidth={2.75} />
        </LinearGradient>
      </Pressable>
    </View>
  );
}

const SIZE = 50;
const RING = 4;

const styles = StyleSheet.create({
  slot: { flex: 1, alignItems: "center" },
  ring: {
    marginTop: -(SIZE / 2) + 8,
    width: SIZE + RING * 2,
    height: SIZE + RING * 2,
    borderRadius: (SIZE + RING * 2) / 2,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#0d3d2b",
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  circle: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
  },
});
