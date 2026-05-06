import { DynamicModule, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { GameConfig } from '@card-game/core';
import { GAME_CONFIG, registerServerModule } from '@card-game/server';
import {
  AchievementProgressEntity,
  AchievementProgressSchema,
} from './schemas/achievement-progress.schema';
import { AchievementsService } from './achievements.service';
import { AchievementsController } from './achievements.controller';

@Module({})
export class AchievementsModule {
  static forRoot(config: GameConfig): DynamicModule {
    return {
      module: AchievementsModule,
      imports: [
        MongooseModule.forFeature([
          {
            name: AchievementProgressEntity.name,
            schema: AchievementProgressSchema,
          },
        ]),
      ],
      providers: [
        { provide: GAME_CONFIG, useValue: config },
        AchievementsService,
      ],
      controllers: [AchievementsController],
      exports: [AchievementsService],
    };
  }
}

registerServerModule('achievements', AchievementsModule);
