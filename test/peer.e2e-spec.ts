import { ValidationException } from "../src/shared/exceptions/validation.exception.js";
import { InvalidPeerException } from "../src/shared/exceptions/invalidPeer.exception.js";
import { closeClient, request, waitForConnection } from "./helpers/client.helper.js";
import { PeerService } from "../src/modules/peers/services/peer.service.js";
import { PEER_CONSTANT } from "../src/modules/peers/peer.constant.js";
import { PeersModule } from "../src/modules/peers/peers.module.js";
import { wsMessageParser } from "../src/shared/parsers/wsMessage.parser.js";
import { WsValidationPipe } from "../src/shared/pipes/wsValidation.pipe.js";
import { RequestIdPipe } from "../src/shared/pipes/requestId.pipe.js";
import { authenticateClient } from "./helpers/auth.helper.js";
import { AuthModule } from "../src/modules/auth/auth.module.js";
import { INestApplication } from "@nestjs/common";
import { WsAdapter } from "@nestjs/platform-ws";
import { Test } from "@nestjs/testing";

interface InterfaceFindPeerByPublicKeyResponse {
  event: string;
  data: {
    requestId: string;
    publicKey: string;
    exist: boolean;
  };
}

interface InterfacePeerSummary {
  id: string;
  publicKey?: string;
  connectedAt: string;
}

interface InterfaceFindAllPeersResponse {
  event: string;
  data: {
    requestId: string;
    peers: InterfacePeerSummary[];
    start: number;
    limit: number;
  };
}

describe("PeerGateway (e2e)", () => {
  const fakePublicKeyInHex = "53383f2c647cb40af2a9fe692eb2439de73793c23e0ede17c5151c42ad3ffb23";

  let client: WebSocket;
  let secondaryClient: WebSocket;

  let peerService: PeerService;

  let app: INestApplication;

  beforeEach(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [PeersModule, AuthModule],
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

  describe(PEER_CONSTANT.FIND_PEER_BY_PUBLIC_KEY, () => {
    it("deve retornar exist true quando houver peer autenticado com a publicKey informada", async () => {
      const { publicKey } = await authenticateClient(secondaryClient);

      const requestId = crypto.randomUUID();

      const response = await request<InterfaceFindPeerByPublicKeyResponse>(
        client,
        PEER_CONSTANT.FIND_PEER_BY_PUBLIC_KEY,
        { publicKey, requestId },
      );

      expect(response).toMatchObject({
        event: PEER_CONSTANT.FIND_PEER_BY_PUBLIC_KEY_RESPONSE,
        data: {
          requestId,
          publicKey,
          exist: true,
        },
      });
    });

    it("deve retornar exist false quando não houver peer autenticado com a publicKey informada", async () => {
      const requestId = crypto.randomUUID();

      const response = await request<InterfaceFindPeerByPublicKeyResponse>(
        client,
        PEER_CONSTANT.FIND_PEER_BY_PUBLIC_KEY,
        { publicKey: fakePublicKeyInHex, requestId },
      );

      expect(response).toMatchObject({
        event: PEER_CONSTANT.FIND_PEER_BY_PUBLIC_KEY_RESPONSE,
        data: {
          requestId,
          publicKey: fakePublicKeyInHex,
          exist: false,
        },
      });
    });

    it(`deve retornar ${InvalidPeerException.type} quando peer não for encontrado`, async () => {
      const requestId = crypto.randomUUID();
      const peer = peerService.findAllPeers(0, 2)[0]!;

      peerService.removePeerByClient(peer.socket);

      const err = await request(client, PEER_CONSTANT.FIND_PEER_BY_PUBLIC_KEY, {
        publicKey: fakePublicKeyInHex,
        requestId,
      });

      expect(err).toMatchObject({
        event: "exception",
        data: {
          requestId,
          type: InvalidPeerException.type,
          message: InvalidPeerException.message,
          details: null,
        },
      });
    });

    it(`deve retornar ${ValidationException.type} quando o payload for inválido`, async () => {
      const requestId = crypto.randomUUID();

      const err = await request(client, PEER_CONSTANT.FIND_PEER_BY_PUBLIC_KEY, {
        publicKey: "not-hex",
        requestId,
      });

      expect(err).toMatchObject({
        event: "exception",
        data: {
          requestId,
          type: ValidationException.type,
          message: ValidationException.message,
        },
      });
    });

    it(`deve retornar ${ValidationException.type} quando a publicKey for vazia`, async () => {
      const requestId = crypto.randomUUID();

      const err = await request(client, PEER_CONSTANT.FIND_PEER_BY_PUBLIC_KEY, {
        publicKey: "",
        requestId,
      });

      expect(err).toMatchObject({
        event: "exception",
        data: {
          requestId,
          type: ValidationException.type,
          message: ValidationException.message,
        },
      });
    });
  });

  describe(PEER_CONSTANT.FIND_ALL_PEERS, () => {
    it("deve listar os peers conectados", async () => {
      const requestId = crypto.randomUUID();

      const response = await request<InterfaceFindAllPeersResponse>(client, PEER_CONSTANT.FIND_ALL_PEERS, {
        start: 0,
        limit: 10,
        requestId,
      });

      expect(response.event).toBe(PEER_CONSTANT.FIND_ALL_PEERS_RESPONSE);
      expect(response.data.requestId).toBe(requestId);
      expect(response.data.start).toBe(0);
      expect(response.data.limit).toBe(10);
      expect(response.data.peers).toHaveLength(2);

      for (const peer of response.data.peers) {
        expect(peer.id).toEqual(expect.any(String));
        expect(peer.connectedAt).toEqual(expect.any(String));
        expect(peer.publicKey).toBeUndefined();
      }
    });

    it("deve listar a publicKey dos peers autenticados", async () => {
      const { publicKey } = await authenticateClient(secondaryClient);

      const requestId = crypto.randomUUID();

      const response = await request<InterfaceFindAllPeersResponse>(client, PEER_CONSTANT.FIND_ALL_PEERS, {
        start: 0,
        limit: 10,
        requestId,
      });

      const authenticatedPeer = response.data.peers.find((peer) => peer.publicKey === publicKey);

      expect(authenticatedPeer).toBeDefined();
      expect(response.data.peers.filter((peer) => peer.publicKey !== undefined)).toHaveLength(1);
    });

    it("deve paginar a listagem com start e limit", async () => {
      const firstPage = await request<InterfaceFindAllPeersResponse>(client, PEER_CONSTANT.FIND_ALL_PEERS, {
        start: 0,
        limit: 1,
        requestId: crypto.randomUUID(),
      });

      const secondPage = await request<InterfaceFindAllPeersResponse>(client, PEER_CONSTANT.FIND_ALL_PEERS, {
        start: 1,
        limit: 1,
        requestId: crypto.randomUUID(),
      });

      const beyondLastPage = await request<InterfaceFindAllPeersResponse>(client, PEER_CONSTANT.FIND_ALL_PEERS, {
        start: 2,
        limit: 1,
        requestId: crypto.randomUUID(),
      });

      expect(firstPage.data.peers).toHaveLength(1);
      expect(secondPage.data.peers).toHaveLength(1);
      expect(beyondLastPage.data.peers).toHaveLength(0);
      expect(firstPage.data.peers[0]!.id).not.toBe(secondPage.data.peers[0]!.id);
    });

    it("deve usar start=0 e limit=10 quando start ou limit forem omitidos", async () => {
      const response = await request<InterfaceFindAllPeersResponse>(client, PEER_CONSTANT.FIND_ALL_PEERS, {
        requestId: crypto.randomUUID(),
      });

      expect(response.data.start).toBe(0);
      expect(response.data.limit).toBe(10);
      expect(response.data.peers).toHaveLength(2);
    });

    it(`deve retornar ${ValidationException.type} quando start ou limit forem inválidos`, async () => {
      const invalidPayloads = [
        { start: -1, limit: 10 },
        { start: 0, limit: 0 },
        { start: 0, limit: -1 },
        { start: 0.5, limit: 1 },
        { start: 0, limit: 1.5 },
      ];

      for (const payload of invalidPayloads) {
        const requestId = crypto.randomUUID();

        const err = await request(client, PEER_CONSTANT.FIND_ALL_PEERS, {
          ...payload,
          requestId,
        });

        expect(err).toMatchObject({
          event: "exception",
          data: {
            requestId,
            type: ValidationException.type,
            message: ValidationException.message,
          },
        });
      }
    });

    it(`deve retornar ${InvalidPeerException.type} quando peer não for encontrado`, async () => {
      const requestId = crypto.randomUUID();
      const peer = peerService.findAllPeers(0, 2)[0]!;

      peerService.removePeerByClient(peer.socket);

      const err = await request(client, PEER_CONSTANT.FIND_ALL_PEERS, {
        start: 0,
        limit: 10,
        requestId,
      });

      expect(err).toMatchObject({
        event: "exception",
        data: {
          requestId,
          type: InvalidPeerException.type,
          message: InvalidPeerException.message,
          details: null,
        },
      });
    });
  });
});
