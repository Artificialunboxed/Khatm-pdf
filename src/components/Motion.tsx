import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import { AccessibilityInfo, Animated } from "react-native";
import type { LucideIcon } from "lucide-react-native";

// One subscription for the entire navigation tree. Stay still until the OS answers.
const Motion = createContext(false);
export function MotionProvider({ children }: PropsWithChildren) {
  const [enabled, set] = useState(false);
  useEffect(() => {
    let pending = true;
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (reduced) => {
        pending = false;
        set(!reduced);
      },
    );
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => {
        if (pending) set(!reduced);
      })
      .catch(() => {});
    return () => {
      pending = false;
      sub.remove();
    };
  }, []);
  return <Motion.Provider value={enabled}>{children}</Motion.Provider>;
}
export function usePressScale() {
  const enabled = useContext(Motion);
  const value = useRef(new Animated.Value(1)).current;
  useEffect(
    () => () => {
      value.stopAnimation();
      value.setValue(1);
    },
    [enabled, value],
  );
  return {
    scale: enabled ? value : 1,
    onPressIn: () => {
      if (enabled)
        Animated.timing(value, {
          toValue: 0.976,
          duration: 75,
          useNativeDriver: true,
        }).start();
    },
    onPressOut: () => {
      if (enabled)
        Animated.spring(value, {
          toValue: 1,
          stiffness: 460,
          damping: 35,
          mass: 0.65,
          overshootClamping: true,
          useNativeDriver: true,
        }).start();
    },
  };
}
export function TabMark({
  Icon,
  focused,
  color,
  size,
}: {
  Icon: LucideIcon;
  focused: boolean;
  color: string;
  size: number;
}) {
  const enabled = useContext(Motion);
  const target = focused ? 1.06 : 1;
  const scale = useRef(new Animated.Value(target)).current;
  useEffect(() => {
    if (!enabled) {
      scale.setValue(target);
      return;
    }
    const animation = Animated.timing(scale, {
      toValue: target,
      duration: 120,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [enabled, scale, target]);
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Icon color={color} size={size} strokeWidth={focused ? 2.15 : 1.7} />
    </Animated.View>
  );
}
