import { DynamicModule, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { GameConfig } from '@card-game/core';
import { GAME_CONFIG, registerServerModule } from '@card-game/server';
import { CardEntity, CardSchema } from './schemas/card.schema';
import { MatchEntity, MatchSchema } from './schemas/match.schema';
import { ArcadeService } from './arcade.service';
import { ArcadeController } from './arcade.controller';
import { GameGateway } from './game.gateway';

@Module({})
export class ArcadeModule {
  static forRoot(config: GameConfig): DynamicModule {
    return {
      module: ArcadeModule,
      imports: [
        MongooseModule.forFeature([
          { name: CardEntity.name, schema: CardSchema },
          { name: MatchEntity.name, schema: MatchSchema },
        ]),
      ],
      providers: [
        { provide: GAME_CONFIG, useValue: config },
        ArcadeService,
        GameGateway,
      ],
      controllers: [ArcadeController],
      exports: [ArcadeService],
    };
  }
}

registerServerModule('arcade', ArcadeModule);
