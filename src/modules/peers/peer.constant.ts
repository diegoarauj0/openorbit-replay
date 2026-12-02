export const PEER_CONSTANT = {
  FIND_PEER_BY_PUBLIC_KEY_RESPONSE: "push.peer.find_peer_by_public_key",
  FIND_PEER_BY_PUBLIC_KEY: "reply.peer.find_peer_by_public_key",
  FIND_ALL_PEERS_RESPONSE: "push.peer.find_all_peers",
  FIND_ALL_PEERS: "reply.peer.find_all_peers",
};

export const PEER_EVENT = {
  REMOVED: "peer.removed",
} as const;

export type PeerEvent = (typeof PEER_EVENT)[keyof typeof PEER_EVENT];
