/* ==========================================================================
   LinGrow AI — reusable loader component
   Variants: egg | skeleton | flame | waveform | dots | spinner
   Policy:
     - mount only after 300 ms (fast paints never flash a loader)
     - at 10 s explain what is happening and offer Cancel / Retry
     - never fake percentages or add artificial delays
   ========================================================================== */

window.Loader = (function () {
  function escapeText(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function variantMarkup(variant) {
    switch (variant) {
      case 'egg':
        return `
          <div class="lg-egg" aria-hidden="true">
            <div class="lg-egg__body"></div>
            <div class="lg-egg__crack"></div>
            <img class="lg-egg__peek" src="/img/dragon/dragon-stage-1.jpg" alt="" />
          </div>`;
      case 'flame':
        return `<div class="lg-flame" aria-hidden="true"><span class="lg-flame__puff"></span><span class="lg-flame__puff"></span><span class="lg-flame__puff"></span></div>`;
      case 'waveform':
        return `
          <div class="lg-wave" aria-hidden="true">
            ${Array.from({ length: 9 })
              .map((_, i) => `<span class="lg-wave__bar" style="animation-delay:${(i * 0.08).toFixed(2)}s"></span>`)
              .join('')}
          </div>
          <div class="lg-tiles" aria-hidden="true"><span class="lg-tile">word</span><span class="lg-tile">by</span><span class="lg-tile">word</span></div>`;
      case 'dots':
        return `<div class="lg-dots" aria-hidden="true">${'<span class="lg-dots__dot"></span>'.repeat(5)}</div>`;
      case 'skeleton':
        return `
          <div class="lg-skeleton" aria-hidden="true">
            <div class="lg-skeleton__line"></div>
            <div class="lg-skeleton__line"></div>
            <div class="lg-skeleton__line"></div>
            <div class="lg-skeleton__line"></div>
          </div>`;
      case 'spinner':
      default:
        return '<span class="lg-spinner" aria-hidden="true"></span>';
    }
  }

  /**
   * Show a loader inside `container`.
   * @returns {{hide: Function, setLabel: Function}}
   */
  function show(container, variant = 'spinner', opts = {}) {
    if (!container) return { hide() {}, setLabel() {} };

    const {
      label = 'Loading…',
      slowLabel = 'Still working… this can take a moment.',
      onCancel = null,
      onRetry = null,
      delay = 300,
      slowAfter = 10000,
    } = opts;

    const token = (container.__loaderToken = (container.__loaderToken || 0) + 1);
    let shown = false;
    let slowTimer = null;

    const owns = () => container.__loaderToken === token;
    const hide = () => {
      clearTimeout(delayTimer);
      if (slowTimer) clearTimeout(slowTimer);
      // Never wipe content the view rendered over the loader.
      if (shown && owns() && container.querySelector('.lg-loader')) container.innerHTML = '';
    };

    const mount = () => {
      if (!owns()) return;
      shown = true;
      container.innerHTML = `
        <div class="lg-loader" data-loader-variant="${variant}">
          ${variantMarkup(variant)}
          <div class="lg-loader__label">${escapeText(label)}</div>
          <div class="lg-loader__status" role="status" aria-live="polite" hidden></div>
          <div class="lg-loader__actions" hidden>
            ${onCancel ? '<button type="button" class="lg-loader__btn" data-loader-cancel>Cancel</button>' : ''}
            ${onRetry ? '<button type="button" class="lg-loader__btn" data-loader-retry>Retry</button>' : ''}
          </div>
        </div>`;

      const statusEl = container.querySelector('.lg-loader__status');
      const actionsEl = container.querySelector('.lg-loader__actions');

      slowTimer = setTimeout(() => {
        if (!owns()) return;
        if (statusEl) {
          statusEl.hidden = false;
          statusEl.textContent = slowLabel;
        }
        if (actionsEl && (onCancel || onRetry)) actionsEl.hidden = false;
      }, slowAfter);

      container.querySelector('[data-loader-cancel]')?.addEventListener('click', () => {
        hide();
        if (onCancel) onCancel();
      });
      container.querySelector('[data-loader-retry]')?.addEventListener('click', () => {
        hide();
        if (onRetry) onRetry();
      });
    };

    const delayTimer = setTimeout(mount, delay);

    return {
      hide,
      setLabel(text) {
        const el = container.querySelector('.lg-loader__label');
        if (el) el.textContent = text;
      },
    };
  }

  function hide(container) {
    if (container) {
      container.__loaderToken = (container.__loaderToken || 0) + 1;
      container.innerHTML = '';
    }
  }

  /**
   * Button-level loading: keeps width, blocks double taps, restores on end.
   */
  function button(btn, isLoading, loadingLabel = null) {
    if (!btn) return;
    if (isLoading) {
      if (btn.dataset.loading === '1') return;
      btn.dataset.loading = '1';
      btn.dataset.originalHtml = btn.innerHTML;
      btn.disabled = true;
      btn.classList.add('is-loading');
      btn.innerHTML = `<span class="lg-spinner" aria-hidden="true"></span>${loadingLabel ? ` ${escapeText(loadingLabel)}` : ''}`;
    } else if (btn.dataset.loading === '1') {
      btn.dataset.loading = '0';
      btn.disabled = false;
      btn.classList.remove('is-loading');
      btn.innerHTML = btn.dataset.originalHtml || btn.innerHTML;
    }
  }

  return { show, hide, button };
})();
