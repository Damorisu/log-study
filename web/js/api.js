// API 호출. 읽기는 짧게 캐시해서 뒤로 가기를 즉시 그리고, 쓰기를 하면 캐시를 비운다.
const cache = new Map();
let generation = 0;
const TTL = 30_000;

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function request(method, path, body) {
  const headers = { accept: 'application/json' };
  if (method !== 'GET') {
    headers['x-log-study'] = '1'; // 서버의 CSRF 확인용
    if (body !== undefined) headers['content-type'] = 'application/json';
  }
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError(0, '서버에 연결하지 못했습니다. 서버가 켜져 있는지 확인하세요.');
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(res.status, data?.error ?? `요청 실패 (${res.status})`);
  }
  return res.json();
}

export async function get(path, { fresh = false } = {}) {
  const hit = cache.get(path);
  if (!fresh && hit && Date.now() - hit.at < TTL) return hit.data;
  const started = generation;
  const data = await request('GET', path);
  if (started === generation) cache.set(path, { at: Date.now(), data });
  return data;
}

export async function send(method, path, body) {
  const data = await request(method, path, body);
  generation++;
  cache.clear();
  return data;
}

export const qs = (params) => {
  const s = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== '')).toString();
  return s ? `?${s}` : '';
};
