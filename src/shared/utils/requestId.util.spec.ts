import { resolveRequestId } from "./requestId.util.js";
import crypto from "node:crypto";
import { vi } from "vitest";

describe("requestId.util", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("deve retornar requestId quando o valor for válido", () => {
    expect(resolveRequestId({ requestId: "req-1" })).toBe("req-1");
  });

  it("deve gerar um UUID quando requestId não existir ou for inválido", () => {
    vi.spyOn(crypto, "randomUUID").mockReturnValue(
      "00000000-0000-0000-0000-000000000001" as ReturnType<typeof crypto.randomUUID>,
    );

    expect(resolveRequestId({})).toBe("00000000-0000-0000-0000-000000000001");
    expect(resolveRequestId({ requestId: "" })).toBe("00000000-0000-0000-0000-000000000001");
    expect(resolveRequestId(null)).toBe("00000000-0000-0000-0000-000000000001");
    expect(resolveRequestId("req-1")).toBe("00000000-0000-0000-0000-000000000001");
  });
});
