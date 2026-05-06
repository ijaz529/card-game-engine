import { DynamicModule, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PassportModule } from '@nestjs/passport';
import { GameConfig } from '@card-game/core';
import { GAME_CONFIG, registerServerModule } from '@card-game/server';
import { User, UserSchema } from './schemas/user.schema';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './strategies/jwt.strategy';

@Module({})
export class AuthModule {
  static forRoot(config: GameConfig): DynamicModule {
    return {
      module: AuthModule,
      imports: [
        PassportModule.register({ defaultStrategy: 'jwt' }),
        MongooseModule.forFeature([{ name: User.name, schema: UserSchema }]),
      ],
      providers: [
        { provide: GAME_CONFIG, useValue: config },
        AuthService,
        JwtStrategy,
      ],
      controllers: [AuthController],
      exports: [AuthService],
    };
  }
}

registerServerModule('auth', AuthModule);
