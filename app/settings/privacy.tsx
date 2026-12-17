import { tr } from "@/theme/locale";
import license from "@/ocrLicense.json";
import { Text } from "react-native";
import { Page, usePaper } from "@/components/Paper";
export default function Privacy() {
  const styles = usePaper();
  return (
    <Page title="Privacy">
      <Text style={styles.body}>
        {tr(
          "Documents, ink assets, account verifiers and activity history stay on your device. Titles can remain in history after locking a PDF. Files outside Vault are visible in device file sharing. Vault keys are device-specific. Keep separate backups.",
        )}
      </Text>
      <Text style={styles.body}>
        {tr(
          "OCR and manual tracking use a local database. If you choose link signing, your PDF and recipient are sent to the configured signing service for up to seven days. Its email provider receives the address and private link. Saving a changed PDF clears its OCR index. Autofill details are stored in device secure storage when you choose Remember. Backup exports encrypted Folder copies to the destination you choose. Copies already shared or backed up remain there after redaction, deletion or Vault locking.",
        )}
      </Text>
      <Text style={styles.body}>
        {tr(
          "External sharing sends a copy to the app you choose. In-app review sends up to 25,000 characters of extracted text to the configured review service only on request. Covered text may be included. Store purchases use RevenueCat to verify entitlements.",
        )}
      </Text>
      <Text style={styles.heading}>{tr("Open-source notices")}</Text>
      <Text style={styles.body}>
        {tr("Tesseract OCR and language data · Apache 2.0")}
      </Text>
      <Text selectable style={styles.meta}>
        {license.text}
      </Text>
    </Page>
  );
}
