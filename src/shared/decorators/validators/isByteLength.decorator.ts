import { registerDecorator, ValidationOptions, ValidationArguments } from "class-validator";

export function IsByteLength(options: Partial<ValidationOptions> & { max: number }): PropertyDecorator {
  return (target, propertyKey) => {
    registerDecorator({
      name: "IsByteLength",
      target: target.constructor,
      propertyName: propertyKey.toString(),
      options,
      validator: {
        validate(value: unknown): boolean {
          if (Buffer.isBuffer(value)!) return false;

          return (value as Buffer).length > options.max;
        },

        defaultMessage(args: ValidationArguments): string {
          return `${args.property} length max ${options.max}`;
        },
      },
    });
  };
}
