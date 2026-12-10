// Server failures and request counts. Messages are cut short and request bodies are never kept.
import { DataSource } from 'typeorm';

const routes = new Map<string, { count: number; errors: number; ms: number }>();
export const metrics = () => [...routes].map(([route, m]) => ({ route, requests: m.count, errors: m.errors, averageMs: Math.round(m.ms / m.count) })).sort((a, b) => b.requests - a.requests).slice(0, 40);

const shape = (path: string) => path.split('?')[0].replace(/\/\d+(?=\/|$)/g, '/:id');

export function countRequests(req: any, res: any, next: () => void) {
  const started = Date.now();
  res.on('finish', () => {
    // The matched route pattern, so identifiers and unknown paths do not each get a row.
    const route = req.route?.path ? `${req.method} ${shape(String(req.route.path))}` : `${req.method} (no route)`;
    const m = routes.get(route) ?? { count: 0, errors: 0, ms: 0 };
    m.count++; m.ms += Date.now() - started; if (res.statusCode >= 500) m.errors++;
    routes.set(route, m);
  });
  next();
}

export async function recordError(db: DataSource, method: string, path: string, error: unknown) {
  const name = error instanceof Error ? error.name : 'Error';
  const message = (error instanceof Error ? error.message : String(error)).slice(0, 300);
  await db.query(`INSERT INTO app_errors (fingerprint, method, path, name, message) VALUES ($1, $2, $3, $4, $5)
    ON CONFLICT (fingerprint) DO UPDATE SET count = app_errors.count + 1, last_seen = now(), message = $5,
      status = CASE WHEN app_errors.status = 'resolved' THEN 'new' ELSE app_errors.status END`,
  [`${method} ${shape(path)} ${name}`.slice(0, 300), method, shape(path).slice(0, 200), name.slice(0, 80), message]);
}
