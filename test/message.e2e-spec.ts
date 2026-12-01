import { RecipientNotConnectedException } from "../src/shared/exceptions/recipientNotConnected.exception.js";
import { closeClient, receiveMessage, request, waitForConnection } from "./helpers/client.helper.js";
import { MESSAGE_CONSTANT } from "../src/modules/messages/message.constant.js";
import { MessagesModule } from "../src/modules/messages/messages.module.js";
import { wsMessageParser } from "../src/shared/parsers/wsMessage.parser.js";
import { WsValidationPipe } from "../src/shared/pipes/wsValidation.pipe.js";
import { RequestIdPipe } from "../src/shared/pipes/requestId.pipe.js";
import { AuthModule } from "../src/modules/auth/auth.module.js";
import { authenticateClient } from "./helpers/auth.helper.js";
import { toHex } from "../src/shared/utils/bytes.util.js";
import { INestApplication } from "@nestjs/common";
import { WsAdapter } from "@nestjs/platform-ws";
import { Test } from "@nestjs/testing";

describe("MessageGateway (e2e)", () => {
  const fakePublicKeyInHex = "53383f2c647cb40af2a9fe692eb2439de73793c23e0ede17c5151c42ad3ffb23";

  let client: WebSocket;
  let secondaryClient: WebSocket;

  let app: INestApplication;

  beforeEach(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AuthModule, MessagesModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    app.useWebSocketAdapter(new WsAdapter(app, { messageParser: wsMessageParser }));
    app.useGlobalPipes(new RequestIdPipe(), new WsValidationPipe());

    await app.listen(0);

    const address = app.getHttpServer().address();

    if (!address || typeof address === "string") throw new Error("Invalid server address.");

    const url = `ws://localhost:${address.port}`;

    client = new WebSocket(url);
    await waitForConnection(client);

    secondaryClient = new WebSocket(url);
    await waitForConnection(secondaryClient);
  });

  afterEach(async () => {
    await closeClient(client);
    await closeClient(secondaryClient);

    await app.close();
  });

  describe(MESSAGE_CONSTANT.SEND, () => {
    it("deve entregar a mensagem ao destinatário e confirmar ao remetente", async () => {
      const sender = await authenticateClient(client);
      const recipient = await authenticateClient(secondaryClient);

      const content = Buffer.from("encrypted-message-content");
      const requestId = crypto.randomUUID();

      const received = receiveMessage(secondaryClient, requestId);
      const delivered = await request(client, MESSAGE_CONSTANT.SEND, {
        to: recipient.publicKey,
        content: toHex(content),
        requestId,
      });

      expect(delivered).toMatchObject({
        event: MESSAGE_CONSTANT.SEND_DELIVERED,
        data: {
          requestId,
          to: recipient.publicKey,
        },
      });

      expect(await received).toMatchObject({
        event: MESSAGE_CONSTANT.SEND_RECEIVE,
        data: {
          requestId,
          from: sender.publicKey,
          content: toHex(content),
        },
      });
    });

    it(`deve retornar ${RecipientNotConnectedException.type} quando o destinatário não estiver conectado`, async () => {
      await authenticateClient(client);

      const requestId = crypto.randomUUID();

      const err = await request(client, MESSAGE_CONSTANT.SEND, {
        to: fakePublicKeyInHex,
        content: toHex(Buffer.from("encrypted-message-content")),
        requestId,
      });

      expect(err).toMatchObject({
        event: "exception",
        data: {
          requestId: requestId,
          type: RecipientNotConnectedException.type,
          message: RecipientNotConnectedException.message,
          details: null,
        },
      });
    });
  });
});
