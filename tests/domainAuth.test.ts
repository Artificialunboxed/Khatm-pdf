import { validateDomain, validateLogin } from "@/utils/domainAuth";
test.each(
  "gmail.com googlemail.com hotmail.com outlook.com live.com msn.com yahoo.com yahoo.co.in icloud.com me.com aol.com proton.me protonmail.com zoho.com rediffmail.com yandex.com gmx.com sub.GMAIL.com a..com localhost -a.net bad-.co".split(
    " ",
  ),
)("rejects %s", (domain) => expect(() => validateDomain(domain)).toThrow());
test("corporate domain and seat cap", () => {
  expect(validateDomain(" ACME-Labs.co.uk ")).toBe("acme-labs.co.uk");
  const valid = (count: number, existing = false) =>
    validateLogin("acme.org", "staff.1", "abc12345", count, existing);
  expect(valid(9)).toBeTruthy();
  expect(() => valid(10)).toThrow(/10/);
  expect(valid(10, true)).toBeTruthy();
  expect(() => validateLogin("acme.org", "a#b", "password", 0)).toThrow();
  expect(() => validateLogin("acme.org", "abc", "short", 0)).toThrow();
});
