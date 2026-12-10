// Messages between people who work together now: a farmer and their supervisor, or a farmer and their
// workers. Past conversations stay readable to the two who had them; sending is rechecked every time.
import { Body, Controller, ForbiddenException, Get, MessageEvent, Module, NotFoundException, Param, ParseIntPipe, Post, Sse } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { InjectDataSource } from '@nestjs/typeorm';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { defer, distinctUntilChanged, exhaustMap, finalize, map, Observable, startWith, takeUntil, timer } from 'rxjs';
import { DataSource, In, IsNull } from 'typeorm';
import { notify } from '../crops/notices';
import { availableSupervisor, supervisedFarmers } from '../crops/supervising';
import { activeEmployment, activeStaff } from '../farm-ops/common';
import { Trim } from '../farm-ops/dto';
import { CurrentUser, SignedIn } from '../rbac/decorators';
import { isAvailable } from '../supervision/access';
import { User } from '../users/user.entity';
import { Message } from './message.entity';

class SendDto {
  @Trim() @IsString() @IsNotEmpty({ message: 'Write a message' }) @MaxLength(2000) body: string;
}

// Presence: accounts with a live page open on this server. Held in memory; nothing is recorded.
const open = new Map<number, number>();
const track = (id: number, by: number) => { const n = (open.get(id) ?? 0) + by; if (n > 0) open.set(id, n); else open.delete(id); };

const PAGE: Record<string, string> = { Farmer: '/messages', Worker: '/worker/messages', Supervisor: '/supervisor/chat' };

@ApiTags('Messages')
@ApiCookieAuth()
@SignedIn()
@Controller()
export class MessagingController {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  /** Who this account may write to today. */
  private async allowed(user: User): Promise<number[]> {
    const m = this.db.manager;
    let ids: (number | null)[] = [];
    if (user.role === 'Farmer') {
      ids = [await availableSupervisor(m, user.id), ...(await activeStaff(m, user.id)).map((j) => j.workerId)];
    } else if (user.role === 'Worker') {
      ids = [(await activeEmployment(m, user.id))?.farmerId ?? null];
    } else if (user.role === 'Supervisor' && (await isAvailable(m, user.id))) {
      ids = await supervisedFarmers(m, user.id);
    }
    const found = ids.filter((id): id is number => Boolean(id));
    if (!found.length) return [];
    return (await m.findBy(User, { id: In(found), status: 'active' as any })).map((u) => u.id);
  }

  @Get('messages/contacts')
  async contacts(@CurrentUser() user: User) {
    const allowed = await this.allowed(user);
    const threads: { id: number; unread: number; lastAt: Date; last: string }[] = await this.db.query(
      `SELECT other AS id, count(*) FILTER (WHERE recipient_id = $1 AND read_at IS NULL)::int AS unread,
        max(created_at) AS "lastAt", (array_agg(body ORDER BY id DESC))[1] AS last
      FROM (SELECT *, CASE WHEN sender_id = $1 THEN recipient_id ELSE sender_id END AS other FROM messages WHERE sender_id = $1 OR recipient_id = $1) t
      GROUP BY other`, [user.id]);
    const ids = [...new Set([...allowed, ...threads.map((t) => t.id)])];
    if (!ids.length) return [];
    const people = await this.db.manager.findBy(User, { id: In(ids) });
    return people
      .map((p) => {
        const t = threads.find((x) => x.id === p.id);
        return { id: p.id, name: p.name, role: p.role, canSend: allowed.includes(p.id), online: allowed.includes(p.id) && open.has(p.id), unread: t?.unread ?? 0, last: t?.last ?? null, lastAt: t?.lastAt ?? null };
      })
      .sort((a, b) => Number(b.lastAt ?? 0) - Number(a.lastAt ?? 0) || a.name.localeCompare(b.name));
  }

  private pair = (a: number, b: number) => [{ senderId: a, recipientId: b }, { senderId: b, recipientId: a }];

  @Get('messages/:userId')
  async thread(@CurrentUser() user: User, @Param('userId', ParseIntPipe) other: number) {
    const messages = await this.db.manager.find(Message, { where: this.pair(user.id, other), order: { id: 'DESC' }, take: 200 });
    if (!messages.length && !(await this.allowed(user)).includes(other)) throw new NotFoundException('Conversation not found');
    await this.db.manager.update(Message, { senderId: other, recipientId: user.id, readAt: IsNull() }, { readAt: new Date() });
    return messages.reverse();
  }

  @Post('messages/:userId')
  async send(@CurrentUser() user: User, @Param('userId', ParseIntPipe) other: number, @Body() dto: SendDto) {
    if (!(await this.allowed(user)).includes(other)) throw new ForbiddenException('You can only message people you are working with now.');
    const recipient = await this.db.manager.findOneByOrFail(User, { id: other });
    await this.db.manager.insert(Message, { senderId: user.id, recipientId: other, body: dto.body });
    // One notice for each run of unread messages.
    const first = await this.db.manager.findOne(Message, { where: { senderId: user.id, recipientId: other, readAt: IsNull() }, order: { id: 'ASC' } });
    await notify(this.db.manager, other, `Message from ${user.name}`, dto.body, `${PAGE[recipient.role]}/${user.id}`, `message:${first!.id}`);
    return this.thread(user, other);
  }

  /** Tells an open page that something new arrived. It reconnects, and signs in again, every few minutes. */
  @Sse('events')
  events(@CurrentUser() user: User): Observable<MessageEvent> {
    return defer(() => { track(user.id, 1); return timer(0, 3000); }).pipe(
      exhaustMap(async () => {
        const [row] = await this.db.query(
          `SELECT (SELECT coalesce(max(id), 0) FROM notifications WHERE user_id = $1) || ':' || (SELECT coalesce(max(id), 0) FROM messages WHERE recipient_id = $1) AS stamp`, [user.id]);
        return row.stamp as string;
      }),
      distinctUntilChanged(),
      map((stamp) => ({ data: stamp })),
      takeUntil(timer(5 * 60_000)),
      finalize(() => track(user.id, -1)),
    );
  }
}

@Module({ controllers: [MessagingController] })
export class MessagingModule {}
