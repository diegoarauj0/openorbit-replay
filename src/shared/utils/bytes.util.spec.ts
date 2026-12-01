import { bytesToHexDeep, fromHex, isByteLike, isHex, toHex, toUint8Array } from "./bytes.util.js";

describe("bytes.util", () => {
  it("deve identificar valores byte-like", () => {
    expect(isByteLike(new Uint8Array([1]))).toBe(true);
    expect(isByteLike(new ArrayBuffer(2))).toBe(true);
    expect(isByteLike(Buffer.from([1, 2]))).toBe(true);
    expect(isByteLike("01")).toBe(false);
    expect(isByteLike(123)).toBe(false);
  });

  it("deve converter byte-like para Uint8Array", () => {
    expect(Array.from(toUint8Array(new Uint8Array([1, 2])))).toEqual([1, 2]);
    expect(Array.from(toUint8Array(new Uint8Array([1, 2, 3]).subarray(1)))).toEqual([2, 3]);
    expect(Array.from(toUint8Array(new ArrayBuffer(2)))).toEqual([0, 0]);
  });

  it("deve converter bytes para hex", () => {
    expect(toHex(new Uint8Array([255, 0, 16]))).toBe("ff0010");
  });

  it("deve converter hex para bytes", () => {
    expect(Array.from(fromHex("ff0010"))).toEqual([255, 0, 16]);
  });

  it("deve rejeitar hex inválido", () => {
    expect(isHex("ff00")).toBe(true);
    expect(isHex("ff0")).toBe(false);
    expect(isHex("zz")).toBe(false);
    expect(() => fromHex("zz")).toThrow("Invalid hexadecimal string.");
  });

  it("deve converter bytes para hex recursivamente", () => {
    const date = new Date("2026-01-01T00:00:00.000Z");

    expect(
      bytesToHexDeep({
        id: "1",
        payload: new Uint8Array([1, 2]),
        nested: [{ value: Buffer.from([3, 4]) }],
        date,
      }),
    ).toEqual({
      id: "1",
      payload: "0102",
      nested: [{ value: "0304" }],
      date,
    });
  });
});
