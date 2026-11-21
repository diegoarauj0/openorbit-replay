import { registerDecorator, ValidationOptions, ValidationArguments } from "class-validator";

export function IsBuffer(options?: ValidationOptions): PropertyDecorator {
  return (target, propertyKey) => {
    registerDecorator({
      name: "isBuffer",
      target: target.constructor,
      propertyName: propertyKey.toString(),
      options,
      validator: {
        validate(value: unknown): boolean {
          return Buffer.isBuffer(value);
        },

        defaultMessage(args: ValidationArguments): string {
          return `${args.property} must be a Buffer`;
        },
      },
    });
  };
}
