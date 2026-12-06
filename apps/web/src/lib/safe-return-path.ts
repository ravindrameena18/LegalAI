const AUTH_PATHS = ["/login", "/register"];

export function resolveSafeReturnPath(value: string | null, origin: string): string {
  if (!value?.startsWith("/")) return "/dashboard";

  try {
    const base = new URL(origin);
    const target = new URL(value, base);
    if (target.origin !== base.origin || target.username || target.password) {
      return "/dashboard";
    }

    if (AUTH_PATHS.some((path) => target.pathname === path || target.pathname.startsWith(`${path}/`))) {
      return "/dashboard";
    }

    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return "/dashboard";
  }
}
