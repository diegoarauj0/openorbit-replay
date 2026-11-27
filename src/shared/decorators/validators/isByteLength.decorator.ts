import { registerDecorator, ValidationOptions, ValidationArguments } from "class-validator";
import { isByteLike, toUint8Array } from "../../utils/bytes.util.js";

export function IsByteLength(options: Partial<ValidationOptions> & { max: number }): PropertyDecorator {
  return (target, propertyKey) => {
    registerDecorator({
      name: "IsByteLength",
      target: target.constructor,
      propertyName: propertyKey.toString(),
      options,
      validator: {
        validate(value: unknown): boolean {
          if (!isByteLike(value)) return false;

          return toUint8Array(value).length <= options.max;
        },

        defaultMessage(args: ValidationArguments): string {
          return `${args.property} length max ${options.max}`;
        },
      },
    });
  };
}
