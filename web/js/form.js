// 폼 조각과 제출 처리. 모든 쓰기 화면이 같이 쓴다.
import { mountEditors, toolbar } from './editor.js';
import { STEPS, TIERS, difficulty, html, raw, tierEmblem, toString } from './ui.js';

export const formStatus = () => html`<p class="form-status" role="alert"></p>`;

export const field = ({ label, name, value = '', type = 'text', hint = '', attrs = '' }) => html`<div class="field">
  <label for="f-${name}">${label}</label>
  <input id="f-${name}" name="${name}" type="${type}" value="${value}"${raw(attrs ? ` ${attrs}` : '')}>
  ${hint ? html`<p class="hint">${hint}</p>` : ''}
</div>`;

export const area = ({ label, name, value = '', rows = 3, hint = '', attrs = '' }) => html`<div class="field">
  <label for="f-${name}">${label}</label>
  <textarea id="f-${name}" name="${name}" rows="${rows}"${raw(attrs ? ` ${attrs}` : '')}>${value}</textarea>
  ${hint ? html`<p class="hint">${hint}</p>` : ''}
</div>`;

/** 하나만 고르는 칩 묶음. options: [[값, 표시(문자열 또는 html)]] */
export const choices = ({ legend, name, options, selected }) => html`<fieldset class="choices">
  <legend>${legend}</legend>
  <div class="choice-row">${options.map(([value, label]) => html`<label class="choice">
    <input type="radio" name="${name}" value="${value}"${raw(String(value) === String(selected) ? ' checked' : '')}>
    <span>${label}</span>
  </label>`)}</div>
</fieldset>`;

export const tierPicker = ({ legend, name, level }) => {
  const index = Math.min(Math.max(level, 1), 30) - 1;
  const tier = Math.floor(index / 5), step = index % 5;
  return html`<fieldset class="choices tier-picker" data-tier-picker="${name}">
  <legend>${legend}<span class="tier-picked" aria-live="polite">${difficulty(level)}</span></legend>
  <div class="choice-row">${TIERS.map(([, label], i) => html`<label class="choice">
    <input type="radio" name="${name}-tier" value="${i + 1}"${raw(i === tier ? ' checked' : '')}>
    <span>${tierEmblem(i)}<span class="tier-name">${label}</span></span>
  </label>`)}</div>
  <div class="choice-row tier-steps">${STEPS.map((label, i) => html`<label class="choice">
    <input type="radio" name="${name}-step" value="${i + 1}"${raw(i === step ? ' checked' : '')} aria-label="${label}">
    <span>${label}</span>
  </label>`)}</div>
</fieldset>`;
};

export const pickedLevel = (data, name) => (Number(data.get(`${name}-tier`)) - 1) * 5 + Number(data.get(`${name}-step`));

function bindTierPickers(form) {
  for (const set of form.querySelectorAll('[data-tier-picker]')) {
    const shown = set.querySelector('.tier-picked');
    set.addEventListener('change', () => {
      shown.innerHTML = toString(difficulty(pickedLevel(new FormData(form), set.dataset.tierPicker)));
    });
  }
}

/** Markdown 편집기: 작성/미리보기 탭 */
export const mdEditor = ({ label, name, value = '', rows = 18, compact = false }) => html`<div class="field md-editor${compact ? ' md-compact' : ''}" data-md-editor>
  <div class="md-head">
    <label for="f-${name}">${label}</label>
    <div class="md-tabs" role="tablist" aria-label="${label} 보기">
      <button type="button" role="tab" aria-selected="true" data-tab="write">작성</button>
      <button type="button" role="tab" aria-selected="false" data-tab="preview">미리보기</button>
      ${compact ? '' : html`<button type="button" role="tab" aria-selected="false" data-tab="split">나란히</button>`}
    </div>
  </div>
  ${toolbar(compact)}
  <div class="md-body">
  <textarea id="f-${name}" name="${name}" rows="${rows}" spellcheck="false">${value}</textarea>
  <div class="md-preview prose" hidden></div>
  </div>
</div>`;

/**
 * 폼 제출을 API 호출로 바꾼다. onSubmit(FormData)이 던진 오류는 폼 아래에 보여 준다.
 * 편집기 탭도 여기서 연결한다.
 */
export function bindForm(form, onSubmit) {
  mountEditors(form);
  bindTierPickers(form);
  const status = form.querySelector('.form-status');
  const submit = form.querySelector('[type="submit"]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (Array.from(form.querySelectorAll('[data-md-editor]')).some(editor => Number(editor.dataset.uploading) > 0)) {
      status.textContent = '이미지 업로드가 끝난 뒤 저장하세요.';
      return;
    }
    status.textContent = '';
    submit.disabled = true;
    form.setAttribute('aria-busy', 'true');
    try {
      await onSubmit(new FormData(form));
    } catch (err) {
      status.textContent = err.message;
    } finally {
      submit.disabled = false;
      form.removeAttribute('aria-busy');
    }
  });
}

/** 확인을 받고 실행하는 버튼(지우기 등) */
export function bindConfirm(button, message, action, okLabel = '지우기') {
  let pending = false;
  button?.addEventListener('click', () => {
    if (pending) return;
    const dialog = document.createElement('dialog');
    dialog.className = 'confirm-dialog';
    dialog.innerHTML = toString(html`<p class="confirm-message">${message}</p>
      <p class="confirm-error" role="alert"></p>
      <div class="confirm-actions">
        <button type="button" class="btn btn-ghost btn-small" data-cancel>취소</button>
        <button type="button" class="btn btn-small" data-ok>${okLabel}</button>
      </div>`);
    dialog.setAttribute('aria-label', message);
    document.body.append(dialog);
    const ok = dialog.querySelector('[data-ok]');
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (button.isConnected) button.focus();
    }, { once: true });
    dialog.addEventListener('click', (e) => {
      if (e.target !== dialog || ok.disabled) return;
      const rect = dialog.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close();
    });
    dialog.querySelector('[data-cancel]').addEventListener('click', () => dialog.close());
    ok.addEventListener('click', async () => {
      ok.disabled = true;
      pending = true;
      try {
        await action();
        dialog.close();
      } catch (err) {
        dialog.querySelector('.confirm-error').textContent = err.message;
        ok.disabled = false;
      } finally {
        pending = false;
      }
    });
    dialog.showModal();
    dialog.querySelector('[data-cancel]').focus();
  });
}

export const actionHandler = (status, action) => async (e) => {
  const button = e.currentTarget;
  button.disabled = true;
  try {
    await action();
  } catch (err) {
    if (status) status.textContent = err.message;
    button.disabled = false;
  }
};
