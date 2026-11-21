import { IsByteLength } from "../../shared/decorators/validators/isByteLength.decorator.js";
import { IsBuffer } from "../../shared/decorators/validators/isBuffer.decorator.js";
import { IsNotEmpty, IsString } from "class-validator";

export class AuthenticateDto {
  @IsString()
  @IsNotEmpty()
  public requestId: string;

  @IsBuffer()
  @IsNotEmpty()
  @IsByteLength({ max: 32 })
  public publicKey: Buffer<ArrayBuffer>;
}

export class VerifyDto {
  @IsString()
  @IsNotEmpty()
  public requestId: string;

  @IsBuffer()
  @IsNotEmpty()
  @IsByteLength({ max: 64 })
  public decrypted: Buffer<ArrayBuffer>;
}
