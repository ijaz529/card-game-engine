import { ValidationPipe as NestValidationPipe } from '@nestjs/common';

/**
 * Pre-configured validation pipe with whitelist and transform enabled.
 */
export function createValidationPipe(): NestValidationPipe {
  return new NestValidationPipe({
    whitelist: true,
    transform: true,
    forbidNonWhitelisted: true,
    transformOptions: {
      enableImplicitConversion: true,
    },
  });
}
