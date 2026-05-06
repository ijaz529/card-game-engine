// ─── Config ───
export { CoreModule } from './config/core.module';
export {
  GAME_CONFIG,
  getEnabledServerModules,
  registerServerModule,
} from './config/module-loader';
export type { FeatureModule } from './config/module-loader';

// ─── Guards ───
export { JwtAuthGuard } from './common/guards/jwt-auth.guard';
export { WsAuthGuard } from './common/guards/ws-auth.guard';

// ─── Decorators ───
export { CurrentUser } from './common/decorators/current-user.decorator';

// ─── Pipes ───
export { createValidationPipe } from './common/pipes/validation.pipe';

// ─── Database ───
export { BaseDocument, BASE_SCHEMA_OPTIONS } from './database/base.schema';
export { seedCards } from './database/seed';
export type { SeedOptions } from './database/seed';
