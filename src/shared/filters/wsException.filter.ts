import type { ArgumentsHost, WsExceptionFilter as InterfaceWsExceptionFilter } from "@nestjs/common";
import { Catch, Injectable, Logger } from "@nestjs/common";
import { formatErrorForLog } from "../utils/error.util.js";
import { resolveRequestId } from "../utils/requestId.util.js";
import { WsException } from "@nestjs/websockets";
import { WebSocket } from "ws";

interface InterfaceExceptionPayload {
  requestId: string;
  type: string;
  message: string;
  details: unknown;
}

const INTERNAL_ERROR_DETAILS = {
  type: "INTERNAL_ERROR",
  message: "Internal server error.",
  details: null,
};

@Catch()
@Injectable()
export class WsExceptionFilter implements InterfaceWsExceptionFilter<unknown> {
  private readonly logger = new Logger(WsExceptionFilter.name);

  public catch(exception: unknown, host: ArgumentsHost): void {
    const wsHost = host.switchToWs();
    const client = wsHost.getClient<WebSocket>();

    if (!client || client.readyState !== WebSocket.OPEN) return;

    const requestId = resolveRequestId(wsHost.getData());
    const payload = this.toPayload(exception, requestId);

    try {
      client.send(JSON.stringify({ event: "exception", data: payload }));
    } catch (error) {
      this.logger.error("Failed to send WebSocket exception response", formatErrorForLog(error));
    }
  }

  private toPayload(exception: unknown, requestId: string): InterfaceExceptionPayload {
    if (exception instanceof WsException) {
      const error = exception.getError();

      if (typeof error === "string") {
        return {
          requestId,
          type: "WS_EXCEPTION",
          message: error,
          details: null,
        };
      }

      const isValidObject =
        typeof error === "object" && error !== null && !Array.isArray(error) && !(error instanceof Error);

      if (isValidObject) {
        const type = "type" in error && typeof error.type === "string" ? error.type : "WS_EXCEPTION";

        const message =
          "message" in error && typeof error.message === "string" ? error.message : "WebSocket request failed.";

        const details = "details" in error ? (error.details ?? null) : null;

        return { requestId, type, message, details };
      }
    }

    this.logger.error("Unhandled WebSocket exception", formatErrorForLog(exception));

    return { requestId, ...INTERNAL_ERROR_DETAILS };
  }
}
