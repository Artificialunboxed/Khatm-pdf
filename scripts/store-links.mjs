import qr from "qrcode-generator";
const stores = [
  ["APP_STORE_URL", "apps.apple.com", "App Store"],
  ["PLAY_STORE_URL", "play.google.com", "Google Play"],
];
for (const [key, host, label] of stores) {
  if (!process.env[key]) continue;
  const url = new URL(process.env[key]);
  if (url.origin !== "https://" + host || url.username || url.password)
    throw Error("Invalid store link");
  const code = qr(0, "M");
  code.addData(url.href);
  code.make();
  process.stdout.write(
    '<a href="' +
      url.href.replaceAll("&", "&amp;") +
      '">' +
      code.createSvgTag(3, 12) +
      "<br>" +
      label +
      " ↗</a>",
  );
}
