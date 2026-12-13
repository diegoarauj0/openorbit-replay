import type { ArgumentsHost, WsExceptionFilter as InterfaceWsExceptionFilter } from "@nestjs/common";
import { resolveRequestId } from "../utils/requestId.util.js";
import { Catch, Injectable, Logger } from "@nestjs/common";
import { formatErrorForLog } from "../utils/error.util.js";
import { ThrottlerException } from "@nestjs/throttler";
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
    this.logger.verbose(exception);

    const wsHost = host.switchToWs();
    const client = wsHost.getClient<WebSocket>();

    if (!client || client.readyState !== WebSocket.OPEN) return;

    const requestId = resolveRequestId(wsHost.getData());
    const payload = this.toPayload(exception, requestId);

    try {
      client.send(JSON.stringify({ event: "push.exception", data: payload }));
    } catch (error) {
      this.logger.error("Failed to send WebSocket exception response", formatErrorForLog(error));
    }
  }

  private toPayload(exception: unknown, requestId: string): InterfaceExceptionPayload {
    if (exception instanceof ThrottlerException) {
      return {
        requestId,
        type: "RATE_LIMIT_EXCEEDED",
        message: "Too many requests. Please try again later.",
        details: null,
      };
    }

    if (!(exception instanceof WsException)) {
      return this.toInternalError(exception, requestId);
    }

    const error = exception.getError();

    if (typeof error === "string") {
      return {
        requestId,
        type: "WS_EXCEPTION",
        message: error,
        details: null,
      };
    }

    if (!this.isExceptionObject(error)) {
      return this.toInternalError(exception, requestId);
    }

    return {
      requestId,
      type: typeof error.type === "string" ? error.type : "WS_EXCEPTION",
      message: typeof error.message === "string" ? error.message : "WebSocket request failed.",
      details: error.details ?? null,
    };
  }

  private isExceptionObject(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value) && !(value instanceof Error);
  }

  private toInternalError(exception: unknown, requestId: string): InterfaceExceptionPayload {
    this.logger.error("Unhandled WebSocket exception", formatErrorForLog(exception));

    return { requestId, ...INTERNAL_ERROR_DETAILS };
  }
}
