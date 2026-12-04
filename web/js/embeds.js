const languageColors = {
  JavaScript: '#f1e05a',
  TypeScript: '#3178c6',
  Python: '#3572A5',
  Rust: '#dea584',
  Go: '#00ADD8',
  Java: '#b07219',
  C: '#555555',
  'C++': '#f34b7d',
  Ruby: '#701516',
  Swift: '#F05138',
  Kotlin: '#A97BFF',
};
const count = (value) =>
  Number(value) >= 1000
    ? `${(Number(value) / 1000).toFixed(1).replace(/\.0$/, '')}k`
    : String(value);
const cache = new Map();
function unfurl(url) {
  if (!cache.has(url))
    cache.set(
      url,
      fetch(`/api/unfurl?url=${encodeURIComponent(url)}`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)
    );
  return cache.get(url);
}
function picture(url, cls) {
  if (typeof url !== 'string') return null;
  try {
    if (new URL(url).protocol !== 'https:') return null;
  } catch {
    return null;
  }
  const img = document.createElement('img');
  img.src = url;
  img.className = cls;
  img.alt = '';
  img.loading = 'lazy';
  img.referrerPolicy = 'no-referrer';
  return img;
}
function fill(el, data) {
  if (!data || typeof data !== 'object') return;
  const gh = data.github,
    card = el.classList.contains('link-card');
  const set = (selector, value) => {
    const node = el.querySelector(selector);
    if (node && value != null) node.textContent = String(value);
  };
  set('[data-title]', gh?.title || data.title);
  if (!card) return;
  set('.link-description', gh?.description || data.description || '');
  if (gh) {
    const repo = [gh.owner, gh.repo].filter(Boolean).join('/');
    if (gh.type === 'repo') {
      set('[data-title]', repo);
      set(
        '.link-meta',
        [
          gh.language,
          gh.stars != null ? `★ ${count(gh.stars)}` : '',
          gh.forks != null ? `⑂ ${count(gh.forks)}` : '',
        ]
          .filter(Boolean)
          .join(' · ')
      );
      if (gh.language) {
        const dot = document.createElement('span');
        dot.className = 'github-language-dot';
        dot.style.backgroundColor = languageColors[gh.language] || '#8b949e';
        el.querySelector('.link-meta')?.prepend(dot);
      }
    } else if (['issue', 'pull'].includes(gh.type)) {
      const states = {
          open: ['◉', '열림'],
          closed: ['⊗', '닫힘'],
          merged: ['⑂', '병합'],
          draft: ['◌', '초안'],
        },
        state = states[gh.state];
      if (state) {
        const icon = document.createElement('span');
        icon.className = `github-state state-${gh.state}${
          gh.type === 'pull' ? ' pull-state' : ''
        }`;
        icon.textContent = state[0];
        icon.title = state[1];
        el.prepend(icon);
      }
      set('.link-meta', `${repo}#${gh.number}`);
    } else if (gh.type === 'file') {
      set('[data-title]', gh.path);
      set('.link-meta', [repo, gh.ref].filter(Boolean).join(' · '));
    } else if (gh.type === 'user') {
      const img = picture(gh.avatar, 'github-avatar');
      if (img) el.prepend(img);
      set('.link-meta', `@${gh.owner || ''}`);
    }
  } else {
    const thumb = picture(data.image, 'bookmark-thumbnail');
    if (thumb) el.append(thumb);
    const icon = picture(data.icon, 'bookmark-icon');
    if (icon) {
      el.querySelector('.bookmark-fallback')?.remove();
      el.querySelector('.link-meta')?.prepend(icon);
    }
  }
}
async function copy(button) {
  const value = button.dataset.copy;
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const area = document.createElement('textarea');
    area.value = value;
    area.style.cssText = 'position:fixed;left:-9999px';
    document.body.append(area);
    area.select();
    let done = false;
    try {
      done = document.execCommand('copy');
    } catch {}
    if (!done) {
      area.style.cssText =
        'position:fixed;left:10%;top:40%;width:80%;z-index:9999';
      area.setAttribute('aria-label', '복사할 명령 또는 코드');
      area.focus();
      area.select();
      area.addEventListener('blur', () => area.remove(), { once: true });
      button.textContent = '선택됨';
      setTimeout(() => (button.textContent = '복사'), 1500);
      return;
    }
    area.remove();
  }
  button.textContent = '복사됨';
  setTimeout(() => (button.textContent = '복사'), 1500);
}
function zoom(img) {
  const dialog = document.createElement('dialog');
  dialog.className = 'image-lightbox';
  dialog.setAttribute('aria-label', img.alt || '이미지 확대');
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '닫기';
  close.addEventListener('click', () => dialog.close());
  const full = document.createElement('img');
  full.src = img.src;
  full.alt = img.alt;
  full.referrerPolicy = 'no-referrer';
  dialog.append(close, full);
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
}
export function hydrate(root) {
  for (const el of root.querySelectorAll(
    '[data-copy], [data-unfurl], [data-zoom]'
  )) {
    if (el.dataset.hydrated) continue;
    el.dataset.hydrated = 'true';
    if (el.hasAttribute('data-copy'))
      el.addEventListener('click', () => copy(el));
    if (el.hasAttribute('data-unfurl'))
      unfurl(el.dataset.unfurl).then((data) => fill(el, data));
    if (el.hasAttribute('data-zoom')) {
      el.addEventListener('click', () => zoom(el));
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          zoom(el);
        }
      });
    }
  }
}
