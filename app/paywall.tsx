import { Circle, CircleCheck } from "lucide-react-native";
import { useState, useEffect } from "react";
import { Text, Pressable, View, Alert } from "react-native";
import { router, Stack } from "expo-router";
import { Page, styles } from "@/components/Paper";
import { Row, Action } from "@/components/Controls";
import {
  plans,
  offers,
  buy,
  restorePurchases,
  devPlans,
} from "@/engines/purchases";
import { colors as c } from "@/theme/tokens";
import { useAppStore } from "@/store/useAppStore";

export default function Paywall() {
  const [packages, setPackages] = useState<Awaited<ReturnType<typeof offers>>>(
    [],
  );
  const [choice, setChoice] = useState(1);
  const { team, pro } = useAppStore();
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
          title: "Khatm PDF Pro",
          headerLeft: () => (
            <Pressable
              onPress={() => router.back()}
              hitSlop={14}
              accessibilityLabel="Close"
            >
              <Text style={styles.heading}>×</Text>
            </Pressable>
          ),
        }}
      />
      <Text style={styles.title}>
        {team ? "Team" : pro ? "Pro" : "Free forever · ₹0 / $0"}
      </Text>
      <Text style={styles.body}>
        Offline-first. Zero ads. Cancel anytime — no surprise charges.
      </Text>
      <Text style={styles.body}>
        Free includes single-file editing, signing, sharing, photo conversion,
        one Vault item and external AI handoff.
      </Text>
      <Text style={styles.body}>
        Pro adds batches of 20, ink presets, templates, unlimited Vault and
        auto-wipe, two-way conversion, history export and 30 in-app reviews per
        month with a configured service. Team adds workspace login for ten
        seats.
      </Text>
      {plans.map(([id, title, price], i) => (
        <Pressable
          key={id}
          accessibilityRole="radio"
          accessibilityState={{ checked: choice === i }}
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
            <Text style={styles.heading}>{title}</Text>
            {i === choice ? (
              <CircleCheck color={c.accent} size={20} />
            ) : (
              <Circle color={c.inkMuted} size={20} />
            )}
          </View>
          <Text style={styles.body}>
            {find(i)?.product.priceString
              ? find(i)?.product.priceString +
                [" per month", " per year", " once", " per year"][i]
              : devPlans
                ? price
                : "Unavailable"}
          </Text>
        </Pressable>
      ))}
      <Text style={styles.body}>
        Monthly and annual plans renew automatically until cancelled in store
        settings. Lifetime is a single purchase.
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
          <Action
            label="Dev Team"
            onPress={() => useAppStore.setState({ pro: true, team: true })}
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
