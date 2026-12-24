import test from "node:test";
import assert from "node:assert/strict";
import { missingSettings } from "./release-config.mjs";

test("release config validates platform keys, service URLs and store identity without echoing credentials", () => {
  const app = {
    extra: { eas: { projectId: "11111111-1111-1111-1111-111111111111" } },
    ios: { infoPlist: { UIFileSharingEnabled: false }, bundleIdentifier: "com.vellumpdf.app", appleTeamId: "ABCDEFGHIJ" },
    android: { allowBackup: false, package: "com.vellumpdf.app" },
  };
  const eas = { submit: { production: { ios: { ascAppId: "123456" } } } };
  const env = {
    EXPO_PUBLIC_REVENUECAT_IOS_KEY: "appl_example",
    EXPO_PUBLIC_REVENUECAT_ANDROID_KEY: "goog_example",
  };
  assert.deepEqual(missingSettings(app, eas, env), []);
  assert.equal(missingSettings(app, eas, {}).length, 2);
  assert.equal(missingSettings(app, eas, {...env, EXPO_PUBLIC_SCREENSHOT_BUILD: "1"}).length, 1);
  assert.equal(missingSettings(app, eas, {...env, EXPO_PUBLIC_REVENUECAT_IOS_KEY: "appl_fixture"}).length, 1);
  const invalid = missingSettings(app, eas, {
    ...env,
    EXPO_PUBLIC_REVENUECAT_ANDROID_KEY: "appl_private",
    EXPO_PUBLIC_AI_REVIEW_URL: "https://example.invalid/review?token=private",
    EXPO_PUBLIC_SIGNING_URL: "http://example.invalid",
  });
  assert.equal(invalid.length, 3);
  assert.ok(!invalid.join(" ").includes("private"));
});
