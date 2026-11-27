import type { ArgumentsHost } from "@nestjs/common";
import { Logger } from "@nestjs/common";
import { WsException } from "@nestjs/websockets";
import { WebSocket } from "ws";
import { WsExceptionFilter } from "./wsException.filter.js";

function createHost(client: WebSocket, data: unknown = { requestId: "request-1" }): ArgumentsHost {
  return {
    switchToWs: () => ({ getClient: () => client, getData: () => data }),
  } as unknown as ArgumentsHost;
}

describe("WsExceptionFilter", () => {
  const filter = new WsExceptionFilter();

  let send: ReturnType<typeof vi.fn>;
  let client: WebSocket;

  beforeEach(() => {
    vi.spyOn(Logger.prototype, "error").mockImplementation(() => {});

    send = vi.fn();
    client = { readyState: WebSocket.OPEN, send } as unknown as WebSocket;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("responde WsException com o payload padronizado", () => {
    const exception = new WsException({
      type: "INVALID_CONNECTION",
      message: "Invalid connection.",
    });

    filter.catch(exception, createHost(client));

    expect(send).toHaveBeenCalledWith(
      JSON.stringify({
        event: "exception",
        data: {
          requestId: "request-1",
          type: "INVALID_CONNECTION",
          message: "Invalid connection.",
          details: null,
        },
      }),
    );
  });

  it("preserva os detalhes de erro de validação", () => {
    const details = [{ property: "requestId", constraints: ["should not be empty"] }];
    const exception = new WsException({
      type: "VALIDATION_ERROR",
      message: "Invalid WebSocket payload.",
      details,
    });

    filter.catch(exception, createHost(client));

    expect(send).toHaveBeenCalledWith(
      JSON.stringify({
        event: "exception",
        data: {
          requestId: "request-1",
          type: "VALIDATION_ERROR",
          message: "Invalid WebSocket payload.",
          details,
        },
      }),
    );
  });

  it("responde erro não previsto sem expor detalhes internos", () => {
    filter.catch(new Error("internal secret"), createHost(client));

    expect(send).toHaveBeenCalledWith(
      JSON.stringify({
        event: "exception",
        data: {
          requestId: "request-1",
          type: "INTERNAL_ERROR",
          message: "Internal server error.",
          details: null,
        },
      }),
    );
    expect(JSON.stringify(send.mock.calls)).not.toContain("internal secret");
  });

  it("não tenta responder quando o socket não está aberto", () => {
    const closedClient = { readyState: WebSocket.CLOSED, send } as unknown as WebSocket;

    filter.catch(new Error("internal secret"), createHost(closedClient));

    expect(send).not.toHaveBeenCalled();
  });
});
