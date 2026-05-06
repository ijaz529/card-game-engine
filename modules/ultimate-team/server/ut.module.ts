import { DynamicModule, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { GameConfig } from '@card-game/core';
import { GAME_CONFIG, registerServerModule } from '@card-game/server';
import { OwnedCardEntity, OwnedCardSchema } from './schemas/owned-card.schema';
import { SquadEntity, SquadSchema } from './schemas/squad.schema';
import { TransactionEntity, TransactionSchema } from './schemas/transaction.schema';
import { CardEntity, CardSchema } from '../../arcade/server/schemas/card.schema';
import { UTService } from './ut.service';
import { UTController } from './ut.controller';

@Module({})
export class UTModule {
  static forRoot(config: GameConfig): DynamicModule {
    return {
      module: UTModule,
      imports: [
        MongooseModule.forFeature([
          { name: OwnedCardEntity.name, schema: OwnedCardSchema },
          { name: SquadEntity.name, schema: SquadSchema },
          { name: TransactionEntity.name, schema: TransactionSchema },
          { name: CardEntity.name, schema: CardSchema },
        ]),
      ],
      providers: [
        { provide: GAME_CONFIG, useValue: config },
        UTService,
      ],
      controllers: [UTController],
      exports: [UTService],
    };
  }
}

registerServerModule('ultimate-team', UTModule);
