const DEFAULT_TIMEOUT_MS = 10_000;

export interface HttpOptions {
  headers?: Record<string, string>;
  timeoutMs?: number;
}

export async function getText(
  url: string,
  options: HttpOptions = {},
): Promise<string> {
  const response = await fetch(url, {
    headers: options.headers,
    signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}`);
  return response.text();
}

export async function getJson<T = any>(
  url: string,
  options: HttpOptions = {},
): Promise<T> {
  return JSON.parse(await getText(url, options)) as T;
}
