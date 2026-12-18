import { isOptionalAuth } from "../../auth/decorators/isOptionalAuth.decorator.js";
import { SERVER_CONSTANT } from "../server.constant.js";
import { Controller, Get } from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";
import { env } from "../../../config/env.js";

@SkipThrottle()
@isOptionalAuth()
@Controller("server")
export class ServerController {
  @Get()
  public getInfo() {
    return {
      version: env.server.version,
      protocol_version: SERVER_CONSTANT.PROTOCOL_VERSION,
      server_name: env.server.name,
      location: env.server.location,
    };
  }
}
