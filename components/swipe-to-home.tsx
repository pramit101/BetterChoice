import { useRouter } from "expo-router";
import { useMemo } from "react";
import { PanResponder, View } from "react-native";

// How far / fast a rightward swipe must go before it counts as "back".
const MIN_DISTANCE = 70;
const MIN_FLICK_DISTANCE = 30;
const MIN_FLICK_VELOCITY = 0.35;

/**
 * Wraps a tab screen so swiping right (like iOS back) returns to Home.
 * Only clearly horizontal swipes are claimed, so vertical scrolling,
 * taps and text inputs keep working.
 */
export function SwipeToHome({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) =>
          g.dx > 15 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
        onPanResponderRelease: (_, g) => {
          const farEnough = g.dx > MIN_DISTANCE;
          const flicked =
            g.dx > MIN_FLICK_DISTANCE && g.vx > MIN_FLICK_VELOCITY;
          if (farEnough || flicked) router.navigate("/");
        },
        onPanResponderTerminationRequest: () => true,
      }),
    [router],
  );

  return (
    <View style={{ flex: 1 }} {...responder.panHandlers}>
      {children}
    </View>
  );
}
