import { DynamicModule, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { GameConfig } from '@card-game/core';
import { GAME_CONFIG, registerServerModule } from '@card-game/server';
import {
  TournamentEntity,
  TournamentSchema,
} from './schemas/tournament.schema';
import { TournamentService } from './tournament.service';
import { TournamentController } from './tournament.controller';
import { TournamentGateway } from './tournament.gateway';

@Module({})
export class TournamentModule {
  static forRoot(config: GameConfig): DynamicModule {
    return {
      module: TournamentModule,
      imports: [
        MongooseModule.forFeature([
          { name: TournamentEntity.name, schema: TournamentSchema },
        ]),
      ],
      providers: [
        { provide: GAME_CONFIG, useValue: config },
        TournamentService,
        TournamentGateway,
      ],
      controllers: [TournamentController],
      exports: [TournamentService],
    };
  }
}

registerServerModule('tournaments', TournamentModule);
