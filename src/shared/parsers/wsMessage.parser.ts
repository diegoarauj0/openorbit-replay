import { Logger } from "@nestjs/common";

type WsMessageData = string | Buffer | ArrayBuffer | Buffer[];

interface InterfaceWsMessage {
  event: string;
  data: unknown;
}

const logger = new Logger("WsMessageParser");

function reviveBuffer(_key: string, value: unknown): unknown {
  if (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    value.type === "Buffer" &&
    "data" in value &&
    Array.isArray(value.data)
  ) {
    return Buffer.from(value.data as number[]);
  }

  return value;
}

function toString(data: WsMessageData): string {
  if (Array.isArray(data)) {
    return Buffer.concat(data).toString("utf8");
  }

  if (data instanceof ArrayBuffer) {
    return Buffer.from(data).toString("utf8");
  }

  return data.toString();
}

export function wsMessageParser(data: WsMessageData): InterfaceWsMessage | void {
  let message: unknown;

  try {
    message = JSON.parse(toString(data), reviveBuffer);
  } catch {
    return;
  }

  if (
    typeof message !== "object" ||
    message === null ||
    Array.isArray(message) ||
    !("event" in message) ||
    typeof message.event !== "string" ||
    message.event.length === 0
  ) {
    return;
  }

  const parsed = message as { event: string; data?: unknown };

  logger.verbose(`WebSocket message parsed (event=${parsed.event})`);

  return { event: parsed.event, data: parsed.data };
}
