import { DynamicModule, Module } from '@nestjs/common';
import { GameConfig } from '@card-game/core';
import { GAME_CONFIG } from '@card-game/server';
import { MatchmakingGateway } from './matchmaking.gateway';
import { MatchmakingService } from './matchmaking.service';

@Module({})
export class MatchmakingModule {
  static forRoot(config: GameConfig): DynamicModule {
    return {
      module: MatchmakingModule,
      providers: [
        {
          provide: GAME_CONFIG,
          useValue: config,
        },
        MatchmakingService,
        MatchmakingGateway,
      ],
      exports: [MatchmakingService],
    };
  }
}
