// 폼 조각과 제출 처리. 모든 쓰기 화면이 같이 쓴다.
import { md } from './md.js';
import { html, raw } from './ui.js';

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

/** Markdown 편집기: 작성/미리보기 탭 */
export const mdEditor = ({ label, name, value = '', rows = 18 }) => html`<div class="field md-editor" data-md-editor>
  <div class="md-head">
    <label for="f-${name}">${label}</label>
    <div class="md-tabs" role="tablist" aria-label="${label} 보기">
      <button type="button" role="tab" aria-selected="true" data-tab="write">작성</button>
      <button type="button" role="tab" aria-selected="false" data-tab="preview">미리보기</button>
    </div>
  </div>
  <textarea id="f-${name}" name="${name}" rows="${rows}" spellcheck="false">${value}</textarea>
  <div class="md-preview prose" hidden></div>
  <p class="hint">Markdown: ## 제목, - 목록, \`코드\`, \`\`\`코드 블록\`\`\`, [링크](https://…)</p>
</div>`;

function mountEditors(root) {
  for (const editor of root.querySelectorAll('[data-md-editor]')) {
    const textarea = editor.querySelector('textarea');
    const preview = editor.querySelector('.md-preview');
    editor.querySelector('.md-tabs').addEventListener('click', (e) => {
      const tab = e.target.closest('[data-tab]');
      if (!tab) return;
      const showPreview = tab.dataset.tab === 'preview';
      for (const b of editor.querySelectorAll('[data-tab]')) b.setAttribute('aria-selected', String(b === tab));
      if (showPreview) preview.innerHTML = md(textarea.value) || '<p class="empty">미리 볼 내용이 없습니다.</p>';
      preview.hidden = !showPreview;
      textarea.hidden = showPreview;
    });
  }
}

/**
 * 폼 제출을 API 호출로 바꾼다. onSubmit(FormData)이 던진 오류는 폼 아래에 보여 준다.
 * 편집기 탭도 여기서 연결한다.
 */
export function bindForm(form, onSubmit) {
  mountEditors(form);
  const status = form.querySelector('.form-status');
  const submit = form.querySelector('[type="submit"]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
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
export function bindConfirm(button, message, action) {
  button?.addEventListener('click', async () => {
    if (!window.confirm(message)) return;
    button.disabled = true;
    try {
      await action();
    } catch (err) {
      window.alert(err.message);
      button.disabled = false;
    }
  });
}
