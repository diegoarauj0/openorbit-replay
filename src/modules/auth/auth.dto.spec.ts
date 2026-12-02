import { AuthenticateDto, VerifyDto } from "./auth.dto.js";
import { validateSync } from "class-validator";

describe("AuthDto", () => {
  it("deve aceitar requestId omitido", () => {
    const authenticate = Object.assign(new AuthenticateDto(), { publicKey: Buffer.alloc(32) });
    const verify = Object.assign(new VerifyDto(), { decrypted: Buffer.alloc(32) });

    expect(validateSync(authenticate)).toHaveLength(0);
    expect(validateSync(verify)).toHaveLength(0);
  });
});
