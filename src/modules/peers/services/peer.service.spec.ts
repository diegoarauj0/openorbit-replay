import { PeerStatusEnum } from "../types/peer.type.js";
import { PeerService } from "./peer.service.js";
import { PEER_CONSTANT, PEER_EVENT } from "../peer.constant.js";
import { InvalidPeerException } from "../../../shared/exceptions/invalidPeer.exception.js";
import { Logger } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { vi } from "vitest";
import WebSocket from "ws";

type PeerId = ReturnType<typeof crypto.randomUUID>;
type MockClient = { send: ReturnType<typeof vi.fn> };

describe("PeerService", () => {
  let peerService: PeerService;

  const createClient = (): MockClient => ({ send: vi.fn() });
  const asWebSocket = (client: MockClient): WebSocket => client as unknown as WebSocket;

  beforeEach(async () => {
    vi.restoreAllMocks();
    vi.spyOn(Logger.prototype, "log").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "debug").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "verbose").mockImplementation(() => undefined);
    Logger.overrideLogger(false);

    const module = await Test.createTestingModule({
      providers: [PeerService],
    }).compile();

    module.useLogger(false);
    peerService = module.get<PeerService>(PeerService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("deve adicionar um peer e encontrá-lo pelo client", () => {
    const client = createClient();
    const uuidSpy = vi.spyOn(crypto, "randomUUID").mockReturnValue("peer-1" as unknown as PeerId);

    peerService.addPeer(asWebSocket(client));

    expect(uuidSpy).toHaveBeenCalled();
    expect(peerService.findPeerByClient(asWebSocket(client))).toMatchObject({
      id: "peer-1",
      socket: asWebSocket(client),
      status: PeerStatusEnum.CONNECTED,
    });
  });

  it("deve retornar null quando o client não estiver associado a um peer", () => {
    expect(peerService.findPeerByClient(asWebSocket(createClient()))).toBeNull();
  });

  it("deve remover um peer pelo client", () => {
    const client = createClient();
    vi.spyOn(crypto, "randomUUID").mockReturnValue("peer-1" as unknown as PeerId);

    peerService.addPeer(asWebSocket(client));
    peerService.removePeerByClient(asWebSocket(client));

    expect(peerService.findPeerByClient(asWebSocket(client))).toBeNull();
  });

  it("deve notificar listeners quando um peer for removido", () => {
    const client = createClient();
    const listener = vi.fn();

    vi.spyOn(crypto, "randomUUID").mockReturnValue("peer-1" as unknown as PeerId);

    peerService.addPeer(asWebSocket(client));
    peerService.onEvent(PEER_EVENT.REMOVED, listener);
    peerService.removePeerByClient(asWebSocket(client));

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(expect.objectContaining({ id: "peer-1" }));
  });

  it("deve permitir cancelar a inscrição de um listener", () => {
    const client = createClient();
    const listener = vi.fn();

    vi.spyOn(crypto, "randomUUID").mockReturnValue("peer-1" as unknown as PeerId);

    peerService.addPeer(asWebSocket(client));

    const unsubscribe = peerService.onEvent(PEER_EVENT.REMOVED, listener);

    unsubscribe();
    peerService.removePeerByClient(asWebSocket(client));

    expect(listener).not.toHaveBeenCalled();
  });

  it("deve continuar removendo o peer quando um listener lançar erro", () => {
    const client = createClient();
    const listener = vi.fn();

    vi.spyOn(crypto, "randomUUID").mockReturnValue("peer-1" as unknown as PeerId);

    peerService.addPeer(asWebSocket(client));
    peerService.onEvent(PEER_EVENT.REMOVED, () => {
      throw new Error("listener error");
    });
    peerService.onEvent(PEER_EVENT.REMOVED, listener);

    expect(() => peerService.removePeerByClient(asWebSocket(client))).not.toThrow();
    expect(peerService.findPeerByClient(asWebSocket(client))).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("deve ignorar remoção de client desconhecido", () => {
    expect(() => peerService.removePeerByClient(asWebSocket(createClient()))).not.toThrow();
  });

  it("deve encontrar peers pela chave pública", () => {
    const client = createClient();
    const publicKey = new Uint8Array([1, 2, 3]);

    vi.spyOn(crypto, "randomUUID").mockReturnValue("peer-1" as unknown as PeerId);
    peerService.addPeer(asWebSocket(client));

    const peer = peerService.findPeerByClient(asWebSocket(client))!;
    peer.publicKey = publicKey;
    peer.status = PeerStatusEnum.AUTHENTICATED;
    peerService.save(peer);

    expect(peerService.findPeersByPublicKey(publicKey)).toEqual([peer]);
  });

  it("deve encontrar apenas peer autenticado pela chave pública", () => {
    const client = createClient();
    const publicKey = new Uint8Array([1, 2, 3]);

    vi.spyOn(crypto, "randomUUID").mockReturnValue("peer-1" as unknown as PeerId);
    peerService.addPeer(asWebSocket(client));

    const peer = peerService.findPeerByClient(asWebSocket(client))!;
    peer.publicKey = publicKey;
    peer.status = PeerStatusEnum.AUTHENTICATING;
    peerService.save(peer);

    expect(peerService.findAuthenticatedPeerByPublicKey(publicKey)).toBeNull();

    peer.status = PeerStatusEnum.AUTHENTICATED;
    peerService.save(peer);

    expect(peerService.findAuthenticatedPeerByPublicKey(publicKey)).toBe(peer);
  });

  it("deve lançar erro ao salvar peer inexistente", () => {
    expect(() =>
      peerService.save({
        id: "missing",
        socket: asWebSocket(createClient()),
        status: PeerStatusEnum.CONNECTED,
        connectedAt: new Date(),
      }),
    ).toThrow("peer not found.");
  });

  it("deve atualizar índices ao mudar a chave pública do peer", () => {
    const client = createClient();
    const oldPublicKey = new Uint8Array([1, 1, 1]);
    const newPublicKey = new Uint8Array([2, 2, 2]);

    vi.spyOn(crypto, "randomUUID").mockReturnValue("peer-1" as unknown as PeerId);
    peerService.addPeer(asWebSocket(client));

    const peer = peerService.findPeerByClient(asWebSocket(client))!;
    peer.publicKey = oldPublicKey;
    peerService.save(peer);

    expect(peerService.findPeersByPublicKey(oldPublicKey)).toHaveLength(1);

    peer.publicKey = newPublicKey;
    peerService.save(peer);

    expect(peerService.findPeersByPublicKey(oldPublicKey)).toHaveLength(0);
    expect(peerService.findPeersByPublicKey(newPublicKey)).toEqual([peer]);
  });

  it("deve remover índice de chave pública quando a chave for removida", () => {
    const client = createClient();
    const publicKey = new Uint8Array([1, 2, 3]);

    vi.spyOn(crypto, "randomUUID").mockReturnValue("peer-1" as unknown as PeerId);
    peerService.addPeer(asWebSocket(client));

    const peer = peerService.findPeerByClient(asWebSocket(client))!;
    peer.publicKey = publicKey;
    peerService.save(peer);

    delete peer.publicKey;
    peerService.save(peer);

    expect(peerService.findPeersByPublicKey(publicKey)).toHaveLength(0);
  });

  it("deve limpar mapeamentos de chave pública ao remover peer", () => {
    const client = createClient();
    const publicKey = new Uint8Array([1, 2, 3]);

    vi.spyOn(crypto, "randomUUID").mockReturnValue("peer-1" as unknown as PeerId);
    peerService.addPeer(asWebSocket(client));

    const peer = peerService.findPeerByClient(asWebSocket(client))!;
    peer.publicKey = publicKey;
    peerService.save(peer);

    peerService.removePeerByClient(asWebSocket(client));

    expect(peerService.findPeersByPublicKey(publicKey)).toHaveLength(0);
  });

  it("deve listar peers com paginação", () => {
    const clientA = createClient();
    const clientB = createClient();
    const clientC = createClient();

    const uuidSpy = vi.spyOn(crypto, "randomUUID");
    uuidSpy
      .mockReturnValueOnce("peer-1" as unknown as PeerId)
      .mockReturnValueOnce("peer-2" as unknown as PeerId)
      .mockReturnValueOnce("peer-3" as unknown as PeerId);

    peerService.addPeer(asWebSocket(clientA));
    peerService.addPeer(asWebSocket(clientB));
    peerService.addPeer(asWebSocket(clientC));

    const peers = peerService.findAllPeers(1, 2);

    expect(peers.map((peer) => peer.id)).toEqual(["peer-2", "peer-3"]);
  });

  it("deve retornar lista vazia para paginação inválida", () => {
    expect(peerService.findAllPeers(-1, 10)).toEqual([]);
    expect(peerService.findAllPeers(0, 0)).toEqual([]);
    expect(peerService.findAllPeers(1.5, 10)).toEqual([]);
  });

  it("deve enviar resposta de existência de peer por chave pública", () => {
    const senderClient = createClient();
    const targetClient = createClient();
    const publicKey = new Uint8Array([9, 8, 7]);

    const uuidSpy = vi.spyOn(crypto, "randomUUID");
    uuidSpy
      .mockReturnValueOnce("peer-sender" as unknown as PeerId)
      .mockReturnValueOnce("peer-target" as unknown as PeerId);

    peerService.addPeer(asWebSocket(senderClient));
    peerService.addPeer(asWebSocket(targetClient));

    const targetPeer = peerService.findPeerByClient(asWebSocket(targetClient))!;
    targetPeer.publicKey = publicKey;
    targetPeer.status = PeerStatusEnum.AUTHENTICATED;
    peerService.save(targetPeer);

    peerService.sendPeerByPublicKey(publicKey, "req-1", asWebSocket(senderClient));

    expect(senderClient.send).toHaveBeenCalledTimes(1);
    const [payload] = senderClient.send.mock.calls[0];
    expect(JSON.parse(payload as string)).toEqual({
      event: PEER_CONSTANT.FIND_PEER_BY_PUBLIC_KEY_RESPONSE,
      data: {
        requestId: "req-1",
        publicKey: Buffer.from(publicKey).toString("hex"),
        exist: true,
        id: "peer-target",
        connectedAt: targetPeer.connectedAt.toISOString(),
      },
    });
  });

  it("deve lançar INVALID_PEER ao enviar busca por chave pública com client desconhecido", () => {
    expect(() => peerService.sendPeerByPublicKey(new Uint8Array([1]), "req-1", asWebSocket(createClient()))).toThrow(
      expect.objectContaining({
        error: {
          type: InvalidPeerException.type,
          message: InvalidPeerException.message,
        },
      }),
    );
  });

  it("deve enviar lista de peers paginada", () => {
    const senderClient = createClient();
    const otherClient = createClient();

    const uuidSpy = vi.spyOn(crypto, "randomUUID");
    uuidSpy.mockReturnValueOnce("peer-1" as unknown as PeerId).mockReturnValueOnce("peer-2" as unknown as PeerId);

    peerService.addPeer(asWebSocket(senderClient));
    peerService.addPeer(asWebSocket(otherClient));

    const otherPeer = peerService.findPeerByClient(asWebSocket(otherClient))!;
    otherPeer.publicKey = new Uint8Array([7, 7, 7]);
    peerService.save(otherPeer);

    peerService.sendAllPeers(0, 10, "req-2", asWebSocket(senderClient));

    const [payload] = senderClient.send.mock.calls[0];
    const parsed = JSON.parse(payload as string);

    expect(parsed.event).toBe(PEER_CONSTANT.FIND_ALL_PEERS_RESPONSE);
    expect(parsed.data.requestId).toBe("req-2");
    expect(parsed.data.start).toBe(0);
    expect(parsed.data.limit).toBe(10);
    expect(parsed.data.peers).toHaveLength(2);
    expect(parsed.data.peers[1]).toMatchObject({
      id: "peer-2",
      publicKey: Buffer.from([7, 7, 7]).toString("hex"),
    });
  });

  it("deve lançar INVALID_PEER ao enviar lista com client desconhecido", () => {
    expect(() => peerService.sendAllPeers(0, 10, "req-1", asWebSocket(createClient()))).toThrow(
      expect.objectContaining({
        error: {
          type: InvalidPeerException.type,
          message: InvalidPeerException.message,
        },
      }),
    );
  });

  it("deve serializar bytes em hex ao enviar evento", () => {
    const client = createClient();
    vi.spyOn(crypto, "randomUUID").mockReturnValue("peer-1" as unknown as PeerId);

    peerService.addPeer(asWebSocket(client));
    const peer = peerService.findPeerByClient(asWebSocket(client))!;

    peerService.send(peer, "custom.event", {
      requestId: "req-3",
      payload: new Uint8Array([255, 0, 16]),
    });

    const [raw] = client.send.mock.calls[0];
    expect(JSON.parse(raw as string)).toEqual({
      event: "custom.event",
      data: {
        requestId: "req-3",
        payload: "ff0010",
      },
    });
  });
});
