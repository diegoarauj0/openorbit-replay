import { Injectable, ValidationPipe } from "@nestjs/common";
import type { ValidationError } from "class-validator";
import { ValidationException } from "../exceptions/validation.exception.js";

@Injectable()
export class WsValidationPipe extends ValidationPipe {
  constructor() {
    super({
      transform: true,
      exceptionFactory: (errors: ValidationError[]) =>
        new ValidationException(
          errors.map((error) => ({
            property: error.property,
            constraints: Object.values(error.constraints ?? {}),
          })),
        ),
    });
  }
}
