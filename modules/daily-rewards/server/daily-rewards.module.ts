import { DynamicModule, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { GameConfig } from '@card-game/core';
import { GAME_CONFIG, registerServerModule } from '@card-game/server';
import {
  DailyStreakEntity,
  DailyStreakSchema,
} from './schemas/daily-streak.schema';
import { DailyRewardsService } from './daily-rewards.service';
import { DailyRewardsController } from './daily-rewards.controller';

@Module({})
export class DailyRewardsModule {
  static forRoot(config: GameConfig): DynamicModule {
    return {
      module: DailyRewardsModule,
      imports: [
        MongooseModule.forFeature([
          { name: DailyStreakEntity.name, schema: DailyStreakSchema },
        ]),
      ],
      providers: [
        { provide: GAME_CONFIG, useValue: config },
        DailyRewardsService,
      ],
      controllers: [DailyRewardsController],
      exports: [DailyRewardsService],
    };
  }
}

registerServerModule('dailyRewards', DailyRewardsModule);
