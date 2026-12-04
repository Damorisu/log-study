// API 호출. 같은 주소는 짧게 캐시해서 뒤로 가기를 즉시 그린다.
const cache = new Map();
const TTL = 30_000;

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function get(path) {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  let res;
  try {
    res = await fetch(`/api${path}`, { headers: { accept: 'application/json' } });
  } catch {
    throw new ApiError(0, '서버에 연결하지 못했습니다. 서버가 켜져 있는지 확인하세요.');
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body?.error ?? `요청 실패 (${res.status})`);
  }
  const body = await res.json();
  cache.set(path, { at: Date.now(), data: body });
  return body;
}

export const qs = (params) => {
  const s = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== '')).toString();
  return s ? `?${s}` : '';
};
