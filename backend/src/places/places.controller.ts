import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { PlaceSearchDto, PointDto } from '../farmer/farmer.dto';
import { DuringOnboarding } from '../rbac/decorators';
import { Role } from '../rbac/roles';
import { PlacesService } from './places.service';

// POST keeps search text and coordinates out of request URLs and their logs.
@ApiTags('Places')
@ApiCookieAuth()
@DuringOnboarding(Role.Farmer, Role.Worker, Role.Supervisor)
@Controller('places')
export class PlacesController {
  constructor(private readonly places: PlacesService) {}

  @Post('search')
  @HttpCode(200)
  search(@Body() { query }: PlaceSearchDto) {
    return this.places.search(query);
  }

  @Post('reverse')
  @HttpCode(200)
  reverse(@Body() { latitude, longitude }: PointDto) {
    return this.places.reverse(latitude, longitude);
  }
}
