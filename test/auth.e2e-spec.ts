import { InvalidPeerStatusException } from "../src/shared/exceptions/invalidPeerStatus.exception.js";
import { AlreadyAuthenticatedException } from "../src/shared/exceptions/alreadyAuthenticated.exception.js";
import { PublicKeyInUseException } from "../src/shared/exceptions/publicKeyInUse.exception.js";
import { InvalidPeerException } from "../src/shared/exceptions/invalidPeer.exception.js";
import { authenticateChallenge, authenticateClient } from "./helpers/auth.helper.js";
import { closeClient, request, waitForConnection } from "./helpers/client.helper.js";
import { PeerService } from "../src/modules/peers/services/peer.service.js";
import { wsMessageParser } from "../src/shared/parsers/wsMessage.parser.js";
import { WsValidationPipe } from "../src/shared/pipes/wsValidation.pipe.js";
import { PeerStatusEnum } from "../src/modules/peers/types/peer.type.js";
import { RequestIdPipe } from "../src/shared/pipes/requestId.pipe.js";
import { AUTH_CONSTANT } from "../src/modules/auth/auth.constant.js";
import { AuthModule } from "../src/modules/auth/auth.module.js";
import { INestApplication } from "@nestjs/common";
import { WsAdapter } from "@nestjs/platform-ws";
import { Test } from "@nestjs/testing";

describe("AuthGateway (e2e)", () => {
  const fakePublicKeyInHex = "53383f2c647cb40af2a9fe692eb2439de73793c23e0ede17c5151c42ad3ffb23";

  let client: WebSocket;
  let secondaryClient: WebSocket;

  let peerService: PeerService;

  let app: INestApplication;

  beforeEach(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AuthModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    app.useWebSocketAdapter(new WsAdapter(app, { messageParser: wsMessageParser }));
    app.useGlobalPipes(new RequestIdPipe(), new WsValidationPipe());

    peerService = app.get(PeerService);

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

  describe(AUTH_CONSTANT.AUTHENTICATE, () => {
    it("deve autenticar com sucesso", async () => {
      await authenticateClient(client);
    });

    it(`deve retornar ${InvalidPeerException.type} quando peer não for encontrado`, async () => {
      const requestId = crypto.randomUUID();
      const peer = peerService.findAllPeers(0, 2)[0]!;

      peerService.removePeerByClient(peer.socket);

      const err = await request(client, AUTH_CONSTANT.AUTHENTICATE, { publicKey: fakePublicKeyInHex, requestId });

      expect(err).toMatchObject({
        event: "exception",
        data: {
          requestId: requestId,
          type: InvalidPeerException.type,
          message: InvalidPeerException.message,
          details: null,
        },
      });
    });

    it(`deve retornar ${AlreadyAuthenticatedException.type} quando peer estiver autenticado`, async () => {
      await authenticateClient(client);

      const requestId = crypto.randomUUID();

      const err = await request(client, AUTH_CONSTANT.AUTHENTICATE, { publicKey: fakePublicKeyInHex, requestId });

      expect(err).toMatchObject({
        event: "exception",
        data: {
          requestId: requestId,
          type: AlreadyAuthenticatedException.type,
          message: AlreadyAuthenticatedException.message,
          details: null,
        },
      });
    });

    it(`deve retornar ${PublicKeyInUseException.type} quando outro peer estiver autenticado com a mesma publicKey`, async () => {
      const { publicKey } = await authenticateClient(secondaryClient);

      const requestId = crypto.randomUUID();

      const err = await request(client, AUTH_CONSTANT.AUTHENTICATE, { publicKey: publicKey, requestId });

      expect(err).toMatchObject({
        event: "exception",
        data: {
          requestId: requestId,
          type: PublicKeyInUseException.type,
          message: PublicKeyInUseException.message,
          details: null,
        },
      });
    });
  });

  describe(AUTH_CONSTANT.LOGOUT, () => {
    it("deve remover a autenticação do peer e a publicKey salva", async () => {
      await authenticateClient(client);
      client.send(JSON.stringify({ event: AUTH_CONSTANT.LOGOUT, data: {} }));

      //Se o logout não funciona a autenticação lançara um exception AlreadyAuthenticatedException
      await authenticateClient(client);
    });
  });

  describe(AUTH_CONSTANT.VERIFY, () => {
    it(`deve retornar ${InvalidPeerException.type} quando o peer não for encontrado`, async () => {
      const requestId = crypto.randomUUID();
      const peer = peerService.findAllPeers(0, 2)[1]!;

      peerService.removePeerById(peer.id);

      const err = await request(secondaryClient, AUTH_CONSTANT.VERIFY, {
        decrypted: Buffer.from("invalid-challenge"),
        requestId: requestId,
      });

      expect(err).toMatchObject({
        event: "exception",
        data: {
          message: InvalidPeerException.message,
          type: InvalidPeerException.type,
          requestId: requestId,
        },
      });
    });

    it(`deve retornar ${InvalidPeerStatusException.type} quando o peer não estiver autenticando`, async () => {
      const requestId = crypto.randomUUID();

      const err = await request(secondaryClient, AUTH_CONSTANT.VERIFY, {
        decrypted: Buffer.from("invalid-challenge"),
        requestId: requestId,
      });

      expect(err).toMatchObject({
        event: "exception",
        data: {
          type: InvalidPeerStatusException.type,
          message: InvalidPeerStatusException.message,
          requestId: requestId,
        },
      });
    });

    it("deve retornar accepted false quando o challenge não existir", async () => {
      const peer = peerService.findAllPeers(0, 2)[1]!;

      peer.status = PeerStatusEnum.AUTHENTICATING;
      peerService.save(peer);

      const requestId = crypto.randomUUID();

      const response = await request(secondaryClient, AUTH_CONSTANT.VERIFY, {
        decrypted: Buffer.from("invalid-challenge"),
        requestId,
      });

      expect(response).toMatchObject({
        event: AUTH_CONSTANT.VERIFY_CONFIRMATION,
        data: {
          requestId,
          accepted: false,
        },
      });
    });

    it("deve retornar accepted false quando o challenge for inválido", async () => {
      const { requestId } = await authenticateChallenge(secondaryClient);

      const response = await request(secondaryClient, AUTH_CONSTANT.VERIFY, {
        decrypted: Buffer.from("invalid-challenge"),
        requestId,
      });

      expect(response).toMatchObject({
        event: AUTH_CONSTANT.VERIFY_CONFIRMATION,
        data: {
          requestId,
          accepted: false,
        },
      });
    });
  });
});
