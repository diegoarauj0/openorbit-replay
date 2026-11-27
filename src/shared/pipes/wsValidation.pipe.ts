import { Injectable, ValidationPipe } from "@nestjs/common";
import { WsException } from "@nestjs/websockets";
import type { ValidationError } from "class-validator";

@Injectable()
export class WsValidationPipe extends ValidationPipe {
  constructor() {
    super({
      transform: true,
      exceptionFactory: (errors: ValidationError[]) =>
        new WsException({
          type: "VALIDATION_ERROR",
          message: "Invalid WebSocket payload.",
          details: errors.map((error) => ({
            property: error.property,
            constraints: Object.values(error.constraints ?? {}),
          })),
        }),
    });
  }
}
