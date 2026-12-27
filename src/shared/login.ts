const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;

/** Whether GitHub would allow this user name. */
export function isValidLogin(s: string): boolean {
  return LOGIN.test(s);
}

/** A comma-separated list of user names from the environment; null when it is empty, meaning everyone. */
export function namesFromEnv(value: string | undefined): string[] | null {
  const names = (value ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return names.length ? names : null;
}
