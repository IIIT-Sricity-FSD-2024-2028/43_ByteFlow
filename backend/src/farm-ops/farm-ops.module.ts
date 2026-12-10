import { Body, Controller, Delete, Get, HttpCode, Module, NotFoundException, Param, ParseIntPipe, Post, Put, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { supervisedFarmers } from '../crops/supervising';
import { AllowReadOnly, CurrentUser, RequirePermission, RequireRoles, SignedIn } from '../rbac/decorators';
import { Permission, Role } from '../rbac/roles';
import { User } from '../users/user.entity';
import { CareService, MAX_PHOTO_BYTES } from './care.service';
import { fail, names, once } from './common';
import * as D from './dto';
import { VisitReport, WageRule } from './farm-ops.entity';
import { MoneyService } from './money.service';
import { TasksService } from './tasks.service';
import { WorkforceService } from './workforce.service';

const Id = (name = 'id') => Param(name, ParseIntPipe);
const Photo = () => UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_PHOTO_BYTES, files: 1 } }));

@ApiTags('Farmer work')
@ApiCookieAuth()
@RequireRoles(Role.Farmer)
@Controller('farmer')
export class FarmerWorkController {
  constructor(private readonly workforce: WorkforceService, private readonly tasks: TasksService, private readonly money: MoneyService, private readonly care: CareService) {}

  @Get('team') team(@CurrentUser() u: User) { return this.workforce.farmerOverview(u.id); }
  @Get('team/search') search(@CurrentUser() u: User, @Query('search') search?: string, @Query('skill') skill?: string, @Query('availability') availability?: string, @Query('maxKm') maxKm?: string) {
    return this.workforce.findWorkers(u.id, { search, skill, availability, maxKm: Number(maxKm) || undefined });
  }
  @Post('team/invitations') invite(@CurrentUser() u: User, @Body() dto: D.InviteDto) { return this.workforce.invite(u, dto); }
  @Post('team/requests/:id/respond') @HttpCode(200) respond(@CurrentUser() u: User, @Id() id: number, @Body() dto: D.RespondDto) { return this.workforce.respond(u, id, dto); }
  @Post('team/requests/:id/withdraw') @HttpCode(200) withdraw(@CurrentUser() u: User, @Id() id: number) { return this.workforce.withdraw(u, id); }
  @Put('team/workers/:workerId/wage') wage(@CurrentUser() u: User, @Id('workerId') w: number, @Body() dto: D.WageRateDto) { return this.workforce.setWage(u.id, w, dto.dailyWage); }
  @AllowReadOnly() @Post('team/workers/:workerId/end') @HttpCode(200) end(@CurrentUser() u: User, @Id('workerId') w: number, @Body() dto: D.ReasonDto) { return this.workforce.end(u, w, dto.reason); }
  @Put('attendance-point') point(@CurrentUser() u: User, @Body() dto: D.PointDto) { return this.workforce.setPoint(u.id, dto); }
  @Get('attendance') attendance(@CurrentUser() u: User, @Query('workerId') workerId?: string) { return this.workforce.farmerAttendance(u.id, Number(workerId) || undefined); }
  @AllowReadOnly() @Post('attendance/:id/decision') @HttpCode(200) decide(@CurrentUser() u: User, @Id() id: number, @Body() dto: D.DecisionDto) { return this.workforce.decideAttendance(u.id, id, dto.decision); }
  @Get('leave') leave(@CurrentUser() u: User) { return this.workforce.farmerLeave(u.id); }
  @Post('leave/:id/decision') @HttpCode(200) decideLeave(@CurrentUser() u: User, @Id() id: number, @Body() dto: D.DecisionDto) { return this.workforce.decideLeave(u.id, id, dto.decision); }

  @Get('tasks') list(@CurrentUser() u: User) { return this.tasks.farmerTasks(u.id); }
  @Get('task-activities') activities(@CurrentUser() u: User) { return this.tasks.activities(u.id); }
  @Post('tasks') create(@CurrentUser() u: User, @Body() dto: D.TaskDto) { return this.tasks.create(u.id, dto); }
  @Post('tasks/:id/assign') @HttpCode(200) assign(@CurrentUser() u: User, @Id() id: number, @Body() dto: D.AssignDto) { return this.tasks.assign(u.id, id, dto.workerIds); }
  @Put('tasks/:id/tip') tip(@CurrentUser() u: User, @Id() id: number, @Body() dto: D.TipDto) { return this.tasks.setTip(u.id, id, dto.tip); }
  @Post('tasks/:id/cancel') @HttpCode(200) cancel(@CurrentUser() u: User, @Id() id: number) { return this.tasks.cancel(u.id, id); }
  @AllowReadOnly() @Post('tasks/:id/review') @HttpCode(200) review(@CurrentUser() u: User, @Id() id: number, @Body() dto: D.ReviewDto) { return this.tasks.review(u.id, id, dto); }

  @AllowReadOnly() @Post('wages/preview') @HttpCode(200) preview(@CurrentUser() u: User, @Body() dto: D.WagePreviewDto) { return this.money.preview(u.id, dto); }
  @Get('wages') wages(@CurrentUser() u: User) { return this.money.payments(u.id); }
  @AllowReadOnly() @Post('wages') createWage(@CurrentUser() u: User, @Body() dto: D.WageCreateDto) { return this.money.create(u.id, dto); }
  @AllowReadOnly() @Post('wages/:id/pay') @HttpCode(200) pay(@CurrentUser() u: User, @Id() id: number, @Body() dto: D.WagePayDto) { return this.money.pay(u.id, id, dto); }
  @AllowReadOnly() @Post('wages/:id/cancel') @HttpCode(200) cancelWage(@CurrentUser() u: User, @Id() id: number) { return this.money.cancel(u.id, id); }

  @Get('finance') finance(@CurrentUser() u: User, @Query('from') from?: string, @Query('to') to?: string) { return this.money.finance(u.id, from, to); }
  @Post('finance/entries') addEntry(@CurrentUser() u: User, @Body() dto: D.EntryDto) { return this.money.saveEntry(u.id, dto); }
  @Put('finance/entries/:id') editEntry(@CurrentUser() u: User, @Id() id: number, @Body() dto: D.EntryDto) { return this.money.saveEntry(u.id, dto, id); }
  @Delete('finance/entries/:id') removeEntry(@CurrentUser() u: User, @Id() id: number) { return this.money.removeEntry(u.id, id); }

  @Get('inventory') inventory(@CurrentUser() u: User) { return this.care.inventory(u.id); }
  @Post('inventory') addItem(@CurrentUser() u: User, @Body() dto: D.ItemDto) { return this.care.saveItem(u.id, dto); }
  @Put('inventory/:id') editItem(@CurrentUser() u: User, @Id() id: number, @Body() dto: D.ItemDto) { return this.care.saveItem(u.id, dto, id); }
  @Delete('inventory/:id') removeItem(@CurrentUser() u: User, @Id() id: number) { return this.care.removeItem(u.id, id); }
  @Post('inventory/:id/movements') move(@CurrentUser() u: User, @Id() id: number, @Body() dto: D.MovementDto) { return this.care.move(u.id, id, dto); }

  @Get('visits') visits(@CurrentUser() u: User) { return this.care.farmerVisits(u.id); }
  @Post('visits') requestVisit(@CurrentUser() u: User, @Body() dto: D.VisitDto) { return this.care.requestVisit(u, dto); }
  @Post('visits/:id/cancel') @HttpCode(200) cancelVisit(@CurrentUser() u: User, @Id() id: number) { return this.care.cancelVisit(u.id, id); }
}

@ApiTags('Worker work')
@ApiCookieAuth()
@RequireRoles(Role.Worker)
@Controller('worker')
export class WorkerWorkController {
  constructor(private readonly workforce: WorkforceService, private readonly tasks: TasksService, private readonly money: MoneyService) {}

  @Get('employment') overview(@CurrentUser() u: User) { return this.workforce.workerOverview(u.id); }
  @Get('farms') farms(@CurrentUser() u: User, @Query('search') search?: string) { return this.workforce.findFarms(u.id, search); }
  @Post('applications') apply(@CurrentUser() u: User, @Body() dto: D.ApplyDto) { return this.workforce.apply(u, dto); }
  @Post('requests/:id/respond') @HttpCode(200) respond(@CurrentUser() u: User, @Id() id: number, @Body() dto: D.RespondDto) { return this.workforce.respond(u, id, dto); }
  @Post('requests/:id/withdraw') @HttpCode(200) withdraw(@CurrentUser() u: User, @Id() id: number) { return this.workforce.withdraw(u, id); }
  @Post('employment/end') @HttpCode(200) leaveFarm(@CurrentUser() u: User, @Body() dto: D.ReasonDto) { return this.workforce.end(u, u.id, dto.reason); }

  @Get('attendance') attendance(@CurrentUser() u: User) { return this.workforce.workerAttendance(u.id); }
  @Post('attendance/check-in') checkIn(@CurrentUser() u: User, @Body() dto: D.CheckInDto) { return this.workforce.checkIn(u, dto); }
  @Post('attendance/check-out') @HttpCode(200) checkOut(@CurrentUser() u: User) { return this.workforce.checkOut(u); }
  @Get('leave') leave(@CurrentUser() u: User) { return this.workforce.workerLeave(u.id); }
  @Post('leave') requestLeave(@CurrentUser() u: User, @Body() dto: D.LeaveDto) { return this.workforce.requestLeave(u, dto); }
  @Post('leave/:id/cancel') @HttpCode(200) cancelLeave(@CurrentUser() u: User, @Id() id: number) { return this.workforce.cancelLeave(u.id, id); }

  @Get('tasks') list(@CurrentUser() u: User) { return this.tasks.workerTasks(u.id); }
  @Post('tasks/:id/answer') @HttpCode(200) answer(@CurrentUser() u: User, @Id() id: number, @Body() dto: D.AnswerDto) { return this.tasks.answer(u, id, dto.accept); }
  @Post('tasks/:id/claim') @HttpCode(200) claim(@CurrentUser() u: User, @Id() id: number) { return this.tasks.claim(u, id); }
  @Post('tasks/:id/start') @HttpCode(200) start(@CurrentUser() u: User, @Id() id: number, @Body() dto: D.StartDto) { return this.tasks.start(u, id, dto); }
  @Post('tasks/:id/progress') @HttpCode(200) progress(@CurrentUser() u: User, @Id() id: number, @Body() dto: D.ProgressDto) { return this.tasks.progress(u, id, dto); }

  @Get('earnings') earnings(@CurrentUser() u: User) { return this.money.earnings(u.id); }
}

@ApiTags('Supervisor work')
@ApiCookieAuth()
@RequireRoles(Role.Supervisor)
@Controller('supervisor')
export class SupervisorWorkController {
  constructor(private readonly care: CareService, @InjectDataSource() private readonly db: DataSource) {}

  /** The farmers this supervisor advises, with what needs attention. */
  @Get('farmers') async farmers(@CurrentUser() u: User) {
    const ids = await supervisedFarmers(this.db.manager, u.id);
    if (!ids.length) return [];
    const people = await names(this.db.manager, ids);
    const rows = await this.db.query(`SELECT u.id, p.farm_name AS "farmName", p.farm_area::float AS area, p.farm_area_unit AS unit, l.village_town AS "villageTown", l.district,
        (SELECT count(*)::int FROM crop_plans c WHERE c.farmer_id = u.id AND c.status NOT IN ('draft', 'completed', 'cancelled')) AS plans,
        (SELECT count(*)::int FROM employments e WHERE e.farmer_id = u.id AND e.ended_at IS NULL) AS workers,
        (SELECT count(*)::int FROM issues i WHERE i.farmer_id = u.id AND i.status NOT IN ('resolved', 'closed')) AS issues
      FROM users u LEFT JOIN farmer_profiles p ON p.user_id = u.id LEFT JOIN farm_locations l ON l.farmer_id = u.id WHERE u.id = ANY($1)`, [ids]);
    return rows.map((r: any) => ({ ...r, ...people.get(r.id)! }));
  }

  @Get('visits') visits(@CurrentUser() u: User) { return this.care.supervisorVisits(u.id); }
  @Post('visits/:id/answer') @HttpCode(200) answer(@CurrentUser() u: User, @Id() id: number, @Body() dto: D.VisitAnswerDto) { return this.care.answerVisit(u, id, dto); }
  @Post('reports') report(@CurrentUser() u: User, @Body() dto: D.ReportDto) { return this.care.saveReport(u, dto); }
  @Put('reports/:id') editReport(@CurrentUser() u: User, @Id() id: number, @Body() dto: D.ReportDto) { return this.care.saveReport(u, dto, id); }
  @Post('reports/:id/photos') @Photo() async photo(@CurrentUser() u: User, @Id() id: number, @UploadedFile() file: any) {
    if (!(await this.db.manager.existsBy(VisitReport, { id, supervisorId: u.id, status: 'draft' }))) throw new NotFoundException('Draft report not found');
    return this.care.addPhoto('report', id, file);
  }
}

// Issues and photos are shared; each reader is checked against the record.
@ApiTags('Issues')
@ApiCookieAuth()
@SignedIn()
@Controller()
export class IssuesController {
  constructor(private readonly tasks: TasksService, private readonly care: CareService, @InjectDataSource() private readonly db: DataSource) {}

  private allowed(u: User) {
    if (!['Farmer', 'Worker', 'Supervisor', 'OperationsAdmin', 'Superuser'].includes(u.role)) throw new NotFoundException();
    return u;
  }

  @Get('issues') list(@CurrentUser() u: User) { return this.tasks.issues(this.allowed(u)); }
  @Post('issues') report(@CurrentUser() u: User, @Body() dto: D.IssueDto) {
    if (u.role !== 'Farmer' && u.role !== 'Worker') throw new NotFoundException();
    return this.tasks.report(u, dto);
  }
  @Post('issues/:id/actions/:action') @HttpCode(200) act(@CurrentUser() u: User, @Id() id: number, @Param('action') action: string, @Body() dto: D.NoteDto) {
    return this.tasks.actOnIssue(this.allowed(u), id, action, dto.note);
  }
  @Post('issues/:id/photos') @Photo() async addPhoto(@CurrentUser() u: User, @Id() id: number, @UploadedFile() file: any) {
    if ((await this.tasks.issue(this.allowed(u), id)).reporterId !== u.id) throw new NotFoundException('Issue not found');
    return this.care.addPhoto('issue', id, file);
  }
  @Get('issues/:id/photos/:photoId') async issuePhoto(@CurrentUser() u: User, @Id() id: number, @Id('photoId') photoId: number) {
    await this.tasks.issue(this.allowed(u), id);
    return this.care.photo('issue', id, photoId);
  }
  @Get('reports/:id/photos/:photoId') async reportPhoto(@CurrentUser() u: User, @Id() id: number, @Id('photoId') photoId: number) {
    const report = await this.db.manager.findOneBy(VisitReport, { id });
    const mine = report && (report.supervisorId === u.id || (report.farmerId === u.id && report.status === 'submitted'));
    if (!mine) throw new NotFoundException('Photo not found');
    return this.care.photo('report', id, photoId);
  }
}

@ApiTags('Operations')
@ApiCookieAuth()
@Controller('admin/farm-operations')
export class OperationsController {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  /** Counts and lists for oversight. Farm decisions stay with the people on the farm. */
  @RequirePermission(Permission.OperationsView)
  @Get() async overview() {
    const [counts] = await this.db.query(`SELECT
      (SELECT count(*)::int FROM employments WHERE ended_at IS NULL) AS "activeEmployments",
      (SELECT count(*)::int FROM tasks WHERE status IN ('pending', 'in_progress', 'pending_review')) AS "openTasks",
      (SELECT count(*)::int FROM tasks WHERE status = 'unfinished') AS "unfinishedTasks",
      (SELECT count(*)::int FROM issues WHERE status NOT IN ('resolved', 'closed')) AS "openIssues",
      (SELECT count(*)::int FROM issues WHERE escalation = 'open') AS "unansweredEscalations",
      (SELECT count(*)::int FROM visit_requests WHERE status = 'pending') AS "pendingVisits",
      (SELECT count(*)::int FROM wage_payments WHERE status = 'pending') AS "pendingWages"`);
    const visits = await this.db.query(`SELECT v.id, f.name AS "farmerName", s.name AS "supervisorName", to_char(v.preferred_date, 'YYYY-MM-DD') AS "preferredDate", v.status
      FROM visit_requests v JOIN users f ON f.id = v.farmer_id JOIN users s ON s.id = v.supervisor_id ORDER BY v.id DESC LIMIT 50`);
    return { counts, visits };
  }
}

@ApiTags('Wage rules')
@ApiCookieAuth()
@Controller('admin/wage-rules')
export class WageRulesController {
  constructor(@InjectDataSource() private readonly db: DataSource, private readonly audit: AuditService) {}

  @RequirePermission(Permission.OperationsView)
  @Get() list() { return this.db.manager.find(WageRule, { order: { state: 'ASC', effectiveFrom: 'DESC' } }); }

  @RequireRoles(Role.SuperAdmin)
  @Post() async add(@CurrentUser() u: User, @Body() dto: D.WageRuleDto) {
    if (!dto.minimumDailyWage && !dto.overtimeMultiplier && !dto.dailyHours && !dto.weeklyHours) fail('Enter at least one rate or hour limit.');
    const rule = await once(this.db.manager.save(WageRule, { ...dto }), 'There is already a rule for that state from that date.');
    await this.audit.record({ action: 'wage_rule.added', actor: u, target: { type: 'wage_rule', id: rule.id }, details: { ...dto } });
    return this.list();
  }

  @RequireRoles(Role.SuperAdmin)
  @Delete(':id') async remove(@CurrentUser() u: User, @Id() id: number) {
    const rule = await this.db.manager.findOneBy(WageRule, { id });
    if (!rule) throw new NotFoundException('Rule not found');
    await this.db.manager.delete(WageRule, id);
    await this.audit.record({ action: 'wage_rule.removed', actor: u, target: { type: 'wage_rule', id }, details: { state: rule.state, effectiveFrom: rule.effectiveFrom, source: rule.source } });
    return this.list();
  }
}

@Module({
  controllers: [FarmerWorkController, WorkerWorkController, SupervisorWorkController, IssuesController, OperationsController, WageRulesController],
  providers: [WorkforceService, TasksService, MoneyService, CareService],
  exports: [MoneyService],
})
export class FarmOpsModule {}
