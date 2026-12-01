import { HexToBuffer } from "../../shared/decorators/transforms/hexToBuffer.decorator.js";
import { IsBuffer } from "../../shared/decorators/validators/isBuffer.decorator.js";
import { IsNotEmpty, IsString } from "class-validator";

export class FindPeerByPublicKeyDto {
  @IsString()
  @IsNotEmpty()
  public requestId: string;

  @HexToBuffer()
  @IsBuffer()
  @IsNotEmpty()
  public publicKey: Uint8Array;
}

export class FindAllPeersDto {
  @IsString()
  @IsNotEmpty()
  public requestId: string;

  public start: number;
  public limit: number;
}
