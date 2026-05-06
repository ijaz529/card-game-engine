import { DynamicModule, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { GameConfig } from '@card-game/core';
import { GAME_CONFIG, registerServerModule } from '@card-game/server';
import { TransactionEntity, TransactionSchema } from '../../ultimate-team/server/schemas/transaction.schema';
import { IAPService } from './iap.service';
import { IAPController } from './iap.controller';

@Module({})
export class IAPModule {
  static forRoot(config: GameConfig): DynamicModule {
    return {
      module: IAPModule,
      imports: [
        MongooseModule.forFeature([
          { name: TransactionEntity.name, schema: TransactionSchema },
        ]),
      ],
      providers: [
        { provide: GAME_CONFIG, useValue: config },
        IAPService,
      ],
      controllers: [IAPController],
      exports: [IAPService],
    };
  }
}

registerServerModule('iap', IAPModule);
