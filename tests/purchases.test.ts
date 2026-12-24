import type { PurchasesPackage } from "react-native-purchases";
import { useAppStore } from "@/store/useAppStore";
const info = (active: Record<string, object>) => ({ entitlements: { active } });
const mockSDK = {
  configure: jest.fn(),
  addCustomerInfoUpdateListener: jest.fn(),
  getCustomerInfo: jest.fn(async () => info({})),
  restorePurchases: jest.fn(async () => info({ pro: {} })),
  purchasePackage: jest.fn(),
  getOfferings: jest.fn(async () => ({
    current: { availablePackages: [{ identifier: "annual" }] },
  })),
};
jest.mock("react-native-purchases", () => ({
  __esModule: true,
  default: mockSDK,
}));
test("RevenueCat restores active access, handles cancellation and drops expired team access", async () => {
  process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY = "appl_fixture";
  process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY = "goog_fixture";
  const api = jest.requireActual<typeof import("@/engines/purchases")>(
    "@/engines/purchases",
  );
  expect(await api.offers()).toHaveLength(1);
  expect(await api.restorePurchases()).toBe(true);
  expect(mockSDK.configure).toHaveBeenCalledTimes(1);
  mockSDK.purchasePackage.mockRejectedValueOnce({ userCancelled: true });
  expect(await api.buy({} as PurchasesPackage)).toBe(false);
  mockSDK.purchasePackage.mockResolvedValueOnce({
    customerInfo: info({ team: {} }),
  });
  expect(await api.buy({} as PurchasesPackage)).toBe(true);
  expect(useAppStore.getState().team).toBe(true);
  mockSDK.addCustomerInfoUpdateListener.mock.calls[0][0](info({}));
  expect(useAppStore.getState()).toMatchObject({ team: false, pro: false });
});

test("US prices retain the three legacy store product IDs", () => {
  const { plans } = jest.requireActual<typeof import("@/engines/purchases")>(
    "@/engines/purchases",
  );
  expect(plans).toEqual([
    ["vellum_pro_monthly", "Monthly", "$4.99 per month"],
    ["vellum_pro_annual", "Annual", "$24.99 per year"],
    ["vellum_pro_lifetime", "Lifetime", "$59.99 once"],
  ]);
});
