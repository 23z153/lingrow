/* ==========================================================================
   LinGrow AI — PracticeUI
   Reusable building blocks for practice screens:
     one task per screen: goal → activity → instant feedback → next step
     loading / empty / error / success states
   All markup is class-based; styles live in css/redesign.css.
   ========================================================================== */

window.PracticeUI = (function () {
  const safe = (v) => (typeof esc === 'function' ? esc(v) : String(v == null ? '' : v));
  const icon = (name, size = 20) => (typeof lucide === 'function' ? lucide(name, size) : '');

  /**
   * Screen header with a back action.
   * backView is a view id; backAction can be a function name for custom flows.
   */
  function head({ title, subtitle = '', fantasy = '', iconName = 'book-open', backView = null, backAction = null, backLabel = 'Back' }) {
    const back = backView || backAction
      ? `<button type="button" class="practice-back" ${backView ? `data-back-view="${safe(backView)}"` : `data-back-action="${safe(backAction)}"`}>${icon('chevron-right', 16)}<span>${safe(backLabel)}</span></button>`
      : '';
    return `
      <div class="practice-head">
        ${back}
        <div class="practice-head__titles">
          <h1 class="practice-head__title">${safe(title)}</h1>
          ${fantasy ? `<div class="practice-head__fantasy">${safe(fantasy)}</div>` : ''}
          ${subtitle ? `<p class="practice-head__sub">${safe(subtitle)}</p>` : ''}
        </div>
        <span class="practice-head__icon" aria-hidden="true">${icon(iconName, 24)}</span>
      </div>`;
  }

  /** "Question 3 of 10" with a dot per question (dots loader for loading sets). */
  function progress({ current = 0, total = 0, label = '' }) {
    if (!total) return '';
    const dots = Array.from({ length: total })
      .map((_, i) => `<span class="practice-dot ${i < current ? 'is-done' : i === current ? 'is-current' : ''}" aria-hidden="true"></span>`)
      .join('');
    return `
      <div class="practice-progress">
        <div class="practice-progress__label">${safe(label || `Question ${Math.min(current + 1, total)} of ${total}`)}</div>
        <div class="practice-progress__dots" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${current}" aria-label="${safe(label || 'Progress')}">${dots}</div>
      </div>`;
  }

  function loading(container, variant = 'dots', label = 'Loading…') {
    if (window.Loader) return Loader.show(container, variant, { label });
    container.innerHTML = `<div class="practice-loading">${safe(label)}</div>`;
    return { hide() { container.innerHTML = ''; } };
  }

  function empty({ title, body = '', action = '' }) {
    return `
      <div class="practice-empty" role="status">
        <div class="practice-empty__icon" aria-hidden="true">${icon('book-open', 26)}</div>
        <div class="practice-empty__title">${safe(title)}</div>
        ${body ? `<div class="practice-empty__body">${safe(body)}</div>` : ''}
        ${action ? `<div class="practice-empty__action">${action}</div>` : ''}
      </div>`;
  }

  function error({ title = 'Something went wrong', body = '', retry = '' }) {
    return `
      <div class="practice-error" role="alert">
        <div class="practice-error__title">${icon('x', 18)} ${safe(title)}</div>
        ${body ? `<div class="practice-error__body">${safe(body)}</div>` : ''}
        ${retry ? `<div class="practice-error__action">${retry}</div>` : ''}
      </div>`;
  }

  /** Instant feedback after an answer. actions is caller-provided HTML. */
  function feedback({ type = 'ok', title = '', body = '', actions = '' }) {
    return `
      <div class="practice-feedback practice-feedback--${safe(type)}" role="status">
        <div class="practice-feedback__title">${icon(type === 'ok' ? 'check' : type === 'bad' ? 'x' : 'sparkles', 18)} ${safe(title)}</div>
        ${body ? `<div class="practice-feedback__body">${body}</div>` : ''}
        ${actions ? `<div class="practice-feedback__actions">${actions}</div>` : ''}
      </div>`;
  }

  /**
   * Result summary with a next action.
   * bars: [{ label, value, weight? }]
   */
  function result({ score = 0, passed = false, title = '', subtitle = '', bars = [], tip = '', actions = '' }) {
    const pct = Math.max(0, Math.min(100, Math.round(score)));
    return `
      <div class="practice-result">
        <div class="practice-result__top">
          <div class="practice-ring ${passed ? 'is-pass' : 'is-retry'}" style="--pct:${pct}">
            <span class="practice-ring__value">${pct}</span>
          </div>
          <div>
            <div class="practice-result__title">${safe(title || (passed ? 'Well done' : 'Keep practicing'))}</div>
            ${subtitle ? `<div class="practice-result__sub">${safe(subtitle)}</div>` : ''}
          </div>
        </div>
        ${
          bars.length
            ? `<div class="practice-bars">
                ${bars
                  .map(
                    (b) => `
                  <div class="practice-bar">
                    <div class="practice-bar__head"><span>${safe(b.label)}${b.weight ? ` · ${b.weight}%` : ''}</span><span>${Math.round(b.value)}%</span></div>
                    <div class="practice-bar__track"><div class="practice-bar__fill" style="width:${Math.max(0, Math.min(100, b.value))}%"></div></div>
                  </div>`
                  )
                  .join('')}
              </div>`
            : ''
        }
        ${tip ? `<div class="practice-result__tip">${icon('sparkles', 16)} <span>${safe(tip)}</span></div>` : ''}
        ${actions ? `<div class="practice-result__actions">${actions}</div>` : ''}
      </div>`;
  }

  /** Bind any data-back-view / data-back-action buttons inside a root. */
  function bindBack(root) {
    root.querySelectorAll('[data-back-view]').forEach((btn) => {
      btn.addEventListener('click', () => setView(btn.getAttribute('data-back-view')));
    });
    root.querySelectorAll('[data-back-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const fn = window[btn.getAttribute('data-back-action')];
        if (typeof fn === 'function') fn();
      });
    });
  }

  return { head, progress, loading, empty, error, feedback, result, bindBack };
})();
