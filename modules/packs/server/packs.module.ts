import { DynamicModule, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { GameConfig } from '@card-game/core';
import { GAME_CONFIG, registerServerModule } from '@card-game/server';
import { CardEntity, CardSchema } from '../../arcade/server/schemas/card.schema';
import { OwnedCardEntity, OwnedCardSchema } from '../../ultimate-team/server/schemas/owned-card.schema';
import { TransactionEntity, TransactionSchema } from '../../ultimate-team/server/schemas/transaction.schema';
import { UTService } from '../../ultimate-team/server/ut.service';
import { SquadEntity, SquadSchema } from '../../ultimate-team/server/schemas/squad.schema';
import { PacksService } from './packs.service';
import { PacksController } from './packs.controller';

@Module({})
export class PacksModule {
  static forRoot(config: GameConfig): DynamicModule {
    return {
      module: PacksModule,
      imports: [
        MongooseModule.forFeature([
          { name: CardEntity.name, schema: CardSchema },
          { name: OwnedCardEntity.name, schema: OwnedCardSchema },
          { name: TransactionEntity.name, schema: TransactionSchema },
          { name: SquadEntity.name, schema: SquadSchema },
        ]),
      ],
      providers: [
        { provide: GAME_CONFIG, useValue: config },
        UTService,
        PacksService,
      ],
      controllers: [PacksController],
      exports: [PacksService],
    };
  }
}

registerServerModule('packs', PacksModule);
