import { tr } from "@/theme/locale";
import { Link } from "expo-router";
import { Text } from "react-native";
import { Page, usePaper } from "@/components/Paper";
export default function Terms() {
  const styles = usePaper();
  return (
    <Page title="Terms">
      <Text style={styles.body}>
        {tr(
          "Use only signatures and documents you are authorized to use. Verify edits before sharing. Visual covers do not redact text. AI review is informational. Keep separate backups before enabling Vault.",
        )}
      </Text>
      <Text style={styles.body}>
        {tr(
          "Store subscriptions renew at the displayed interval until cancelled. Manage or cancel in your store account before renewal. Lifetime access is a one-time purchase.",
        )}
      </Text>
      <Link
        href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/"
        style={styles.label}
      >
        Apple standard license agreement
      </Link>
    </Page>
  );
}
