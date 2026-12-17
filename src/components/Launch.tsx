import { useColors } from "@/theme/tokens";
import { tr } from "@/theme/locale";
import { useState, useEffect, useRef } from "react";
import {
  Animated,
  AccessibilityInfo,
  View,
  Image,
  Text,
  StyleSheet,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { serif } from "./Brand";
export function Launch() {
  const c = useColors();
  const [active, set] = useState(true);
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => {
        if (!live) return;
        if (reduced) {
          set(false);
          return;
        }
        Animated.timing(t, {
          toValue: 1,
          duration: 420,
          useNativeDriver: true,
        }).start(() => {
          if (live) set(false);
        });
      })
      .catch(() => set(false));
    return () => {
      live = false;
      t.stopAnimation();
    };
  }, [t]);
  if (!active) return null;
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          zIndex: 100,
          opacity: t.interpolate({
            inputRange: [0, 0.79, 1],
            outputRange: [1, 1, 0],
          }),
        },
      ]}
    >
      <LinearGradient
        colors={[c.bgCanvas, c.accentSoft, c.bgCanvas]}
        style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
      >
        <GlassIcon />
        <Text
          style={{
            fontSize: 44,
            fontFamily: serif,
            letterSpacing: -1.8,
            color: c.inkPrimary,
            marginTop: 26,
          }}
        >
          {tr("Khatm PDF")}
        </Text>
        <Text style={{ fontSize: 16, color: c.accent, marginTop: 10 }}>
          {tr("Sign it. Stamp it. Done.")}
        </Text>
      </LinearGradient>
    </Animated.View>
  );
}
export function GlassIcon() {
  return (
    <View
      style={{
        shadowColor: "#153182",
        shadowOpacity: 0.32,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 14 },
        elevation: 12,
        borderRadius: 28,
        backgroundColor: "#1E40AF",
      }}
    >
      <View
        style={{
          height: 104,
          width: 104,
          borderRadius: 28,
          overflow: "hidden",
          borderColor: "#ffffff99",
          borderWidth: 1,
        }}
      >
        <Image
          source={require("../../assets/icon.png")}
          style={{ width: "100%", height: "100%" }}
        />
        <LinearGradient
          pointerEvents="none"
          start={{ x: 0, y: 0 }}
          end={{ x: 0.42, y: 1 }}
          colors={["#ffffff7a", "#ffffff14", "#ffffff00", "#07144177"]}
          locations={[0, 0.44, 0.45, 1]}
          style={StyleSheet.absoluteFill}
        />
      </View>
    </View>
  );
}
