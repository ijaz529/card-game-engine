import { DynamicModule, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { GameConfig } from '@card-game/core';
import { GAME_CONFIG, registerServerModule } from '@card-game/server';
import { WagerEntity, WagerSchema } from './schemas/wager.schema';
import { WagersService } from './wagers.service';
import { WagersController } from './wagers.controller';

@Module({})
export class WagersModule {
  static forRoot(config: GameConfig): DynamicModule {
    return {
      module: WagersModule,
      imports: [
        MongooseModule.forFeature([
          { name: WagerEntity.name, schema: WagerSchema },
        ]),
      ],
      providers: [
        { provide: GAME_CONFIG, useValue: config },
        WagersService,
      ],
      controllers: [WagersController],
      exports: [WagersService],
    };
  }
}

registerServerModule('wagers', WagersModule);
