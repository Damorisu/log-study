// 로그인 상태. 머리글과 화면들이 이 값을 본다.
import { get, send } from './api.js';

let me = null;
let pending = Promise.resolve();
const listeners = new Set();

export const viewer = () => me;
export const sessionReady = () => pending.then(() => me, () => me);
export const onSessionChange = (fn) => listeners.add(fn);

function set(value) {
  me = value;
  listeners.forEach((fn) => fn(me));
}

export async function loadSession() {
  pending = (async () => {
    set(await get('/me', { fresh: true }));
    return me;
  })();
  return pending;
}

export async function signup(body) {
  await send('POST', '/auth/signup', body);
  return loadSession();
}

export async function login(body) {
  await send('POST', '/auth/login', body);
  return loadSession();
}

export async function logout() {
  await send('POST', '/auth/logout');
  set(null);
}
