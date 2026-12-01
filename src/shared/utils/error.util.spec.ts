import { formatErrorForLog } from "./error.util.js";

describe("error.util", () => {
  it("deve retornar stack quando error for Error com stack", () => {
    const error = new Error("boom");
    error.stack = "stack-trace";

    expect(formatErrorForLog(error)).toBe("stack-trace");
  });

  it("deve retornar mensagem string do Error quando não houver stack", () => {
    const error = new Error("boom");
    error.stack = undefined;

    expect(formatErrorForLog(error)).toBe("Error: boom");
  });

  it("deve converter valores não-Error para string", () => {
    expect(formatErrorForLog("falha")).toBe("falha");
    expect(formatErrorForLog(404)).toBe("404");
  });
});
