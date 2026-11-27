import { HexToBuffer } from "../../shared/decorators/transforms/hexToBuffer.decorator.js";
import { IsBuffer } from "../../shared/decorators/validators/isBuffer.decorator.js";
import { IsNotEmpty, IsString } from "class-validator";

export class FindConnectionByPublicKeyDto {
  @IsString()
  @IsNotEmpty()
  public requestId: string;

  @HexToBuffer()
  @IsBuffer()
  @IsNotEmpty()
  public publicKey: Buffer<ArrayBuffer>;
}

export class FindAllConnectionsDto {
  @IsString()
  @IsNotEmpty()
  public requestId: string;

  public start: number;
  public limit: number;
}
