import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { AuthUser } from '@card-game/core';
import { JwtAuthGuard, CurrentUser } from '@card-game/server';
import { AuthService } from './auth.service';
import { SignUpDto, SignInDto, AuthResponse, TokenPair } from '../types';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(@Body() dto: SignUpDto): Promise<AuthResponse> {
    return this.authService.signUp(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: SignInDto): Promise<AuthResponse> {
    return this.authService.signIn(dto);
  }

  @Post('google')
  @HttpCode(HttpStatus.OK)
  async google(@Body('idToken') idToken: string): Promise<AuthResponse> {
    return this.authService.signInWithGoogle(idToken);
  }

  @Post('apple')
  @HttpCode(HttpStatus.OK)
  async apple(@Body('identityToken') identityToken: string): Promise<AuthResponse> {
    return this.authService.signInWithApple(identityToken);
  }

  @Post('guest')
  @HttpCode(HttpStatus.OK)
  async guest(): Promise<AuthResponse> {
    return this.authService.guestSignIn();
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Body('refreshToken') refreshToken: string): Promise<TokenPair> {
    return this.authService.refreshToken(refreshToken);
  }

  @Post('signout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async signout(@CurrentUser('id') userId: string): Promise<{ success: boolean }> {
    await this.authService.signOut(userId);
    return { success: true };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@CurrentUser('id') userId: string): Promise<AuthUser> {
    return this.authService.getProfile(userId);
  }

  @Delete('account')
  @UseGuards(JwtAuthGuard)
  async deleteAccount(@CurrentUser('id') userId: string): Promise<{ success: boolean }> {
    await this.authService.deleteAccount(userId);
    return { success: true };
  }
}
