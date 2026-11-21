import { IsNotEmpty, IsString } from "class-validator";

export class FindConnectionByPublicKeyDto {
  @IsString()
  @IsNotEmpty()
  public requestId: string;

  public publicKey: Buffer<ArrayBuffer>;
}

export class FindAllConnectionsDto {
  @IsString()
  @IsNotEmpty()
  public requestId: string;

  public start: number;
  public limit: number;
}
