import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard, CurrentUser } from '@card-game/server';
import { SocialService } from './social.service';

interface SendRequestDto {
  toUserId: string;
  toUsername: string;
}

interface CreateInviteDto {
  formatKey: string;
  deckSize: number;
}

@Controller('friends')
@UseGuards(JwtAuthGuard)
export class SocialController {
  constructor(private readonly socialService: SocialService) {}

  @Post('request')
  async sendRequest(
    @CurrentUser('id') userId: string,
    @CurrentUser('username') username: string,
    @Body() dto: SendRequestDto,
  ) {
    const friendship = await this.socialService.sendFriendRequest(
      userId,
      username ?? 'Player',
      dto.toUserId,
      dto.toUsername,
    );
    return { data: friendship };
  }

  @Post('request/:id/accept')
  async acceptRequest(
    @CurrentUser('id') userId: string,
    @Param('id') requestId: string,
  ) {
    const friendship = await this.socialService.acceptRequest(userId, requestId);
    return { data: friendship };
  }

  @Post('request/:id/decline')
  async declineRequest(
    @CurrentUser('id') userId: string,
    @Param('id') requestId: string,
  ) {
    const friendship = await this.socialService.declineRequest(userId, requestId);
    return { data: friendship };
  }

  @Post('request/:id/cancel')
  async cancelRequest(
    @CurrentUser('id') userId: string,
    @Param('id') requestId: string,
  ) {
    const friendship = await this.socialService.cancelRequest(userId, requestId);
    return { data: friendship };
  }

  @Get()
  async getFriends(@CurrentUser('id') userId: string) {
    const friends = await this.socialService.getFriends(userId);
    return { data: friends };
  }

  @Get('requests')
  async getPendingRequests(@CurrentUser('id') userId: string) {
    const requests = await this.socialService.getPendingRequests(userId);
    return { data: requests };
  }

  @Delete(':id')
  async removeFriend(
    @CurrentUser('id') userId: string,
    @Param('id') friendId: string,
  ) {
    await this.socialService.removeFriend(userId, friendId);
    return { data: { removed: true } };
  }

  @Post('invite')
  createInvite(
    @CurrentUser('id') userId: string,
    @CurrentUser('username') username: string,
    @Body() dto: CreateInviteDto,
  ) {
    const invite = this.socialService.createGameInvite(
      userId,
      username ?? 'Player',
      dto.formatKey,
      dto.deckSize,
    );
    return { data: invite };
  }

  @Post('invite/:code/join')
  joinInvite(
    @CurrentUser('id') userId: string,
    @Param('code') code: string,
  ) {
    const invite = this.socialService.joinGameInvite(userId, code);
    return { data: invite };
  }
}
