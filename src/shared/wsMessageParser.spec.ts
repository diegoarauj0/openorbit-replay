import { Logger } from "@nestjs/common";
import { WsAdapter } from "@nestjs/platform-ws";
import { Test } from "@nestjs/testing";
import WebSocket from "ws";
import type { AddressInfo } from "node:net";
import { AuthModule } from "../modules/auth/auth.module.js";
import { ConnectionsModule } from "../modules/connections/connections.module.js";
import { MessagesModule } from "../modules/messages/messages.module.js";
import { wsMessageParser } from "./wsMessageParser.js";
import { WsValidationPipe } from "./pipes/wsValidation.pipe.js";

describe("wsMessageParser", () => {
  it("faz o parse de mensagens válidas e restaura buffers", () => {
    const data = JSON.stringify({
      event: "reply.auth.verify",
      data: { decrypted: { type: "Buffer", data: [1, 2, 3] } },
    });

    const message = wsMessageParser(data);

    if (!message) {
      throw new Error("Mensagem válida não foi parseada");
    }

    expect(message.event).toBe("reply.auth.verify");
    expect(Buffer.isBuffer((message.data as { decrypted: unknown }).decrypted)).toBe(true);
  });

  it("descarta JSON inválido", () => {
    expect(wsMessageParser("a")).toBeUndefined();
  });

  it("descarta mensagem sem event", () => {
    expect(wsMessageParser('{"data":{}}')).toBeUndefined();
  });

  it("descarta mensagem inválida sem log de erro e sem resposta ao cliente", async () => {
    const errorSpy = vi.spyOn(Logger.prototype, "error").mockImplementation(() => {});
    vi.spyOn(Logger.prototype, "log").mockImplementation(() => {});

    const moduleRef = await Test.createTestingModule({
      imports: [ConnectionsModule, MessagesModule, AuthModule],
    }).compile();
    const app = moduleRef.createNestApplication();

    app.useWebSocketAdapter(new WsAdapter(app, { messageParser: wsMessageParser }));
    app.useGlobalPipes(new WsValidationPipe());

    await app.listen(0);

    const port = (app.getHttpServer().address() as AddressInfo).port;
    const client = new WebSocket(`ws://127.0.0.1:${port}`);
    const messages: unknown[] = [];

    client.on("message", (data) => messages.push(JSON.parse((data as Buffer).toString("utf8"))));
    await new Promise<void>((resolve) => client.once("open", resolve));

    client.send("a");
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(errorSpy).not.toHaveBeenCalled();
    expect(messages).toEqual([]);

    client.close();
    await app.close();
    vi.restoreAllMocks();
  });
});
