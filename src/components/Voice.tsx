import { tr } from "@/theme/locale";
import { useEffect, useState } from "react";
import { Alert } from "react-native";
import {
  ExpoSpeechRecognitionModule as speech,
  useSpeechRecognitionEvent,
} from "expo-speech-recognition";
import { Action } from "./Controls";
export function Voice({ onCommand }: { onCommand: (value: string) => void }) {
  const [listening, set] = useState(false);
  useEffect(
    () => () => {
      speech.abort();
    },
    [],
  );
  useSpeechRecognitionEvent("start", () => set(true));
  useSpeechRecognitionEvent("end", () => set(false));
  useSpeechRecognitionEvent("error", (e) => {
    if (e.error !== "aborted")
      Alert.alert(
        tr("Offline speech unavailable"),
        tr("Check permissions and installed speech languages."),
      );
  });
  useSpeechRecognitionEvent("result", (e) => {
    if (e.isFinal) onCommand(e.results[0]?.transcript.toLowerCase() || "");
  });
  return (
    <Action
      quiet
      label={listening ? "Stop" : "Voice"}
      onPress={async () => {
        if (listening) {
          speech.stop();
          return;
        }
        if (!speech.supportsOnDeviceRecognition())
          throw Error("Install offline English speech recognition first.");
        if (!(await speech.requestPermissionsAsync()).granted)
          throw Error("Allow microphone and speech recognition access.");
        speech.start({
          requiresOnDeviceRecognition: true,
          lang: "en-US",
          continuous: false,
          contextualStrings: [
            "sign",
            "stamp",
            "last page",
            "first page",
            "date",
            "undo",
            "Khatm",
          ],
        });
      }}
    />
  );
}
