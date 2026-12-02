import { HexToBuffer } from "../../shared/decorators/transforms/hexToBuffer.decorator.js";
import { IsBuffer } from "../../shared/decorators/validators/isBuffer.decorator.js";
import { IsInt, IsNotEmpty, IsOptional, IsString, Min } from "class-validator";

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

  @IsOptional()
  @IsInt()
  @Min(0)
  public start: number = 0;

  @IsOptional()
  @IsInt()
  @Min(1)
  public limit: number = 10;
}
