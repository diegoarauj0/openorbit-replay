import { ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import {
  InjectThrottlerOptions,
  InjectThrottlerStorage,
  ThrottlerGuard,
  type ThrottlerLimitDetail,
  type ThrottlerModuleOptions,
  type ThrottlerStorage,
} from "@nestjs/throttler";
import { WsException } from "@nestjs/websockets";
import { getWsClientIp, getWsUpgradeRequest } from "../utils/wsCors.util.js";

@Injectable()
export class WsThrottlerGuard extends ThrottlerGuard {
  constructor(
    @InjectThrottlerOptions() protected readonly options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() protected readonly storageService: ThrottlerStorage,
    protected readonly reflector: Reflector,
  ) {
    super(options, storageService, reflector);
  }

  protected override getRequestResponse(context: ExecutionContext): {
    req: Record<string, any>;
    res: Record<string, any>;
  } {
    if (context.getType() !== "ws") {
      return super.getRequestResponse(context);
    }

    const client = context.switchToWs().getClient<object>();
    const request = getWsUpgradeRequest(client);

    return {
      req: {
        headers: request?.headers ?? {},
        ip: getWsClientIp(client),
      },
      res: {},
    };
  }

  protected override async throwThrottlingException(
    _context: ExecutionContext,
    throttlerLimitDetail: ThrottlerLimitDetail,
  ): Promise<void> {
    throw new WsException({
      type: "RATE_LIMIT_EXCEEDED",
      message: "Too many requests. Please try again later.",
      details: {
        limit: throttlerLimitDetail.limit,
        ttl: throttlerLimitDetail.ttl,
        totalHits: throttlerLimitDetail.totalHits,
        timeToExpire: throttlerLimitDetail.timeToExpire,
        timeToBlockExpire: throttlerLimitDetail.timeToBlockExpire,
      },
    });
  }
}
