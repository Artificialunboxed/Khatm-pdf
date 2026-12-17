import { tr } from "@/theme/locale";
import { Image, Platform, StyleSheet, Text, View } from "react-native";
import { colors as c } from "@/theme/tokens";

export const serif = Platform.select({ ios: "Georgia", default: "serif" });
export function Brand({ dark = false }: { dark?: boolean }) {
  return (
    <View style={styles.brand}>
      <Image
        accessible={false}
        style={styles.icon}
        source={require("../../assets/icon.png")}
      />
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[styles.word, { color: dark ? c.bgCanvas : c.inkPrimary }]}
      >
        {tr("Khatm PDF")}
      </Text>
    </View>
  );
}
const styles = StyleSheet.create({
  brand: { flexDirection: "row", alignItems: "center", gap: 9 },
  icon: { width: 30, height: 30, borderRadius: 8 },
  word: { fontFamily: serif, fontSize: 21, letterSpacing: -0.7, flexShrink: 1 },
});
