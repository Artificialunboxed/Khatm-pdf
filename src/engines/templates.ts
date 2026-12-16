export const kinds = [
  "Invoice",
  "Quotation",
  "Contract",
  "Letterhead",
] as const;
export type Kind = (typeof kinds)[number];
export type Details = {
  company: string;
  contact: string;
  client: string;
  reference: string;
  date: string;
  body: string;
  amount: string;
  terms: string;
};
const escape = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export function template(kind: Kind, details: Details, logo?: string) {
  const { company, contact, client, reference, date, body, amount, terms } =
    Object.fromEntries(
      Object.entries(details).map(([k, v]) => [k, escape(v.trim())]),
    );
  const commercial = kind === "Invoice" || kind === "Quotation";
  if (!company || !client || !body || (commercial && !amount))
    throw Error(
      "Complete the business, recipient, details and applicable total.",
    );
  return `<!doctype html><html><head><meta charset="utf-8"><style>
 @page{margin:48px}body{font:15px/1.6 sans-serif;color:#171715;overflow-wrap:anywhere}
 h1{font:36px Georgia,serif;color:#1e40af;margin:0}p{white-space:pre-wrap}
 header{border-bottom:2px solid #1e40af;padding-bottom:22px}
 h2{font:32px Georgia,serif}small{color:#64625b;letter-spacing:2px}
 section{margin:30px 0}footer{margin-top:85px;border-top:1px solid #64625b;break-inside:avoid}
 strong{display:block;background:#f2f0eb;padding:16px;font-size:20px}
 </style></head><body dir="auto"><header>${logo && /^[A-Za-z0-9+/]+=*$/.test(logo) ? `<img alt="" style="max-height:66px;max-width:160px;float:right" src="data:image/png;base64,${logo}">` : ""}<h1>${company}</h1>${contact}</header>
 <h2>${kind === "Letterhead" ? "" : kind}</h2><small>${[date, reference].filter(Boolean).join(" · ")}</small>
 <section><small>${kind === "Invoice" ? "BILL TO" : "TO"}</small><p>${client}</p></section>
 <p>${body}</p>${commercial ? "<strong>Total · " + amount + "</strong>" : ""}
 <p>${terms}</p><footer>Authorized signature · Date</footer>
 ${kind === "Contract" ? "<footer>Other party · Date</footer>" : ""}</body></html>`;
}
