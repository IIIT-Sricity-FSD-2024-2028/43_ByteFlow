import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, DuringOnboarding } from '../rbac/decorators';
import { Role } from '../rbac/roles';
import { User } from '../users/user.entity';
import { AboutDto, FarmDto, LocationDto } from './farmer.dto';
import { FarmerService } from './farmer.service';

@ApiTags('Farmer onboarding')
@ApiCookieAuth()
@DuringOnboarding(Role.Farmer)
@Controller('farmer')
export class FarmerController {
  constructor(private readonly farmers: FarmerService) {}

  @Get('onboarding')
  @ApiOperation({ summary: 'Stage, saved profile and farm location' })
  get(@CurrentUser() user: User) {
    return this.farmers.onboarding(user.id);
  }

  @Put('profile/about')
  about(@CurrentUser() user: User, @Body() dto: AboutDto) {
    return this.farmers.saveAbout(user.id, dto);
  }

  @Put('profile/farm')
  farm(@CurrentUser() user: User, @Body() dto: FarmDto) {
    return this.farmers.saveFarm(user.id, dto);
  }

  @Put('location')
  location(@CurrentUser() user: User, @Body() dto: LocationDto) {
    return this.farmers.saveLocation(user.id, dto);
  }
}
