import type { IncomingMessage } from "node:http";
import { env } from "../../config/env.js";

const upgradeRequests = new WeakMap<object, IncomingMessage>();

export function setWsUpgradeRequest(client: object, request: IncomingMessage): void {
  upgradeRequests.set(client, request);
}

export function getWsUpgradeRequest(client: object): IncomingMessage | undefined {
  return upgradeRequests.get(client);
}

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

export function getWsClientIp(client: object): string {
  const request = getWsUpgradeRequest(client);

  if (env.trustProxy) {
    const forwarded = request?.headers["x-forwarded-for"];
    const forwardedValue = Array.isArray(forwarded) ? forwarded[0] : forwarded;

    if (typeof forwardedValue === "string" && forwardedValue.trim().length > 0) {
      return forwardedValue.split(",")[0].trim();
    }

    const realIp = request?.headers["x-real-ip"];
    const realIpValue = Array.isArray(realIp) ? realIp[0] : realIp;

    if (typeof realIpValue === "string" && realIpValue.trim().length > 0) {
      return realIpValue.trim();
    }
  }

  const socket = (client as { _socket?: { remoteAddress?: string } })._socket;
  return socket?.remoteAddress ?? "unknown";
}
