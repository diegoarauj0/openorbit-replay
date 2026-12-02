import type { IncomingMessage } from "node:http";
import { WsAdapter } from "@nestjs/platform-ws";
import { isWsOriginAllowed, setWsUpgradeRequest } from "../utils/wsCors.util.js";

type WsCreateOptions = Record<string, any> & {
  namespace?: string;
  server?: any;
  path?: string;
};

export class WsCorsAdapter extends WsAdapter {
  override create(port: number, options?: WsCreateOptions) {
    return super.create(port, {
      ...options,
      verifyClient: ({ origin }: { origin?: string }) => isWsOriginAllowed(origin),
    });
  }

  override bindClientConnect(server: any, callback: (...args: any[]) => void): void {
    super.bindClientConnect(server, (client: object, request?: IncomingMessage, ...rest: unknown[]) => {
      if (request) {
        setWsUpgradeRequest(client, request);
      }

      callback(client, request, ...rest);
    });
  }
}
