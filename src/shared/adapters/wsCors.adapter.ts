import { WsAdapter } from "@nestjs/platform-ws";
import { isWsOriginAllowed } from "../utils/wsCors.util.js";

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
}
