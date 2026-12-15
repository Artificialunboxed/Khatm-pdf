import { Text } from "react-native";
import { Page, styles } from "@/components/Paper";
export default function Privacy() {
  return (
    <Page title="Privacy">
      <Text style={styles.body}>
        Documents, ink assets, account verifiers and activity history stay on
        your device. Titles can remain in history after locking a PDF. Files
        outside Vault are visible in device file sharing. Vault keys are
        device-specific. Keep separate backups.
      </Text>
      <Text style={styles.body}>
        External sharing sends a copy to the app you choose. In-app review sends
        up to 25,000 characters of extracted text to the configured review
        service only on request. Covered text may be included. Store purchases
        use RevenueCat to verify entitlements.
      </Text>
    </Page>
  );
}
