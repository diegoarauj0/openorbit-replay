import type { PipeTransform } from "@nestjs/common";
import { Injectable } from "@nestjs/common";
import { resolveRequestId } from "../utils/requestId.util.js";

@Injectable()
export class RequestIdPipe implements PipeTransform {
  public transform(value: unknown): unknown {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return value;
    }

    const prototype = Object.getPrototypeOf(value);

    if (prototype !== Object.prototype && prototype !== null) {
      return value;
    }

    (value as { requestId?: unknown }).requestId = resolveRequestId(value);

    return value;
  }
}
