import { WsValidationPipe } from "./wsValidation.pipe.js";
import { IsNotEmpty, IsString } from "class-validator";
import { WsException } from "@nestjs/websockets";
import { ValidationException } from "../exceptions/validation.exception.js";

class TestDto {
  @IsString()
  @IsNotEmpty()
  public name!: string;
}

describe("WsValidationPipe", () => {
  it("deve transformar e validar payload válido", async () => {
    const pipe = new WsValidationPipe();

    await expect(pipe.transform({ name: "ok" }, { metatype: TestDto, type: "body" })).resolves.toEqual({
      name: "ok",
    });
  });

  it("deve lançar WsException com payload formatado quando inválido", async () => {
    const pipe = new WsValidationPipe();

    await expect(pipe.transform({ name: "" }, { metatype: TestDto, type: "body" })).rejects.toSatisfy(
      (error: unknown) => {
        if (!(error instanceof WsException)) return false;

        expect(error.getError()).toEqual({
          type: ValidationException.type,
          message: ValidationException.message,
          details: [
            {
              property: "name",
              constraints: ["name should not be empty"],
            },
          ],
        });

        return true;
      },
    );
  });
});
