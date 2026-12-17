import { useState } from "react";
import { Alert, I18nManager, View, Pressable, Text } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { records } from "@/db/queries";
import {
  useLanguage,
  languages,
  tr,
  loadLanguage,
  isArabic,
  type Choice,
} from "@/theme/locale";
import { usePaper } from "./Paper";
import { useColors } from "@/theme/tokens";
import { Action } from "./Controls";
export function LanguagePicker() {
  const db = useSQLiteContext(),
    c = useColors(),
    styles = usePaper();
  const [open, toggle] = useState(false);
  const { choice, language } = useLanguage();
  function choose(next: Choice) {
    records(db).set("language", next);
    loadLanguage(next);
    I18nManager.allowRTL(next === "system" || next === "ar");
    I18nManager.forceRTL(next === "ar");
    toggle(false);
    if (isArabic() !== I18nManager.isRTL)
      Alert.alert(tr("Language"), tr("Restart the app to apply."));
  }
  return (
    <View>
      <Action
        label={tr("Language") + " · " + languages[language]}
        onPress={() => toggle(!open)}
      />
      {open && (
        <View style={styles.card}>
          {(["system", ...Object.keys(languages)] as Choice[]).map((code) => (
            <Pressable
              key={code}
              accessibilityRole="radio"
              accessibilityState={{ checked: choice === code }}
              onPress={() => choose(code)}
              style={{ minHeight: 44, justifyContent: "center" }}
            >
              <Text
                style={[
                  styles.heading,
                  { color: code === choice ? c.accent : c.inkPrimary },
                ]}
              >
                {code === "system"
                  ? tr("Use device language")
                  : languages[code]}
                {code === choice ? " ✓" : ""}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
