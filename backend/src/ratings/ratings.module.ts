import { Body, Controller, Get, Injectable, Module, NotFoundException, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { InjectDataSource } from '@nestjs/typeorm';
import { IsBoolean, IsIn, IsInt, IsObject, IsOptional, IsString, Max, MaxLength, Min, IsNumber } from 'class-validator';
import { DataSource } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { notify } from '../crops/notices';
import { fail, once } from '../farm-ops/common';
import { Trim } from '../farm-ops/dto';
import { AllowReadOnly, CurrentUser, RequireRoles } from '../rbac/decorators';
import { Role } from '../rbac/roles';
import { User } from '../users/user.entity';
import { DEFAULT_CONFIG, nextRating, PARAMETERS, penaltyFor, RatingConfig, RatingType, TYPES } from './rules';

class RateDto {
  @IsIn(Object.keys(TYPES)) type: RatingType;
  @IsInt() targetId: number;
  @IsInt() userId: number;
  @IsObject() scores: Record<string, number>;
  @IsOptional() @Trim() @IsString() @MaxLength(1000) comment?: string;
}
class ConfigDto {
  @IsOptional() @IsNumber() @Min(0) @Max(2000) warningThreshold?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(2000) severeThreshold?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100000) supervisorPenaltyAmount?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100000) farmerPenaltyAmount?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100000) workerPenaltyAmount?: number;
  @IsOptional() @IsBoolean() penaltyEnabled?: boolean;
  @IsOptional() @IsNumber() @Min(0.01) @Max(1) recentWeight?: number;
}
class ReviewDto {
  @IsIn(['upheld', 'waived']) decision: 'upheld' | 'waived';
  @Trim() @IsString() @MaxLength(500) note: string;
}

// Who may rate whom: the people on a finished task, or on a visit with a submitted report. $1 is the rater.
const ELIGIBLE = `
  SELECT 'farmer_to_worker' AS type, t.id AS "targetId", a.worker_id AS "userId", t.title AS about FROM tasks t JOIN task_assignments a ON a.task_id = t.id AND a.response = 'accepted'
    WHERE t.status = 'completed' AND t.mode <> 'inspection' AND t.farmer_id = $1
  UNION ALL SELECT 'worker_to_farmer', t.id, t.farmer_id, t.title FROM tasks t JOIN task_assignments a ON a.task_id = t.id AND a.response = 'accepted'
    WHERE t.status = 'completed' AND t.mode <> 'inspection' AND a.worker_id = $1
  UNION ALL SELECT 'farmer_to_supervisor', v.id, v.supervisor_id, 'Visit' FROM visit_requests v WHERE v.status = 'completed' AND v.farmer_id = $1
  UNION ALL SELECT 'supervisor_to_farmer', v.id, v.farmer_id, 'Visit' FROM visit_requests v WHERE v.status = 'completed' AND v.supervisor_id = $1`;

@Injectable()
export class RatingsService {
  constructor(@InjectDataSource() private readonly db: DataSource, private readonly audit: AuditService) {}

  async config(): Promise<RatingConfig> {
    const [row] = await this.db.query('SELECT settings FROM rating_config WHERE id = 1');
    return { ...DEFAULT_CONFIG, ...row?.settings };
  }

  async mine(user: User) {
    const config = await this.config();
    const [profile] = await this.db.query('SELECT score::float, total, average::float, warnings FROM rating_profiles WHERE user_id = $1', [user.id]);
    const pending = await this.db.query(
      `SELECT e.type, e."targetId", e."userId", u.name, e.about FROM (${ELIGIBLE}) e JOIN users u ON u.id = e."userId"
       WHERE NOT EXISTS (SELECT 1 FROM rating_evaluations r WHERE r.evaluator_id = $1 AND r.type = e.type AND r.target_id = e."targetId" AND r.evaluated_id = e."userId")
       ORDER BY e."targetId" DESC LIMIT 100`, [user.id]);
    const history = (column: string, other: string) => this.db.query(
      `SELECT r.id, r.type, u.name, r.average::float, r.comment, r.previous_rating::float AS "previousRating", r.new_rating::float AS "newRating", r.created_at AS "createdAt"
       FROM rating_evaluations r JOIN users u ON u.id = r.${other} WHERE r.${column} = $1 ORDER BY r.id DESC LIMIT 100`, [user.id]);
    return {
      profile: profile ?? { score: config.initialRating, total: 0, average: null, warnings: 0 },
      warningThreshold: config.warningThreshold, severeThreshold: config.severeThreshold, maxRating: config.maxRating,
      pending: pending.map((p: any) => ({ ...p, parameters: PARAMETERS[p.type as RatingType] })),
      given: await history('evaluator_id', 'evaluated_id'),
      received: await history('evaluated_id', 'evaluator_id'),
      penalties: await this.db.query('SELECT id, amount::float, status, rating_at::float AS "ratingAt", review_note AS "reviewNote", created_at AS "createdAt" FROM rating_penalties WHERE user_id = $1 ORDER BY id DESC', [user.id]),
    };
  }

  async rate(user: User, dto: RateDto) {
    const kind = TYPES[dto.type];
    if (kind.evaluator !== user.role) fail('You cannot submit this kind of rating.');
    const keys = PARAMETERS[dto.type].map(([k]) => k);
    const values = keys.map((k) => dto.scores[k]);
    if (Object.keys(dto.scores).length !== keys.length || values.some((v) => !Number.isInteger(v) || v < 1 || v > 10)) fail('Score every question from 1 to 10.');
    const [allowed] = await this.db.query(`SELECT 1 FROM (${ELIGIBLE}) e WHERE e.type = $2 AND e."targetId" = $3 AND e."userId" = $4`, [user.id, dto.type, dto.targetId, dto.userId]);
    if (!allowed) throw new NotFoundException('There is nothing of yours to rate there.');
    const config = await this.config();
    const average = Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) / 100;
    await this.db.transaction(async (m) => {
      await m.query('INSERT INTO rating_profiles (user_id, score) VALUES ($1, $2) ON CONFLICT (user_id) DO NOTHING', [dto.userId, config.initialRating]);
      const [profile] = await m.query('SELECT score::float, total, average::float FROM rating_profiles WHERE user_id = $1 FOR UPDATE', [dto.userId]);
      const next = nextRating(profile.score, average, config);
      await once(m.query(`INSERT INTO rating_evaluations (type, evaluator_id, evaluated_id, target_id, scores, average, comment, previous_rating, new_rating)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`, [dto.type, user.id, dto.userId, dto.targetId, JSON.stringify(dto.scores), average, dto.comment || null, profile.score, next]),
      'You have already rated this.');
      await m.query(`UPDATE rating_profiles SET score = $2, total = total + 1, average = $3, warnings = warnings + $4 WHERE user_id = $1`,
        [dto.userId, next, ((profile.average ?? 0) * profile.total + average) / (profile.total + 1), profile.score >= config.warningThreshold && next < config.warningThreshold ? 1 : 0]);
      const link = kind.evaluated === 'Farmer' ? '/farmer/ratings' : `/${kind.evaluated.toLowerCase()}/ratings`;
      await notify(m, dto.userId, 'You received a rating', `${user.name} rated you ${average} out of 10.`, link);
      if (profile.score >= config.warningThreshold && next < config.warningThreshold) {
        await notify(m, dto.userId, 'Rating warning', `Your rating has fallen below ${config.warningThreshold}. Further declines may lead to a penalty under the applicable policy.`, link);
      }
      if (config.penaltyEnabled && profile.score >= config.severeThreshold && next < config.severeThreshold) {
        const amount = penaltyFor(kind.evaluated, config);
        await m.query('INSERT INTO rating_penalties (user_id, amount, rating_at) VALUES ($1, $2, $3)', [dto.userId, amount, next]);
        await notify(m, dto.userId, 'Severe rating warning', `Your rating has fallen below ${config.severeThreshold}. A penalty of ₹${amount} was recorded for review.`, link);
      }
    });
    return this.mine(user);
  }

  async overview() {
    return {
      config: await this.config(),
      penalties: await this.db.query(`SELECT p.id, u.name, u.role, p.amount::float, p.rating_at::float AS "ratingAt", p.status, p.review_note AS "reviewNote", p.created_at AS "createdAt"
        FROM rating_penalties p JOIN users u ON u.id = p.user_id ORDER BY (p.status = 'assessed') DESC, p.id DESC LIMIT 200`),
      profiles: await this.db.query(`SELECT u.id, u.name, u.role, p.score::float, p.total, p.average::float, p.warnings FROM rating_profiles p JOIN users u ON u.id = p.user_id ORDER BY p.score LIMIT 200`),
      recent: await this.db.query(`SELECT r.id, a.name AS "from", b.name AS "to", r.average::float, r.comment, r.created_at AS "createdAt" FROM rating_evaluations r
        JOIN users a ON a.id = r.evaluator_id JOIN users b ON b.id = r.evaluated_id ORDER BY r.id DESC LIMIT 100`),
    };
  }

  async setConfig(user: User, dto: ConfigDto) {
    const next = { ...(await this.config()), ...dto };
    if (next.severeThreshold > next.warningThreshold) fail('The severe threshold cannot be above the warning threshold.');
    await this.db.query('INSERT INTO rating_config (id, settings) VALUES (1, $1) ON CONFLICT (id) DO UPDATE SET settings = $1', [JSON.stringify(next)]);
    await this.audit.record({ action: 'ratings.config_changed', actor: user, details: { ...dto } });
    return this.overview();
  }

  async review(user: User, id: number, dto: ReviewDto) {
    const [rows] = await this.db.query(`UPDATE rating_penalties SET status = $2, review_note = $3, reviewed_by = $4, reviewed_at = now() WHERE id = $1 AND status = 'assessed' RETURNING user_id`,
      [id, dto.decision, dto.note, user.id]);
    if (!rows.length) fail('That penalty has already been reviewed or does not exist.');
    await this.audit.record({ action: `ratings.penalty_${dto.decision}`, actor: user, target: { type: 'user', id: rows[0].user_id }, details: { penaltyId: id } });
    await notify(this.db.manager, rows[0].user_id, `Penalty ${dto.decision}`, dto.note, '/notifications');
    return this.overview();
  }
}

@ApiTags('Ratings')
@ApiCookieAuth()
@RequireRoles(Role.Farmer, Role.Worker, Role.Supervisor)
@Controller('ratings')
export class RatingsController {
  constructor(private readonly ratings: RatingsService) {}
  @Get() mine(@CurrentUser() u: User) { return this.ratings.mine(u); }
  // Rating finished work stays open to a farmer whose term has ended.
  @AllowReadOnly() @Post() rate(@CurrentUser() u: User, @Body() dto: RateDto) { return this.ratings.rate(u, dto); }
}

@ApiTags('Ratings administration')
@ApiCookieAuth()
@RequireRoles(Role.SuperAdmin)
@Controller('admin/ratings')
export class RatingsAdminController {
  constructor(private readonly ratings: RatingsService) {}
  @Get() overview() { return this.ratings.overview(); }
  @Patch('config') config(@CurrentUser() u: User, @Body() dto: ConfigDto) { return this.ratings.setConfig(u, dto); }
  @Post('penalties/:id') review(@CurrentUser() u: User, @Param('id', ParseIntPipe) id: number, @Body() dto: ReviewDto) { return this.ratings.review(u, id, dto); }
}

@Module({ controllers: [RatingsController, RatingsAdminController], providers: [RatingsService] })
export class RatingsModule {}
