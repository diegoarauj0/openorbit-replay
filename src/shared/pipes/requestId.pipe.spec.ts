import { RequestIdPipe } from "./requestId.pipe.js";
import crypto from "node:crypto";
import { vi } from "vitest";

describe("RequestIdPipe", () => {
  const pipe = new RequestIdPipe();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("deve manter requestId válido em objeto plain", () => {
    expect(pipe.transform({ requestId: "req-1", value: 1 })).toEqual({ requestId: "req-1", value: 1 });
  });

  it("deve gerar requestId quando ausente em objeto plain", () => {
    vi.spyOn(crypto, "randomUUID").mockReturnValue(
      "00000000-0000-0000-0000-000000000001" as ReturnType<typeof crypto.randomUUID>,
    );

    expect(pipe.transform({ value: 1 })).toEqual({
      value: 1,
      requestId: "00000000-0000-0000-0000-000000000001",
    });
  });

  it("deve retornar valor sem alteração quando não for objeto plain", () => {
    class Payload {
      public requestId = "";
    }

    const payload = new Payload();

    expect(pipe.transform("texto")).toBe("texto");
    expect(pipe.transform([1, 2])).toEqual([1, 2]);
    expect(pipe.transform(null)).toBeNull();
    expect(pipe.transform(payload)).toBe(payload);
  });
});
