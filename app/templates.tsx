import { useState } from "react";
import { Image, Text, View } from "react-native";
import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { printToFileAsync } from "expo-print";
import { File } from "expo-file-system";
import { Page, styles } from "@/components/Paper";
import { Action, Row, Field } from "@/components/Controls";
import { persist } from "@/db/files";
import { kinds, template, type Kind, type Details } from "@/engines/templates";
import { useAppStore } from "@/store/useAppStore";
export default function Templates() {
  const db = useSQLiteContext(),
    pro = useAppStore((s) => s.pro);
  const [logo, setLogo] = useState<string>();
  async function addLogo() {
    const picker = await import("expo-image-picker");
    const { manipulateAsync, SaveFormat } =
      await import("expo-image-manipulator");
    const selected = await picker.launchImageLibraryAsync({
      mediaTypes: ["images"],
    });
    if (selected.canceled) return;
    const asset = selected.assets[0];
    const { uri, base64 } = await manipulateAsync(
      asset.uri,
      [
        {
          resize: asset.width > asset.height ? { width: 480 } : { height: 480 },
        },
      ],
      { format: SaveFormat.PNG, base64: true },
    );
    setLogo(base64);
    const temporary = new File(uri);
    if (temporary.exists) temporary.delete();
  }
  const [kind, pick] = useState<Kind>("Invoice"),
    [form, set] = useState<Details>({
      company: "",
      client: "",
      contact: "",
      reference: "",
      body: "",
      terms: "",
      amount: "",
      date: new Date().toLocaleDateString(),
    });
  const labels = {
    company: "Business name",
    contact: "Address · email · phone",
    client: "Recipient",
    reference: "Reference",
    date: "Date",
    body:
      kind === "Contract"
        ? "Scope, obligations and payment"
        : kind === "Letterhead"
          ? "Letter"
          : "Items, quantities and rates",
    amount: "Total with currency",
    terms:
      kind === "Quotation"
        ? "Validity and terms"
        : kind === "Letterhead"
          ? "Closing"
          : "Terms and notes",
  };
  async function create() {
    if (!pro) return router.push("/paywall");
    const file = new File(
      (await printToFileAsync({ html: template(kind, form, logo) })).uri,
    );
    try {
      const doc = await persist(
        db,
        kind + " · " + form.client.slice(0, 60) + ".pdf",
        await file.bytes(),
        "template_copy",
        "TEMPLATE",
      );
      router.replace({ pathname: "/editor/[id]", params: { id: doc.id } });
    } finally {
      if (file.exists) file.delete();
    }
  }
  return (
    <Page>
      <Row>
        {kinds.map((k) => (
          <Action
            key={k}
            quiet={kind !== k}
            primary={kind === k}
            label={k}
            onPress={() => pick(k)}
          />
        ))}
      </Row>
      <Text style={styles.meta}>
        Fill in the details, then sign and stamp in the editor. Review all
        amounts and terms before sending.
      </Text>
      {logo && (
        <Image
          style={{ width: 150, height: 64 }}
          resizeMode="contain"
          source={{ uri: "data:image/png;base64," + logo }}
        />
      )}
      <Action
        label={logo ? "Remove logo" : "Add business logo"}
        onPress={logo ? () => setLogo(undefined) : addLogo}
      />
      {(Object.keys(labels) as (keyof Details)[])
        .filter(
          (k) => k !== "amount" || kind === "Invoice" || kind === "Quotation",
        )
        .map((k) => (
          <View key={k} style={{ gap: 5 }}>
            <Text style={styles.meta}>{labels[k]}</Text>
            <Field
              accessibilityLabel={labels[k]}
              value={form[k]}
              onChangeText={(v) => set({ ...form, [k]: v })}
              multiline={["body", "terms", "client"].includes(k)}
            />
          </View>
        ))}
      <Action
        primary
        label={pro ? "Create PDF" : "Create with Pro"}
        onPress={create}
      />
    </Page>
  );
}
