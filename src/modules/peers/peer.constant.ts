export const PEER_CONSTANT = {
  LOOKUP: "reply.peer.lookup",
  LOOKUP_RESULT: "push.peer.lookup",
  LIST: "reply.peer.list",
  LIST_RESULT: "push.peer.list",
};

export const PEER_EVENT = {
  REMOVED: "peer.removed",
} as const;

export type PeerEvent = (typeof PEER_EVENT)[keyof typeof PEER_EVENT];
