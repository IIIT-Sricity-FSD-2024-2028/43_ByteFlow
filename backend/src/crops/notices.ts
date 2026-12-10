import { EntityManager } from 'typeorm';
import { Notice } from './crops.entity';

// Saying the same thing twice about the same event is suppressed by the dedupe key.
export async function notify(manager: EntityManager, userId: number | null, title: string, body: string, link: string, dedupeKey: string | null = null) {
  if (!userId) return;
  await manager.createQueryBuilder().insert().into(Notice)
    .values({ userId, title: title.slice(0, 200), body: body.slice(0, 1000), link, dedupeKey }).orIgnore().execute();
}
