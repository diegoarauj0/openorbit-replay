import { PeerStatusEnum, InterfacePeer } from "../../peers/types/peer.type.js";
import { PEER_EVENT } from "../../peers/peer.constant.js";
import { PeerService } from "../../peers/services/peer.service.js";
import { InvalidPeerException } from "../../../shared/exceptions/invalidPeer.exception.js";
import { InvalidPeerStatusException } from "../../../shared/exceptions/invalidPeerStatus.exception.js";
import { AlreadyAuthenticatedException } from "../../../shared/exceptions/alreadyAuthenticated.exception.js";
import { PublicKeyInUseException } from "../../../shared/exceptions/publicKeyInUse.exception.js";
import { AUTH_CONSTANT } from "../auth.constant.js";
import { suite } from "../../../shared/suite.js";
import { AuthService } from "./auth.service.js";
import { Logger } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { vi } from "vitest";
import WebSocket from "ws";

describe("AuthService", () => {
  const peerServiceMock = {
    findPeerByClient: vi.fn<PeerService["findPeerByClient"]>(),
    findAuthenticatedPeerByPublicKey: vi.fn<PeerService["findAuthenticatedPeerByPublicKey"]>(),
    onEvent: vi.fn<PeerService["onEvent"]>(),
    save: vi.fn<PeerService["save"]>(),
    send: vi.fn<PeerService["send"]>(),
  };

  const websocketMock = {} as WebSocket;

  const publicKey = Buffer.from("public-key");
  const requestId = "request-123";

  let authService: AuthService;
  let peerRemovedListener: ((peer: InterfacePeer) => void) | undefined;

  const createPeer = (overrides: Partial<InterfacePeer> = {}): InterfacePeer => ({
    connectedAt: new Date(),
    id: crypto.randomUUID(),
    socket: websocketMock,
    status: PeerStatusEnum.CONNECTED,
    ...overrides,
  });

  const authenticatePeer = async () => {
    const peer = createPeer();

    peerServiceMock.findPeerByClient.mockReturnValue(peer);
    peerServiceMock.findAuthenticatedPeerByPublicKey.mockReturnValue(null);

    const seal = vi.fn(async (challenge: Buffer<ArrayBuffer>) => challenge);

    vi.spyOn(suite.kem, "deserializePublicKey").mockResolvedValue({} as never);

    vi.spyOn(suite, "createSenderContext").mockResolvedValue({
      seal,
      enc: Buffer.from("encapsulation"),
    } as never);

    await authService.authenticate(publicKey, requestId, websocketMock);

    return { peer, challenge: seal.mock.calls[0][0] };
  };

  beforeEach(async () => {
    vi.restoreAllMocks();
    vi.spyOn(Logger.prototype, "log").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "debug").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "verbose").mockImplementation(() => undefined);
    Logger.overrideLogger(false);

    peerRemovedListener = undefined;

    peerServiceMock.onEvent.mockImplementation((event, listener) => {
      if (event === PEER_EVENT.REMOVED) {
        peerRemovedListener = listener;
      }

      return () => undefined;
    });

    const module = await Test.createTestingModule({
      providers: [AuthService, { useValue: peerServiceMock, provide: PeerService }],
    }).compile();

    module.useLogger(false);

    authService = module.get<AuthService>(AuthService);

    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("authenticate", () => {
    it("deve lançar uma exceção quando o peer não existir", async () => {
      peerServiceMock.findPeerByClient.mockReturnValue(null);

      await expect(authService.authenticate(publicKey, requestId, websocketMock)).rejects.toMatchObject({
        error: {
          type: InvalidPeerException.type,
          message: InvalidPeerException.message,
        },
      });
    });

    it("deve lançar uma exceção quando o peer já estiver autenticado", async () => {
      peerServiceMock.findPeerByClient.mockReturnValue(createPeer({ status: PeerStatusEnum.AUTHENTICATED }));

      await expect(authService.authenticate(publicKey, requestId, websocketMock)).rejects.toMatchObject({
        error: {
          type: AlreadyAuthenticatedException.type,
          message: AlreadyAuthenticatedException.message,
        },
      });
    });

    it("deve lançar uma exceção quando a chave pública já estiver em uso", async () => {
      peerServiceMock.findPeerByClient.mockReturnValue(createPeer());

      peerServiceMock.findAuthenticatedPeerByPublicKey.mockReturnValue(
        createPeer({ status: PeerStatusEnum.AUTHENTICATED }),
      );

      await expect(authService.authenticate(publicKey, requestId, websocketMock)).rejects.toMatchObject({
        error: {
          type: PublicKeyInUseException.type,
          message: PublicKeyInUseException.message,
        },
      });
    });

    it("deve criar e enviar um desafio de autenticação", async () => {
      const peer = createPeer();

      const encrypted = Buffer.from("encrypted-challenge");
      const enc = Buffer.from("encapsulation");

      const seal = vi
        .fn<(challenge: Buffer<ArrayBuffer>) => Promise<Buffer<ArrayBuffer>>>()
        .mockResolvedValue(encrypted);

      peerServiceMock.findPeerByClient.mockReturnValue(peer);
      peerServiceMock.findAuthenticatedPeerByPublicKey.mockReturnValue(null);

      const deserializePublicKeySpy = vi.spyOn(suite.kem, "deserializePublicKey").mockResolvedValue({} as never);

      const createSenderContextSpy = vi.spyOn(suite, "createSenderContext").mockResolvedValue({
        seal,
        enc,
      } as never);

      await authService.authenticate(publicKey, requestId, websocketMock);

      expect(deserializePublicKeySpy).toHaveBeenCalledWith(publicKey);
      expect(createSenderContextSpy).toHaveBeenCalled();
      expect(seal).toHaveBeenCalledWith(expect.any(Buffer));

      const [challenge] = seal.mock.calls[0];

      expect(challenge).toHaveLength(32);

      expect(peer.publicKey).toBe(publicKey);
      expect(peer.status).toBe(PeerStatusEnum.AUTHENTICATING);
      expect(peerServiceMock.save).toHaveBeenCalledWith(peer);

      expect(peerServiceMock.send).toHaveBeenCalledWith(peer, AUTH_CONSTANT.AUTHENTICATE_CHALLENGE, {
        requestId,
        data: encrypted,
        enc,
      });
    });

    it("não deve salvar o peer se a criação do desafio falhar", async () => {
      peerServiceMock.findPeerByClient.mockReturnValue(createPeer());
      peerServiceMock.findAuthenticatedPeerByPublicKey.mockReturnValue(null);

      vi.spyOn(suite.kem, "deserializePublicKey").mockRejectedValue(new Error("Invalid public key"));

      await expect(authService.authenticate(publicKey, requestId, websocketMock)).rejects.toThrow("Invalid public key");

      expect(peerServiceMock.save).not.toHaveBeenCalled();
      expect(peerServiceMock.send).not.toHaveBeenCalled();
    });
  });

  describe("verify", () => {
    it("deve lançar uma exceção quando o peer não existir", async () => {
      peerServiceMock.findPeerByClient.mockReturnValue(null);

      await expect(authService.verify(Buffer.from("challenge"), requestId, websocketMock)).rejects.toMatchObject({
        error: {
          type: InvalidPeerException.type,
          message: InvalidPeerException.message,
        },
      });
    });

    it("deve lançar uma exceção quando o peer não estiver autenticando", async () => {
      peerServiceMock.findPeerByClient.mockReturnValue(createPeer());

      await expect(authService.verify(Buffer.from("challenge"), requestId, websocketMock)).rejects.toMatchObject({
        error: {
          type: InvalidPeerStatusException.type,
          message: InvalidPeerStatusException.message,
        },
      });
    });

    it("deve rejeitar um desafio inválido", async () => {
      const { peer } = await authenticatePeer();

      await authService.verify(Buffer.from("invalid-challenge"), requestId, websocketMock);

      expect(peer.status).toBe(PeerStatusEnum.AUTHENTICATING);

      expect(peerServiceMock.send).toHaveBeenLastCalledWith(peer, AUTH_CONSTANT.VERIFY_CONFIRMATION, {
        accepted: false,
        requestId,
      });

      expect(peerServiceMock.save).toHaveBeenCalledTimes(1);
    });

    it("deve rejeitar a autenticação quando a chave pública já estiver em uso", async () => {
      const { peer, challenge } = await authenticatePeer();

      peerServiceMock.findAuthenticatedPeerByPublicKey.mockReturnValue(
        createPeer({ status: PeerStatusEnum.AUTHENTICATED }),
      );

      await authService.verify(challenge, requestId, websocketMock);

      expect(peer.status).toBe(PeerStatusEnum.CONNECTED);
      expect(peer.publicKey).toBeUndefined();

      expect(peerServiceMock.save).toHaveBeenCalledTimes(2);

      expect(peerServiceMock.send).toHaveBeenLastCalledWith(peer, AUTH_CONSTANT.VERIFY_CONFIRMATION, {
        accepted: false,
        requestId,
      });
    });

    it("deve autenticar o peer quando o desafio for válido", async () => {
      const { peer, challenge } = await authenticatePeer();

      await authService.verify(challenge, requestId, websocketMock);

      expect(peer.status).toBe(PeerStatusEnum.AUTHENTICATED);

      expect(peer.publicKey).toBe(publicKey);

      expect(peerServiceMock.save).toHaveBeenCalledTimes(2);

      expect(peerServiceMock.send).toHaveBeenLastCalledWith(peer, AUTH_CONSTANT.VERIFY_CONFIRMATION, {
        accepted: true,
        requestId,
      });
    });

    it("não deve aceitar novamente um desafio já utilizado", async () => {
      const { peer, challenge } = await authenticatePeer();

      await authService.verify(challenge, requestId, websocketMock);

      peer.status = PeerStatusEnum.AUTHENTICATING;

      await authService.verify(challenge, requestId, websocketMock);

      expect(peer.status).toBe(PeerStatusEnum.AUTHENTICATING);

      expect(peerServiceMock.send).toHaveBeenLastCalledWith(peer, AUTH_CONSTANT.VERIFY_CONFIRMATION, {
        accepted: false,
        requestId,
      });
    });
  });

  describe("logout", () => {
    it("não deve fazer nada quando o peer não existir", () => {
      peerServiceMock.findPeerByClient.mockReturnValue(null);

      expect(() => authService.logout(websocketMock)).not.toThrow();

      expect(peerServiceMock.save).not.toHaveBeenCalled();
    });

    it("não deve salvar um peer que já esteja desconectado da autenticação", () => {
      const peer = createPeer({ status: PeerStatusEnum.CONNECTED });

      peerServiceMock.findPeerByClient.mockReturnValue(peer);

      authService.logout(websocketMock);

      expect(peer.status).toBe(PeerStatusEnum.CONNECTED);

      expect(peerServiceMock.save).not.toHaveBeenCalled();
    });

    it("deve remover a autenticação de um peer autenticado", () => {
      const peer = createPeer({
        status: PeerStatusEnum.AUTHENTICATED,
        publicKey,
      });

      peerServiceMock.findPeerByClient.mockReturnValue(peer);

      authService.logout(websocketMock);

      expect(peer.status).toBe(PeerStatusEnum.CONNECTED);

      expect(peer.publicKey).toBeUndefined();

      expect(peerServiceMock.save).toHaveBeenCalledWith(peer);
    });

    it("deve remover a autenticação de um peer que esteja autenticando", () => {
      const peer = createPeer({
        status: PeerStatusEnum.AUTHENTICATING,
        publicKey,
      });

      peerServiceMock.findPeerByClient.mockReturnValue(peer);

      authService.logout(websocketMock);

      expect(peer.status).toBe(PeerStatusEnum.CONNECTED);

      expect(peer.publicKey).toBeUndefined();

      expect(peerServiceMock.save).toHaveBeenCalledWith(peer);
    });

    it("deve limpar o desafio pendente ao executar logout", async () => {
      const { peer, challenge } = await authenticatePeer();

      authService.logout(websocketMock);

      expect(peer.status).toBe(PeerStatusEnum.CONNECTED);
      expect(peer.publicKey).toBeUndefined();
      expect(peerServiceMock.save).toHaveBeenCalledWith(peer);

      peer.status = PeerStatusEnum.AUTHENTICATING;

      await authService.verify(challenge, "request-456", websocketMock);

      expect(peer.status).toBe(PeerStatusEnum.AUTHENTICATING);

      expect(peerServiceMock.send).toHaveBeenLastCalledWith(peer, AUTH_CONSTANT.VERIFY_CONFIRMATION, {
        accepted: false,
        requestId: "request-456",
      });
    });
  });

  describe("remoção do peer", () => {
    it("deve remover o desafio pendente quando o peer for removido", async () => {
      const { peer, challenge } = await authenticatePeer();

      expect(peerRemovedListener).toBeDefined();

      peerRemovedListener!(peer);

      await authService.verify(challenge, requestId, websocketMock);

      expect(peerServiceMock.send).toHaveBeenLastCalledWith(peer, AUTH_CONSTANT.VERIFY_CONFIRMATION, {
        accepted: false,
        requestId,
      });
    });
  });
});
