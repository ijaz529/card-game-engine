import { DynamicModule, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { GameConfig } from '@card-game/core';
import { GAME_CONFIG, registerServerModule } from '@card-game/server';
import { ListingEntity, ListingSchema } from './schemas/listing.schema';
import { OwnedCardEntity, OwnedCardSchema } from '../../ultimate-team/server/schemas/owned-card.schema';
import { CardEntity, CardSchema } from '../../arcade/server/schemas/card.schema';
import { TransactionEntity, TransactionSchema } from '../../ultimate-team/server/schemas/transaction.schema';
import { UTService } from '../../ultimate-team/server/ut.service';
import { MarketplaceService } from './marketplace.service';
import { MarketplaceController } from './marketplace.controller';

@Module({})
export class MarketplaceModule {
  static forRoot(config: GameConfig): DynamicModule {
    return {
      module: MarketplaceModule,
      imports: [
        MongooseModule.forFeature([
          { name: ListingEntity.name, schema: ListingSchema },
          { name: OwnedCardEntity.name, schema: OwnedCardSchema },
          { name: CardEntity.name, schema: CardSchema },
          { name: TransactionEntity.name, schema: TransactionSchema },
        ]),
      ],
      providers: [
        { provide: GAME_CONFIG, useValue: config },
        UTService,
        MarketplaceService,
      ],
      controllers: [MarketplaceController],
      exports: [MarketplaceService],
    };
  }
}

registerServerModule('marketplace', MarketplaceModule);
