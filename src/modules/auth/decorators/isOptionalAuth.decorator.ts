import { applyDecorators, SetMetadata } from "@nestjs/common";

export const IS_OPTIONAL_AUTH = "IS_OPTIONAL_AUTH";

export const isOptionalAuth = () => {
  return applyDecorators(SetMetadata(IS_OPTIONAL_AUTH, true));
};
