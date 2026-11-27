export type ByteLike = Uint8Array | ArrayBuffer | ArrayBufferView;

export function isByteLike(value: unknown): value is ByteLike {
  return value instanceof Uint8Array || value instanceof ArrayBuffer || ArrayBuffer.isView(value);
}

export function toUint8Array(value: ByteLike): Uint8Array {
  if (value instanceof ArrayBuffer) {
    return new Uint8Array(value);
  }

  return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
}

export function toHex(value: ByteLike): string {
  return Array.from(toUint8Array(value))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function fromHex(value: string): Uint8Array {
  if (!isHex(value)) {
    throw new Error("Invalid hexadecimal string.");
  }

  const bytes = new Uint8Array(value.length / 2);

  for (let i = 0; i < value.length; i += 2) {
    bytes[i / 2] = Number.parseInt(value.slice(i, i + 2), 16);
  }

  return bytes;
}

export function isHex(value: unknown): value is string {
  return typeof value === "string" && value.length % 2 === 0 && /^[0-9a-fA-F]*$/.test(value);
}

export function bytesToHexDeep(value: unknown): unknown {
  if (isByteLike(value)) {
    return toHex(value);
  }

  if (Array.isArray(value)) {
    return value.map((item) => bytesToHexDeep(item));
  }

  if (value !== null && typeof value === "object") {
    if (value instanceof Date) return value;

    const result: Record<string, unknown> = {};

    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      result[key] = bytesToHexDeep(entry);
    }

    return result;
  }

  return value;
}
