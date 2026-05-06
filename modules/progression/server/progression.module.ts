import { DynamicModule, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { GameConfig } from '@card-game/core';
import { GAME_CONFIG, registerServerModule } from '@card-game/server';
import { SeasonEntity, SeasonSchema } from './schemas/season.schema';
import { ProgressionService } from './progression.service';
import { ProgressionController } from './progression.controller';

@Module({})
export class ProgressionModule {
  static forRoot(config: GameConfig): DynamicModule {
    return {
      module: ProgressionModule,
      imports: [
        MongooseModule.forFeature([
          { name: SeasonEntity.name, schema: SeasonSchema },
        ]),
      ],
      providers: [
        { provide: GAME_CONFIG, useValue: config },
        ProgressionService,
      ],
      controllers: [ProgressionController],
      exports: [ProgressionService],
    };
  }
}

registerServerModule('progression', ProgressionModule);
