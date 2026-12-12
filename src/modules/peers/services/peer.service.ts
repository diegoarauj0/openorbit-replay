import { InvalidPeerException } from "../../../shared/exceptions/invalidPeer.exception.js";
import { formatErrorForLog } from "../../../shared/utils/error.util.js";
import { bytesToHexDeep, toHex } from "../../../shared/utils/bytes.util.js";
import { resolveRequestId } from "../../../shared/utils/requestId.util.js";
import { PEER_EVENT, PEER_CONSTANT, PeerEvent } from "../peer.constant.js";
import { PeerStatusEnum, InterfacePeer } from "../types/peer.type.js";
import { Injectable, Logger } from "@nestjs/common";
import { WebSocket } from "ws";

type PeerEventListener = (peer: InterfacePeer) => void;

@Injectable()
export class PeerService {
  private readonly logger = new Logger(PeerService.name);

  private readonly eventListeners: Map<PeerEvent, Set<PeerEventListener>> = new Map();
  private readonly peersByPublicKey: Map<string, Set<string>> = new Map();
  private readonly publicKeyByPeerId: Map<string, string> = new Map();
  private readonly peerIdByClient: Map<WebSocket, string> = new Map();
  private readonly peers: Map<string, InterfacePeer> = new Map();
  private readonly peerIds: string[] = [];

  public onEvent(event: PeerEvent, listener: PeerEventListener): () => void {
    const listeners = this.eventListeners.get(event) ?? new Set<PeerEventListener>();

    listeners.add(listener);

    this.eventListeners.set(event, listeners);

    return () => {
      listeners.delete(listener);

      if (listeners.size === 0) {
        this.eventListeners.delete(event);
      }
    };
  }

  private emitEvent(event: PeerEvent, peer: InterfacePeer): void {
    const listeners = this.eventListeners.get(event);

    if (!listeners) return;

    for (const listener of listeners) {
      try {
        listener(peer);
      } catch (error) {
        this.logger.error(`Peer event listener failed (event=${event}, peerId=${peer.id})`, formatErrorForLog(error));
      }
    }
  }

  public addPeer(client: WebSocket): void {
    const peerId = crypto.randomUUID();

    this.peerIdByClient.set(client, peerId);

    this.peers.set(peerId, {
      id: peerId,
      socket: client,
      status: PeerStatusEnum.CONNECTED,
      connectedAt: new Date(),
    });

    this.peerIds.push(peerId);

    this.logger.debug(`Peer created (peerId=${peerId})`);
  }

  public removePeerById(id: string): void {
    const peer = this.peers.get(id);

    if (!peer) {
      return this.logger.warn(`Received removal for an unknown peer (peerId=${id})`);
    }

    const publicKey = this.publicKeyByPeerId.get(id);

    this.peers.delete(id);
    this.peerIdByClient.delete(peer.socket);

    if (publicKey) {
      const peerIds = this.peersByPublicKey.get(publicKey);

      peerIds?.delete(id);

      if (peerIds?.size === 0) {
        this.peersByPublicKey.delete(publicKey);
      }

      this.publicKeyByPeerId.delete(id);
    }

    const index = this.peerIds.indexOf(id);

    if (index !== -1) {
      this.peerIds.splice(index, 1);
    }

    this.logger.debug(`Peer removed (peerId=${id})`);

    this.emitEvent(PEER_EVENT.REMOVED, peer);
  }

  public removePeerByClient(client: WebSocket): void {
    const peerId = this.peerIdByClient.get(client);

    if (!peerId) {
      return this.logger.warn("Received disconnect for an unknown client");
    }

    this.removePeerById(peerId);
  }

  public findPeerByClient(client: WebSocket): InterfacePeer | null {
    return this.peers.get(this.peerIdByClient.get(client) ?? "") ?? null;
  }

  public findPeersByPublicKey(publicKey: Uint8Array): InterfacePeer[] {
    const peerIds = this.peersByPublicKey.get(toHex(publicKey)) ?? [];
    const peers: InterfacePeer[] = [];

    for (const id of peerIds) {
      const peer = this.peers.get(id);

      if (peer) peers.push(peer);
    }

    return peers;
  }

  public findAuthenticatedPeerByPublicKey(publicKey: Uint8Array): InterfacePeer | null {
    const peerIds = this.peersByPublicKey.get(toHex(publicKey)) ?? [];

    for (const id of peerIds) {
      const peer = this.peers.get(id);

      if (peer?.status === PeerStatusEnum.AUTHENTICATED) {
        return peer;
      }
    }

    return null;
  }

  public save(peer: InterfacePeer): void {
    const oldPeer = this.peers.get(peer.id);

    if (oldPeer === undefined) {
      throw new Error("peer not found.");
    }

    const oldPublicKey = this.publicKeyByPeerId.get(peer.id);
    const newPublicKey = peer.publicKey ? toHex(peer.publicKey) : undefined;

    if (oldPublicKey !== newPublicKey) {
      if (oldPublicKey) {
        const oldPeerIds = this.peersByPublicKey.get(oldPublicKey);

        oldPeerIds?.delete(peer.id);

        if (oldPeerIds?.size === 0) {
          this.peersByPublicKey.delete(oldPublicKey);
        }
      }

      if (newPublicKey) {
        const newPeerIds = this.peersByPublicKey.get(newPublicKey) ?? new Set<string>();

        newPeerIds.add(peer.id);

        this.peersByPublicKey.set(newPublicKey, newPeerIds);
        this.publicKeyByPeerId.set(peer.id, newPublicKey);
      } else {
        this.publicKeyByPeerId.delete(peer.id);
      }
    }

    this.peers.set(peer.id, peer);
  }

  public findAllPeers(start?: number, limit?: number): InterfacePeer[] {
    if (start === undefined || limit === undefined) {
      return [];
    }

    if (!Number.isInteger(start) || !Number.isInteger(limit) || start < 0 || limit <= 0) {
      return [];
    }

    this.logger.debug(`Listing peers (start=${start}, limit=${limit}, total=${this.peerIds.length})`);

    const peerIds = this.peerIds.slice(start, start + limit);
    const peers: InterfacePeer[] = [];

    for (const id of peerIds) {
      const peer = this.peers.get(id);

      if (peer) {
        peers.push(peer);
      }
    }

    return peers;
  }

  public sendPeerByPublicKey(publicKey: Uint8Array, requestId: string, client: WebSocket): void {
    const peer = this.findPeerByClient(client);

    if (peer === null) {
      throw new InvalidPeerException();
    }

    const authenticatedPeer = this.findAuthenticatedPeerByPublicKey(publicKey);

    this.send(peer, PEER_CONSTANT.FIND_PEER_BY_PUBLIC_KEY_RESPONSE, {
      requestId,
      publicKey,
      exist: authenticatedPeer !== null,
      id: authenticatedPeer?.id ?? null,
      connectedAt: authenticatedPeer?.connectedAt ?? null,
    });
  }

  public sendAllPeers(
    start: number | undefined,
    limit: number | undefined,
    requestId: string,
    client: WebSocket,
  ): void {
    const peer = this.findPeerByClient(client);

    if (peer === null) {
      throw new InvalidPeerException();
    }

    const peers = this.findAllPeers(start, limit);

    this.send(peer, PEER_CONSTANT.FIND_ALL_PEERS_RESPONSE, {
      requestId,
      peers: peers.map(({ publicKey, id, connectedAt }) => ({ publicKey, id, connectedAt })),
      limit,
      start,
    });
  }

  public send(peer: InterfacePeer, event: string, payload: object): void {
    const data = { ...payload, requestId: resolveRequestId(payload) };

    this.logger.verbose(`Sending WebSocket event (event=${event}, peerId=${peer.id})`);
    peer.socket.send(JSON.stringify({ event, data: bytesToHexDeep(data) }));
  }
}
