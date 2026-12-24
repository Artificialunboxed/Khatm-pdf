import { tr } from "@/theme/locale";
import { Circle, CircleCheck } from "lucide-react-native";
import { useState, useEffect } from "react";
import { Text, Pressable, View, Alert } from "react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Page, usePaper } from "@/components/Paper";
import { Row, Action } from "@/components/Controls";
import {
  plans,
  offers,
  buy,
  restorePurchases,
  devPlans,
} from "@/engines/purchases";
import { useColors } from "@/theme/tokens";
import { useAppStore } from "@/store/useAppStore";

export default function Paywall() {
  const { feature } = useLocalSearchParams<{ feature?: string }>();
  const contextual = feature && ["Encrypted backup", "Sign & stamp", "Permanent redaction", "Signature requests", "PDF tools", "Vault · Pro"].includes(feature);
  const c = useColors();
  const styles = usePaper();
  const [packages, setPackages] = useState<Awaited<ReturnType<typeof offers>>>(
    [],
  );
  const [choice, setChoice] = useState(1);
  const { pro } = useAppStore();
  useEffect(() => {
    offers()
      .then((items) => {
        setPackages(items);
        const available = plans.findIndex(([id]) =>
          items.some((p) => p.product.identifier.split(":")[0] === id),
        );
        if (
          available >= 0 &&
          !items.some((p) => p.product.identifier.split(":")[0] === plans[1][0])
        )
          setChoice(available);
      })
      .catch(() => setPackages([]));
  }, []);
  const find = (i: number) =>
    packages.find((p) => p.product.identifier.split(":")[0] === plans[i][0]);
  const selected = find(choice);
  return (
    <Page>
      <Stack.Screen
        options={{
          title: contextual ? tr(feature) : tr("Khatm PDF Pro"),
          headerLeft: () => (
            <Pressable
              onPress={() => router.back()}
              accessibilityRole="button"
              hitSlop={14}
              accessibilityLabel={tr("Close")}
            >
              <Text style={styles.heading}>×</Text>
            </Pressable>
          ),
        }}
      />
      <Text style={styles.title}>
        {pro ? tr("Pro") : tr("Free forever · ₹0 / $0")}
      </Text>
      <Text style={styles.body}>
        {tr(
          "Free includes signing, stamping, conversion, Folder, merging and splitting. Save one signature and one stamp. A Pro promotion appears every 10 PDFs. No file cap.",
        )}
      </Text>
      <Text style={styles.body}>
        {tr(
          "Pro includes full editing, unlimited marks, batch signing up to 20 PDFs, QR codes, compression, passwords, Vault and AI. Includes 30 monthly online reviews when configured.",
        )}
      </Text>
      {plans.map(([id, title, price], i) => (
        <Pressable
          key={id}
          accessibilityRole="radio"
          disabled={!find(i) && !devPlans}
          accessibilityState={{ checked: choice === i, disabled: !find(i) && !devPlans }}
          onPress={() => setChoice(i)}
          style={[
            styles.card,
            i === choice && {
              borderColor: c.accent,
              backgroundColor: c.accentSoft,
            },
          ]}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Text style={styles.heading}>{tr(title)}</Text>
            {i === choice ? (
              <CircleCheck color={c.accent} size={20} />
            ) : (
              <Circle color={c.inkMuted} size={20} />
            )}
          </View>
          <Text style={styles.body}>
            {find(i)?.product.priceString
              ? find(i)?.product.priceString +
                " " +
                tr(["per month", "per year", "once"][i])
              : devPlans
                ? price
                : tr("Unavailable")}
          </Text>
        </Pressable>
      ))}
      <Text style={styles.body}>
        {tr(
          "Monthly and annual plans renew automatically until cancelled in store settings. Lifetime is a single purchase.",
        )}
      </Text>
      <Action
        primary
        disabled={!selected}
        label={
          selected
            ? "Continue · " + selected.product.priceString
            : "Store unavailable"
        }
        onPress={async () => {
          if (selected) {
            if (await buy(selected)) router.back();
          }
        }}
      />
      <Action
        label="Restore Purchases"
        onPress={async () =>
          Alert.alert(
            (await restorePurchases())
              ? "Access restored"
              : "No active plan found",
          )
        }
      />
      {devPlans && (
        <Row>
          <Action
            label={"Dev Pro · " + (pro ? "On" : "Off")}
            onPress={() =>
              useAppStore.setState({
                pro: !pro,
                team: false,
                workspace: undefined,
              })
            }
          />
        </Row>
      )}
      <View>
        <Row>
          <Action
            label="Privacy"
            onPress={() => router.push("/settings/privacy")}
          />
          <Action
            label="Terms"
            onPress={() => router.push("/settings/terms")}
          />
        </Row>
      </View>
    </Page>
  );
}
