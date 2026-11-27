import { Logger } from "@nestjs/common";

type WsMessageData = string | Buffer | ArrayBuffer | Buffer[];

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

export function wsMessageParser(data: WsMessageData): { event: string; data: unknown } | void {
  try {
    const message = JSON.parse(toString(data), reviveBuffer) as { event: string; data: unknown };

    logger.verbose(`WebSocket message parsed (event=${message.event})`);

    return message;
  } catch (error) {
    logger.error("Failed to parse WebSocket message", error instanceof Error ? error.stack : String(error));
    throw error;
  }
}
