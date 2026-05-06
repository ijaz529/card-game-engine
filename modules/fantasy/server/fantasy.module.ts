import { DynamicModule, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { GameConfig } from '@card-game/core';
import { GAME_CONFIG, registerServerModule } from '@card-game/server';
import { ContestEntity, ContestSchema } from './schemas/contest.schema';
import { EntryEntity, EntrySchema } from './schemas/entry.schema';
import { TransactionEntity, TransactionSchema } from '../../ultimate-team/server/schemas/transaction.schema';
import { FantasyService } from './fantasy.service';
import { FantasyController } from './fantasy.controller';

@Module({})
export class FantasyModule {
  static forRoot(config: GameConfig): DynamicModule {
    return {
      module: FantasyModule,
      imports: [
        MongooseModule.forFeature([
          { name: ContestEntity.name, schema: ContestSchema },
          { name: EntryEntity.name, schema: EntrySchema },
          { name: TransactionEntity.name, schema: TransactionSchema },
        ]),
      ],
      providers: [
        { provide: GAME_CONFIG, useValue: config },
        FantasyService,
      ],
      controllers: [FantasyController],
      exports: [FantasyService],
    };
  }
}

registerServerModule('fantasy', FantasyModule);
