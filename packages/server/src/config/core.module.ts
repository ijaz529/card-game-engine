import { DynamicModule, Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { GameConfig } from '@card-game/core';
import { GAME_CONFIG } from './module-loader';

/**
 * Core module that provides shared infrastructure:
 * - Game config injection
 * - MongoDB connection
 * - JWT configuration
 * - Rate limiting
 */
@Global()
@Module({})
export class CoreModule {
  static forRoot(config: GameConfig, options: {
    mongoUri: string;
    jwtSecret: string;
    jwtExpiresIn?: string;
    throttleTtl?: number;
    throttleLimit?: number;
  }): DynamicModule {
    return {
      module: CoreModule,
      imports: [
        MongooseModule.forRoot(options.mongoUri),
        JwtModule.register({
          secret: options.jwtSecret,
          signOptions: { expiresIn: options.jwtExpiresIn || '15m' },
        }),
        ThrottlerModule.forRoot({
          throttlers: [
            {
              ttl: options.throttleTtl || 60000,
              limit: options.throttleLimit || 60,
            },
          ],
        }),
      ],
      providers: [
        {
          provide: GAME_CONFIG,
          useValue: config,
        },
      ],
      exports: [GAME_CONFIG, JwtModule],
    };
  }
}
