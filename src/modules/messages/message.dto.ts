import { HexToBuffer } from "../../shared/decorators/transforms/hexToBuffer.decorator.js";
import { IsBuffer } from "../../shared/decorators/validators/isBuffer.decorator.js";
import { IsNotEmpty, IsString } from "class-validator";

export class SendMessageDto {
  @IsString()
  @IsNotEmpty()
  public requestId: string;

  @HexToBuffer()
  @IsBuffer()
  @IsNotEmpty()
  public to: Buffer<ArrayBuffer>;

  @HexToBuffer()
  @IsBuffer()
  @IsNotEmpty()
  public content: Buffer<ArrayBuffer>;
}
