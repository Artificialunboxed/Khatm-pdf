import { PDF, P12Signer } from "@libpdf/core";
const decode = (raw) => Uint8Array.from(atob(raw), (x) => x.charCodeAt(0));
let input = "";
function post(data) {
  window.ReactNativeWebView.postMessage(JSON.stringify(data));
}
window.receive = async (chunk) => {
  if (chunk !== null) {
    input += chunk;
    return;
  }
  try {
    const { pdf, key, password } = JSON.parse(input);
    input = "";
    const doc = await PDF.load(decode(pdf));
    let bytes;
    if (key) {
      const signer = await P12Signer.create(decode(key), password);
      const signed = await doc.sign({
        signer,
        level: "B-B",
        reason: "Document approval",
      });
      bytes = signed.bytes;
    } else {
      doc.setProtection({ userPassword: password, algorithm: "AES-256" });
      bytes = await doc.save();
      const check = await PDF.load(bytes, { credentials: password });
      if (!check.isEncrypted) throw Error("Encryption failed");
    }
    for (let i = 0; i < bytes.length; i += 45000)
      post({
        part: btoa(String.fromCharCode(...bytes.subarray(i, i + 45000))),
      });
    post({ done: true });
  } catch {
    post({ error: true });
  }
};
