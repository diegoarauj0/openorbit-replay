import { validateSync } from "class-validator";
import { SendMessageDto } from "./message.dto.js";

describe("MessageDto", () => {
  it("deve aceitar requestId omitido", () => {
    const sendMessage = Object.assign(new SendMessageDto(), {
      to: Buffer.alloc(32),
      content: Buffer.from("content"),
    });

    expect(validateSync(sendMessage)).toHaveLength(0);
  });
});
