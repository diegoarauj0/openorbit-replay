import { IsBuffer } from "../../shared/decorators/validators/isBuffer.decorator.js";
import { IsNotEmpty, IsString } from "class-validator";

export class SendMessageDto {
  @IsString()
  @IsNotEmpty()
  public requestId: string;

  @IsBuffer()
  @IsNotEmpty()
  public to: Buffer<ArrayBuffer>;

  @IsBuffer()
  public content: Buffer<ArrayBuffer>;
}
