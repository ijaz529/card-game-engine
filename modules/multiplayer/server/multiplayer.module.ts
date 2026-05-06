import { DynamicModule, Module } from '@nestjs/common';
import { GameConfig } from '@card-game/core';
import { GAME_CONFIG } from '@card-game/server';
import { MultiplayerGateway } from './multiplayer.gateway';

@Module({})
export class MultiplayerModule {
  static forRoot(config: GameConfig): DynamicModule {
    return {
      module: MultiplayerModule,
      providers: [
        {
          provide: GAME_CONFIG,
          useValue: config,
        },
        MultiplayerGateway,
      ],
      exports: [MultiplayerGateway],
    };
  }
}
