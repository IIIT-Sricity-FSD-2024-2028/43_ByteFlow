import { Body, Controller, Get, HttpCode, Module, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, DuringOnboarding, RequireRoles } from '../rbac/decorators';
import { Role } from '../rbac/roles';
import { User } from '../users/user.entity';
import { ChangesDto, OutcomeDto, ReasonDto, RequestDto, TermsDto } from './dto';
import { SupervisionService } from './supervision.service';

const Id = () => Param('id', ParseIntPipe);

@ApiTags('Farmer supervision')
@ApiCookieAuth()
@DuringOnboarding(Role.Farmer)
@Controller('farmer/supervision')
export class FarmerSupervisionController {
  constructor(private readonly supervision: SupervisionService) {}

  @Get()
  @ApiOperation({ summary: 'Access stage, requests, agreements and payments' })
  overview(@CurrentUser() user: User) {
    return this.supervision.overview(user);
  }

  @Get('supervisors')
  supervisors(@CurrentUser() user: User) {
    return this.supervision.discover(user);
  }

  @Get('supervisors/:id')
  supervisor(@CurrentUser() user: User, @Id() id: number) {
    return this.supervision.profile(user, id);
  }

  @Post('requests')
  request(@CurrentUser() user: User, @Body() dto: RequestDto) {
    return this.supervision.request(user, dto);
  }

  @Post('requests/:id/resubmit') @HttpCode(200)
  resubmit(@CurrentUser() user: User, @Id() id: number, @Body() dto: TermsDto) {
    return this.supervision.resubmit(user, id, dto);
  }

  @Post('requests/:id/request-again')
  again(@CurrentUser() user: User, @Id() id: number) {
    return this.supervision.requestAgain(user, id);
  }

  @Post('requests/:id/cancel') @HttpCode(200)
  cancel(@CurrentUser() user: User, @Id() id: number, @Body() dto: ReasonDto) {
    return this.supervision.farmerCancel(user, id, dto.reason);
  }

  @Post('requests/:id/payments') @HttpCode(200)
  @ApiOperation({ summary: 'Open (or reopen) a demonstration payment attempt' })
  pay(@CurrentUser() user: User, @Id() id: number) {
    return this.supervision.startPayment(user, id);
  }

  @Post('payments/:id/complete') @HttpCode(200)
  @ApiOperation({ summary: 'Simulate the outcome of an attempt; no money moves' })
  complete(@CurrentUser() user: User, @Id() id: number, @Body() dto: OutcomeDto) {
    return this.supervision.completePayment(user, id, dto.outcome);
  }
}

// Only verified supervisors: an unverified or suspended one cannot see or answer requests.
@ApiTags('Supervisor requests')
@ApiCookieAuth()
@RequireRoles(Role.Supervisor)
@Controller('supervisor/supervision')
export class SupervisorSupervisionController {
  constructor(private readonly supervision: SupervisionService) {}

  @Get()
  incoming(@CurrentUser() user: User) {
    return this.supervision.incoming(user);
  }

  @Post(':id/accept') @HttpCode(200)
  accept(@CurrentUser() user: User, @Id() id: number) {
    return this.supervision.accept(user, id);
  }

  @Post(':id/reject') @HttpCode(200)
  reject(@CurrentUser() user: User, @Id() id: number, @Body() dto: ReasonDto) {
    return this.supervision.decline(user, id, 'rejected', dto.reason);
  }

  @Post(':id/request-changes') @HttpCode(200)
  changes(@CurrentUser() user: User, @Id() id: number, @Body() dto: ChangesDto) {
    return this.supervision.decline(user, id, 'changes_requested', dto.reason);
  }

  @Post(':id/cancel') @HttpCode(200)
  cancel(@CurrentUser() user: User, @Id() id: number, @Body() dto: ReasonDto) {
    return this.supervision.supervisorCancel(user, id, dto.reason);
  }
}

@Module({ controllers: [FarmerSupervisionController, SupervisorSupervisionController], providers: [SupervisionService] })
export class SupervisionModule {}
