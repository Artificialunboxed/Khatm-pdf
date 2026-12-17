import { useLanguage } from "./locale";
import { useColorScheme } from "react-native";
import { create } from "zustand";
export const tokens = {
  colors: {
    bgCanvas: "#FAF9F6", // Warm archival paper
    bgSurface: "#FFFFFF", // Crisp elevated card
    bgSubtle: "#F2F0EB", // Quiet chip / input fill
    border: "#E6E2D8", // Hairline paper divider
    inkPrimary: "#171715", // Deep charcoal ink
    inkSecondary: "#64625B", // Muted slate ink
    inkMuted: "#9A978E", // Metadata / timestamps
    accent: "#1E40AF", // Signature fountain-pen royal blue
    accentSoft: "#EFF4FF", // Subtle highlight pill
    danger: "#C62828", // Vault wipe / delete / AI red flag
    success: "#1B7F4C", // Offline-safe badge / signed check
    vaultBg: "#141413", // High-contrast dark ink mode inside Vault
    vaultSurface: "#20201E",
  },
  radius: {
    sm: 8,
    md: 12,
    lg: 16,
    pill: 999,
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
  },
  typography: {
    title: { fontSize: 24, fontWeight: "700", letterSpacing: -0.4 },
    heading: { fontSize: 17, fontWeight: "600", letterSpacing: -0.2 },
    body: { fontSize: 15, fontWeight: "400", lineHeight: 22 },
    caption: { fontSize: 12, fontWeight: "500", letterSpacing: 0.2 },
  },
} as const;

export const { spacing: space, radius, typography: type } = tokens;
export type Palette = Record<keyof typeof tokens.colors, string>;
export const night: Palette = {
  ...tokens.colors,
  bgCanvas: "#141413",
  bgSurface: "#222220",
  bgSubtle: "#30302C",
  border: "#43433D",
  inkPrimary: "#FAF9F6",
  inkSecondary: "#C0BEB5",
  inkMuted: "#AAA89D",
  accent: "#A1B9FF",
  accentSoft: "#28375B",
  danger: "#FF9999",
};
export type Mode = "system" | "light" | "dark";
export const useMode = create<{ mode: Mode }>(() => ({ mode: "system" }));
export function loadMode(value?: string | null) {
  useMode.setState({
    mode: value === "light" || value === "dark" ? value : "system",
  });
}
export function useColors() {
  useLanguage((state) => state.language);
  const device = useColorScheme();
  const mode = useMode((state) => state.mode);
  return (mode === "system" ? device : mode) === "dark" ? night : tokens.colors;
}
export function themed<T>(make: (colors: Palette) => T) {
  const light = make(tokens.colors),
    dark = make(night);
  return function useSheet() {
    return useColors() === night ? dark : light;
  };
}
export const handwriting = {
  Allura: require("../../assets/fonts/Allura.ttf"),
  Sacramento: require("../../assets/fonts/Sacramento.ttf"),
  DancingScript: require("../../assets/fonts/DancingScript.ttf"),
};
