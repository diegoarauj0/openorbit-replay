import { IsBuffer } from "./isBuffer.decorator.js";
import { validateSync } from "class-validator";

class TestDto {
  @IsBuffer()
  public value!: unknown;
}

describe("IsBuffer", () => {
  it("deve aceitar valores byte-like", () => {
    const dto = new TestDto();
    dto.value = new Uint8Array([1, 2]);

    expect(validateSync(dto)).toHaveLength(0);
  });

  it("deve rejeitar byte-like vazio", () => {
    const dto = new TestDto();
    dto.value = new Uint8Array(0);

    const errors = validateSync(dto);

    expect(errors).toHaveLength(1);
    expect(errors[0].constraints?.isBuffer).toBe("value must be a hex string");
  });

  it("deve rejeitar valores que não são byte-like", () => {
    const dto = new TestDto();
    dto.value = "not-buffer";

    const errors = validateSync(dto);

    expect(errors).toHaveLength(1);
    expect(errors[0].constraints?.isBuffer).toBe("value must be a hex string");
  });
});
