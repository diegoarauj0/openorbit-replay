import { IsByteLength } from "./isByteLength.decorator.js";
import { validateSync } from "class-validator";

class TestDto {
  @IsByteLength({ max: 2 })
  public value!: unknown;
}

describe("IsByteLength", () => {
  it("deve aceitar byte-like com tamanho dentro do limite", () => {
    const dto = new TestDto();
    dto.value = new Uint8Array([1, 2]);

    expect(validateSync(dto)).toHaveLength(0);
  });

  it("deve rejeitar byte-like acima do limite", () => {
    const dto = new TestDto();
    dto.value = new Uint8Array([1, 2, 3]);

    const errors = validateSync(dto);

    expect(errors).toHaveLength(1);
    expect(errors[0].constraints?.IsByteLength).toBe("value length max 2");
  });

  it("deve rejeitar valor que não é byte-like", () => {
    const dto = new TestDto();
    dto.value = "abc";

    expect(validateSync(dto)).toHaveLength(1);
  });
});
