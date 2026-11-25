import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { Roles } from "../common/decorators/roles.decorator";
import { UserRole } from "../common/enums/role.enum";
import { RolesGuard } from "../common/guards/roles.guard";
import { CoordinatesDto, ConfirmFarmLocationDto, SendWarningDto } from "./dto/farm-weather.dto";
import { FarmLocationService } from "./farm-location.service";
import { FarmWeatherService } from "./farm-weather.service";

// Not behind FarmerOnboardingGuard: a safety warning must reach a farmer who
// has not finished paying. The caller always comes from the signed token.
@ApiTags("Farm Weather")
@ApiBearerAuth("x-role")
@Controller("farm-weather")
@UseGuards(RolesGuard)
export class FarmWeatherController {
  constructor(
    private readonly weather: FarmWeatherService,
    private readonly locations: FarmLocationService,
  ) {}

  @Get("farmers")
  @Roles(UserRole.SUPERVISOR)
  @ApiOperation({ summary: "Supervised farmers with the weather risk at each farm" })
  list(@Headers("x-user-id") userId: string) {
    return this.weather.listSupervisedFarmers(Number(userId));
  }

  @Get("farmers/:id")
  @Roles(UserRole.SUPERVISOR)
  @ApiOperation({ summary: "A supervised farmer's farm, crops, weather and warnings" })
  details(@Headers("x-user-id") userId: string, @Param("id", ParseIntPipe) id: number) {
    return this.weather.getFarmerDetails(Number(userId), id);
  }

  @Post("farmers/:id/warnings")
  @Roles(UserRole.SUPERVISOR)
  @ApiOperation({ summary: "Warn a supervised farmer about the weather" })
  warn(
    @Headers("x-user-id") userId: string,
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: SendWarningDto,
  ) {
    return this.weather.sendWarning(Number(userId), id, dto);
  }

  @Get("my-warnings")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "My unexpired weather warnings" })
  myWarnings(@Headers("x-user-id") userId: string) {
    return this.weather.getMyWarnings(Number(userId));
  }

  @Patch("my-warnings/:id/acknowledge")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Acknowledge a weather warning" })
  acknowledge(@Headers("x-user-id") userId: string, @Param("id", ParseIntPipe) id: number) {
    return this.weather.acknowledge(Number(userId), id);
  }

  @Put("my-location")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Share the exact position of my farm" })
  saveLocation(@Headers("x-user-id") userId: string, @Body() dto: CoordinatesDto) {
    return this.locations.saveGps(Number(userId), dto);
  }

  // ------------------------------------------------------------------
  // Farm location: the authoritative source for supervisor discovery
  // ------------------------------------------------------------------

  @Get("farm-location")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "My confirmed farm location (or null)" })
  getFarmLocation(@Headers("x-user-id") userId: string) {
    return this.locations.getConfirmed(Number(userId));
  }

  @Put("farm-location")
  @Roles(UserRole.FARMER)
  @ApiOperation({
    summary:
      "Confirm my farm location — the coordinates supervisor discovery measures from",
  })
  confirmFarmLocation(
    @Headers("x-user-id") userId: string,
    @Body() dto: ConfirmFarmLocationDto,
  ) {
    // The identity comes from the header/token, never from the body.
    return this.locations.confirm(Number(userId), dto);
  }
}
