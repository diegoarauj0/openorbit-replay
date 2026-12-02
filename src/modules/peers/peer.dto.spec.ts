import { FindAllPeersDto, FindPeerByPublicKeyDto } from "./peer.dto.js";
import { validateSync } from "class-validator";

describe("PeerDto", () => {
  it("deve aceitar requestId omitido", () => {
    const findPeerByPublicKey = Object.assign(new FindPeerByPublicKeyDto(), { publicKey: Buffer.alloc(32) });
    const findAllPeers = new FindAllPeersDto();

    expect(validateSync(findPeerByPublicKey)).toHaveLength(0);
    expect(validateSync(findAllPeers)).toHaveLength(0);
  });
});
