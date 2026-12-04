// 화면 이동. app.js가 실제 이동 함수를 넣는다(순환 import를 피하려고 따로 둔다).
import { loadSession, viewer } from './session.js';

let impl = (href) => { location.href = href; };
export const setNavigator = (fn) => { impl = fn; };
export const go = (href, opts) => impl(href, opts);

/** load 중에 던지면 라우터가 그 주소로 바꿔 이동한다. */
export class Redirect {
  constructor(href) {
    this.href = href;
  }
}

export async function requireLogin() {
  await loadSession();
  if (!viewer()) throw new Redirect(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
  return viewer();
}
