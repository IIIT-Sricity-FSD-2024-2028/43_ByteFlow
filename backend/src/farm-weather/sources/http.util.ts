const TIMEOUT_MS = 10_000;

export async function getText(url: string): Promise<string> {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}`);
  return response.text();
}

export async function getJson<T = any>(url: string): Promise<T> {
  return JSON.parse(await getText(url)) as T;
}
