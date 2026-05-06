import { DynamicModule, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { GameConfig } from '@card-game/core';
import { GAME_CONFIG, registerServerModule } from '@card-game/server';
import { FriendshipEntity, FriendshipSchema } from './schemas/friendship.schema';
import { SocialService } from './social.service';
import { SocialController } from './social.controller';
import { SocialGateway } from './social.gateway';

@Module({})
export class SocialModule {
  static forRoot(config: GameConfig): DynamicModule {
    return {
      module: SocialModule,
      imports: [
        MongooseModule.forFeature([
          { name: FriendshipEntity.name, schema: FriendshipSchema },
        ]),
      ],
      providers: [
        { provide: GAME_CONFIG, useValue: config },
        SocialService,
        SocialGateway,
      ],
      controllers: [SocialController],
      exports: [SocialService],
    };
  }
}

registerServerModule('social', SocialModule);
