import { HexToBuffer } from "./hexToBuffer.decorator.js";
import { plainToInstance } from "class-transformer";

class TestDto {
  @HexToBuffer()
  public value!: unknown;
}

describe("HexToBuffer", () => {
  it("deve transformar hex string em Uint8Array", () => {
    const dto = plainToInstance(TestDto, { value: "0a0b" });

    expect(Array.from(dto.value as Uint8Array)).toEqual([10, 11]);
  });

  it("deve normalizar byte-like para Uint8Array", () => {
    const dto = plainToInstance(TestDto, { value: Buffer.from([1, 2]) });

    expect(dto.value).toBeInstanceOf(Uint8Array);
    expect(Array.from(dto.value as Uint8Array)).toEqual([1, 2]);
  });

  it("deve manter valor quando não for hex nem byte-like", () => {
    const dto = plainToInstance(TestDto, { value: "invalid" });

    expect(dto.value).toBe("invalid");
  });
});
