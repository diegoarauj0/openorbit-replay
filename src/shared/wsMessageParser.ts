type WsMessageData = string | Buffer | ArrayBuffer | Buffer[];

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
  return JSON.parse(toString(data), reviveBuffer) as { event: string; data: unknown };
}
