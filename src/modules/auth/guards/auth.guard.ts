import { PeerService } from "../../peers/services/peer.service.js";
import { IS_OPTIONAL_AUTH } from "../decorators/isOptionalAuth.decorator.js";
import { PeerStatusEnum } from "../../peers/types/peer.type.js";
import { CanActivate, ExecutionContext, Injectable, Logger } from "@nestjs/common";
import { Reflector } from "@nestjs/core";

@Injectable()
export class AuthGuard implements CanActivate {
  private readonly logger = new Logger(AuthGuard.name);

  constructor(
    private readonly peerService: PeerService,
    private readonly reflector: Reflector,
  ) {}

  public canActivate(context: ExecutionContext): boolean {
    const client = context.switchToWs().getClient();

    const isOptionalAuth = this.reflector.getAllAndOverride<boolean | undefined>(IS_OPTIONAL_AUTH, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isOptionalAuth) {
      this.logger.verbose(`Skipping authentication check (handler=${context.getHandler().name})`);
      return true;
    }

    const peer = this.peerService.findPeerByClient(client);

    if (peer === null || peer.status !== PeerStatusEnum.AUTHENTICATED) {
      this.logger.warn(
        `Rejected unauthenticated event (handler=${context.getHandler().name}, status=${peer?.status ?? "unknown"})`,
      );
      return false;
    }

    return true;
  }
}
