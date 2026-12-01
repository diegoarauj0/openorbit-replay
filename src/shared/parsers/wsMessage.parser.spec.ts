import { Logger } from "@nestjs/common";
import { wsMessageParser } from "./wsMessage.parser.js";
import { vi } from "vitest";

describe("wsMessageParser", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(Logger.prototype, "verbose").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("deve fazer parse de mensagem JSON válida", () => {
    expect(wsMessageParser(JSON.stringify({ event: "ping", data: { ok: true } }))).toEqual({
      event: "ping",
      data: { ok: true },
    });
  });

  it("deve aceitar Buffer, ArrayBuffer e Buffer[]", () => {
    const payload = JSON.stringify({ event: "ping", data: 1 });

    expect(wsMessageParser(Buffer.from(payload))).toEqual({ event: "ping", data: 1 });
    expect(wsMessageParser(new Uint8Array(Buffer.from(payload)).buffer)).toEqual({ event: "ping", data: 1 });
    expect(wsMessageParser([Buffer.from("{\"event\":\"ping\""), Buffer.from(",\"data\":1}")])).toEqual({
      event: "ping",
      data: 1,
    });
  });

  it("deve reviver objetos Buffer serializados", () => {
    const payload = JSON.stringify({
      event: "send",
      data: { content: { type: "Buffer", data: [1, 2, 3] } },
    });

    expect(wsMessageParser(payload)).toEqual({
      event: "send",
      data: { content: Buffer.from([1, 2, 3]) },
    });
  });

  it("deve retornar undefined para mensagens inválidas", () => {
    expect(wsMessageParser("not-json")).toBeUndefined();
    expect(wsMessageParser(JSON.stringify({ data: 1 }))).toBeUndefined();
    expect(wsMessageParser(JSON.stringify({ event: "", data: 1 }))).toBeUndefined();
    expect(wsMessageParser(JSON.stringify(["event"]))).toBeUndefined();
    expect(wsMessageParser(JSON.stringify(null))).toBeUndefined();
  });

  it("deve retornar data undefined quando data não for informada", () => {
    expect(wsMessageParser(JSON.stringify({ event: "ping" }))).toEqual({
      event: "ping",
      data: undefined,
    });
  });
});
