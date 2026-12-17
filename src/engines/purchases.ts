import { Platform } from "react-native";
import Purchases, {
  type CustomerInfo,
  type PurchasesPackage,
} from "react-native-purchases";
import { useAppStore } from "@/store/useAppStore";

const key =
  Platform.OS === "ios"
    ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY
    : process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;
export const devPlans = !key && __DEV__;
export const plans = [
  ["vellum_pro_monthly", "Monthly", "$3.99 per month"],
  ["vellum_pro_annual", "Annual", "$24.99 per year"],
  ["vellum_pro_lifetime", "Lifetime", "$49.99 once"],
  ["vellum_team_annual_10", "Team · 10 seats", "₹1,999 / $49 per year"],
] as const;
function apply(info: CustomerInfo) {
  const active = info.entitlements.active;
  useAppStore.setState({
    ...(!active.pro && !active.team ? { ai: false } : {}),
    pro: !!(active.pro || active.team),
    team: !!active.team,
    ...(!active.team ? { workspace: undefined } : {}),
  });
}
let initialized = false;
export async function initialize() {
  if (!key) return;
  if (!initialized) {
    Purchases.configure({ apiKey: key });
    Purchases.addCustomerInfoUpdateListener(apply);
    initialized = true;
  }
  apply(await Purchases.getCustomerInfo());
}
export async function offers() {
  if (!key) return [];
  await initialize();
  return (await Purchases.getOfferings()).current?.availablePackages ?? [];
}
export async function buy(item: PurchasesPackage) {
  try {
    apply((await Purchases.purchasePackage(item)).customerInfo);
    if (!useAppStore.getState().pro)
      throw Error(
        "Purchase pending. Restore purchases after store confirmation.",
      );
    return true;
  } catch (e) {
    if (e && typeof e === "object" && "userCancelled" in e && e.userCancelled)
      return false;
    throw e;
  }
}
export async function restorePurchases() {
  if (!key) throw Error("Store access is unavailable in this build.");
  await initialize();
  apply(await Purchases.restorePurchases());
  return useAppStore.getState().pro;
}
