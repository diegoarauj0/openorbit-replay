import { env } from "../../config/env.js";

export function isWsOriginAllowed(origin: string | undefined): boolean {
  const { origins } = env.cors;

  if (origins === "*") {
    return true;
  }

  if (!origin) {
    return false;
  }

  return origins.includes(origin);
}
