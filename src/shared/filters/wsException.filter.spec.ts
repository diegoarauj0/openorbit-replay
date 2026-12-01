import { WsExceptionFilter } from "./wsException.filter.js";
import { ArgumentsHost, Logger } from "@nestjs/common";
import { WsException } from "@nestjs/websockets";
import { InvalidPeerException } from "../exceptions/invalidPeer.exception.js";
import { vi } from "vitest";
import { WebSocket } from "ws";

describe("WsExceptionFilter", () => {
  const createHost = (client: unknown, data: unknown = { requestId: "req-1" }): ArgumentsHost =>
    ({
      switchToWs: () => ({
        getClient: () => client,
        getData: () => data,
      }),
    }) as unknown as ArgumentsHost;

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(Logger.prototype, "log").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "debug").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "verbose").mockImplementation(() => undefined);
    Logger.overrideLogger(false);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("deve ignorar quando o client não estiver aberto", () => {
    const filter = new WsExceptionFilter();
    const client = { readyState: WebSocket.CLOSED, send: vi.fn() };

    filter.catch(new WsException("boom"), createHost(client));

    expect(client.send).not.toHaveBeenCalled();
  });

  it("deve enviar payload formatado para WsException com objeto", () => {
    const filter = new WsExceptionFilter();
    const client = { readyState: WebSocket.OPEN, send: vi.fn() };

    filter.catch(
      new InvalidPeerException(),
      createHost(client),
    );

    expect(client.send).toHaveBeenCalledWith(
      JSON.stringify({
        event: "exception",
        data: {
          requestId: "req-1",
          type: InvalidPeerException.type,
          message: InvalidPeerException.message,
          details: null,
        },
      }),
    );
  });

  it("deve enviar payload para WsException com string", () => {
    const filter = new WsExceptionFilter();
    const client = { readyState: WebSocket.OPEN, send: vi.fn() };

    filter.catch(new WsException("Bad request"), createHost(client));

    expect(client.send).toHaveBeenCalledWith(
      JSON.stringify({
        event: "exception",
        data: {
          requestId: "req-1",
          type: "WS_EXCEPTION",
          message: "Bad request",
          details: null,
        },
      }),
    );
  });

  it("deve converter exceções não tratadas em INTERNAL_ERROR", () => {
    const filter = new WsExceptionFilter();
    const client = { readyState: WebSocket.OPEN, send: vi.fn() };

    filter.catch(new Error("boom"), createHost(client, {}));

    const [payload] = client.send.mock.calls[0];
    const parsed = JSON.parse(payload as string);

    expect(parsed).toEqual({
      event: "exception",
      data: {
        requestId: expect.any(String),
        type: "INTERNAL_ERROR",
        message: "Internal server error.",
        details: null,
      },
    });
  });

  it("deve registrar erro quando falhar ao enviar resposta", () => {
    const filter = new WsExceptionFilter();
    const client = {
      readyState: WebSocket.OPEN,
      send: vi.fn(() => {
        throw new Error("send failed");
      }),
    };
    const loggerSpy = vi.spyOn(Logger.prototype, "error");

    filter.catch(new WsException("boom"), createHost(client));

    expect(loggerSpy).toHaveBeenCalled();
  });
});
