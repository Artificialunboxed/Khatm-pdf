// Run inside the chosen build environment. Never print values from that environment.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export function missingSettings(app, eas, env) {
  const issues = [];
  function requireSetting(ok, label) {
    if (!ok) issues.push(label);
  }
  requireSetting(app.android?.package === "com.vellumpdf.app", "Android package");
  requireSetting(app.ios?.bundleIdentifier === "com.vellumpdf.app", "Apple bundle ID");
  requireSetting(/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(app.extra?.eas?.projectId ?? ""), "Expo project ID");
  requireSetting(/^[A-Z0-9]{10}$/.test(app.ios?.appleTeamId ?? ""), "Apple team ID");
  requireSetting(/^[1-9]\d+$/.test(eas.submit?.production?.ios?.ascAppId ?? ""), "App Store Connect numeric ID");
  requireSetting(app.android?.allowBackup === false, "Disable Android backup");
  requireSetting(app.ios?.infoPlist?.UIFileSharingEnabled === false, "Disable iOS file sharing");
  requireSetting(env.EXPO_PUBLIC_SCREENSHOT_BUILD !== "1", "Disable screenshot fixtures");
  for (const [platform, prefix] of [["IOS", "appl_"], ["ANDROID", "goog_"]]) {
    const key = env["EXPO_PUBLIC_REVENUECAT_" + platform + "_KEY"] ?? "";
    requireSetting(key.startsWith(prefix) && /^[a-zA-Z0-9]+$/.test(key.slice(prefix.length)) && !key.endsWith("_fixture"), platform + " RevenueCat public SDK key");
  }
  for (const name of ["AI_REVIEW", "SIGNING", "TEAM"]) {
    const value = env["EXPO_PUBLIC_" + name + "_URL"];
    if (!value) continue;
    try {
      const url = new URL(value);
      requireSetting(url.protocol === "https:" && !url.username && !url.password &&
        !url.search && !url.hash && (name === "AI_REVIEW"
          ? /^https:\/\/[a-z0-9.-]+(?::[0-9]+)?(?:\/[a-z0-9._~/-]*)?$/i.test(value)
          : /^https:\/\/[a-z0-9.-]+$/i.test(value)),
        name + " HTTPS endpoint");
    } catch {
      issues.push(name + " HTTPS endpoint");
    }
  }
  return issues;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const load = name => JSON.parse(readFileSync(new URL("../" + name, import.meta.url), "utf8"));
  const issues = missingSettings(load("app.json").expo, load("eas.json"), process.env);
  for (const issue of issues) console.error("Missing or invalid · " + issue);
  if (issues.length) process.exitCode = 1;
  else console.log("Static checks passed. Verify live accounts, signatures and purchases separately.");
}
