import { ConnectionService } from "../../connections/services/connection.service.js";
import { IS_OPTIONAL_AUTH } from "../decorators/isOptionalAuth.decorator.js";
import { ConnectionStatusEnum } from "../../connections/connection.type.js";
import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly connectionService: ConnectionService,
    private readonly reflector: Reflector,
  ) {}

  public canActivate(context: ExecutionContext): boolean {
    const client = context.switchToWs().getClient();

    const isAllowAnonymous = this.reflector.getAllAndOverride<boolean | undefined>(IS_OPTIONAL_AUTH, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isAllowAnonymous) {
      return true;
    }

    const connection = this.connectionService.findConnectionByClient(client);

    if (connection === null || connection.status !== ConnectionStatusEnum.AUTHENTICATED) {
      return false;
    }

    return true;
  }
}
