import { ConnectionService } from "../../connections/services/connection.service.js";
import { IS_OPTIONAL_AUTH } from "../decorators/isOptionalAuth.decorator.js";
import { ConnectionStatusEnum } from "../../connections/types/connection.type.js";
import { CanActivate, ExecutionContext, Injectable, Logger } from "@nestjs/common";
import { Reflector } from "@nestjs/core";

@Injectable()
export class AuthGuard implements CanActivate {
  private readonly logger = new Logger(AuthGuard.name);

  constructor(
    private readonly connectionService: ConnectionService,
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

    const connection = this.connectionService.findConnectionByClient(client);

    if (connection === null || connection.status !== ConnectionStatusEnum.AUTHENTICATED) {
      this.logger.warn(
        `Rejected unauthenticated event (handler=${context.getHandler().name}, status=${connection?.status ?? "unknown"})`,
      );
      return false;
    }

    return true;
  }
}
