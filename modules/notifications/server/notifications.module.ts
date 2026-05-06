import { DynamicModule, Module } from '@nestjs/common';
import { GameConfig } from '@card-game/core';
import { GAME_CONFIG, registerServerModule } from '@card-game/server';
import { NotificationsService } from './notifications.service';

@Module({})
export class NotificationsModule {
  static forRoot(config: GameConfig): DynamicModule {
    return {
      module: NotificationsModule,
      providers: [
        { provide: GAME_CONFIG, useValue: config },
        NotificationsService,
      ],
      exports: [NotificationsService],
    };
  }
}

registerServerModule('notifications', NotificationsModule);
