const free =
  "gmail.com googlemail.com hotmail.com outlook.com live.com msn.com yahoo.com yahoo.co.in icloud.com me.com aol.com proton.me protonmail.com zoho.com rediffmail.com yandex.com gmx.com".split(
    " ",
  );
export function validateDomain(value: string) {
  const domain = value.trim().toLowerCase();
  if (
    domain.length > 253 ||
    !/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain) ||
    free.some((host) => host === domain || domain.endsWith("." + host))
  )
    throw Error("Enter a business domain, such as company.com.");
  return domain;
}
export function validateLogin(
  value: string,
  user: string,
  password: string,
  seats: number,
  existing = false,
) {
  const domain = validateDomain(value);
  if (!/^[a-zA-Z0-9._]{3,32}$/.test(user) || password.length < 8)
    throw Error(
      "Use 3–32 letters, digits, dots or underscores for the ID and at least 8 characters for the password.",
    );
  if (!existing && seats >= 10) throw Error("All 10 seats are assigned.");
  return domain + "." + user.toLowerCase();
}
