import { Transform } from "class-transformer";
import { fromHex, isByteLike, isHex, toUint8Array } from "../../utils/bytes.util.js";

export function HexToBuffer(): PropertyDecorator {
  return Transform(({ value }) => {
    if (isByteLike(value)) return toUint8Array(value);
    if (isHex(value)) return fromHex(value);

    return value;
  });
}
