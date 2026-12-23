/* ==========================================================================
   LinGrow AI — TurnUI
   Shared pieces for conversation-style practice screens (Simulator,
   Everyday conversations):
     - Ignis thinking row while the server/AI works
     - Retry panel for failed requests (keeps the student's answer)
     - Mic mount with all MicUI states + Ignis state
     - Composer markup (voice + text) reused by both modules
   ========================================================================== */

window.TurnUI = (function () {
  const safe = (v) => (typeof esc === 'function' ? esc(v) : String(v == null ? '' : v));

  function ignisSvg(state, size) {
    return typeof Ignis !== 'undefined' ? Ignis.render(state, size) : '';
  }

  /** Ignis thinking row shown while a request is in flight. */
  function thinking(label = 'Ignis is thinking…') {
    return `<div class="turn-thinking">${ignisSvg('thinking', 44)}<span>${safe(label)}</span></div>`;
  }

  /** Error panel with a retry button. The caller binds the retry id. */
  function retry({ title = 'Message not sent', message = '', retryId = 'turn-retry-btn', retryLabel = 'Retry' } = {}) {
    if (typeof PracticeUI === 'undefined') {
      return `<div class="turn-retry" id="turn-retry-block">${safe(message)}</div>`;
    }
    return `<div class="turn-retry" id="turn-retry-block">
      ${PracticeUI.error({
        title,
        body: message,
        retry: `<button type="button" class="ui-btn ui-btn--sm" id="${retryId}">${safe(retryLabel)}</button>`,
      })}
    </div>`;
  }

  /**
   * Render the mic control (MicUI states) into a host and keep Ignis in sync.
   * onAction receives 'start' | 'stop'.
   */
  function mountMic(host, { state = 'idle', ignisHost = null, onAction = null, idleLabel = 'Tap the mic to speak', resultLabel = 'Ready for another turn' } = {}) {
    if (!host) return;
    host.innerHTML = MicUI.markup(state, { idleLabel, resultLabel });
    host.querySelector('[data-mic-action]')?.addEventListener('click', () => {
      if (onAction) onAction(state === 'recording' ? 'stop' : 'start');
    });
    if (ignisHost) {
      const ignisState = state === 'recording' ? 'listening' : state === 'processing' ? 'thinking' : 'idle';
      ignisHost.innerHTML = ignisSvg(ignisState, 68);
    }
  }

  /**
   * Composer markup shared by the conversation modules.
   * Ids are parameterised so each module keeps its own bindings.
   */
  function composerHtml({
    mode = 'voice',
    voiceId = 'turn-voice-controls',
    formId = 'turn-text-form',
    inputId = 'turn-text-input',
    sendId = 'turn-send-text',
    micMountId = 'turn-mic-mount',
    ignisId = 'turn-ignis',
    toggleId = 'turn-toggle-mode',
    toggleLabelId = 'turn-toggle-label',
    hintId = 'turn-request-hint',
    statusId = 'turn-status',
    placeholder = 'Type your response…',
  } = {}) {
    const isVoice = mode === 'voice';
    return `
      <div class="sim-input-tools">
        ${hintId ? `<button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" id="${hintId}">${lucide('sparkles', 14)} Hint</button>` : ''}
        <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" id="${toggleId}">${lucide('pen-line', 14)} <span id="${toggleLabelId}">${isVoice ? 'Type instead' : 'Use voice'}</span></button>
        <span class="sim-input-status" id="${statusId}" role="status" aria-live="polite">Ready to respond</span>
      </div>
      <div id="${voiceId}" class="sim-voice-controls" ${isVoice ? '' : 'hidden'}>
        <div class="sim-voice-row">
          <div class="sim-ignis" id="${ignisId}" aria-hidden="true"></div>
          <div id="${micMountId}" class="sim-mic-mount"></div>
        </div>
      </div>
      <form id="${formId}" class="sim-text-form" ${isVoice ? 'hidden' : ''}>
        <label class="sr-only" for="${inputId}">Type your response</label>
        <textarea id="${inputId}" class="field-input" rows="2" aria-label="Your response" placeholder="${safe(placeholder)}"></textarea>
        <button type="submit" class="ui-btn" id="${sendId}">Send ${lucide('arrow-right', 16)}</button>
      </form>`;
  }

  /** Disable the composer while a request is in flight (blocks double sends). */
  function setSending(root, sending, ids = {}) {
    const scope = root || document;
    const { sendId = 'turn-send-text', micSelector = '[data-mic-action]' } = ids;
    const send = scope.querySelector(`#${sendId}`);
    if (send) send.disabled = sending;
    scope.querySelectorAll(micSelector).forEach((b) => { b.disabled = sending; });
  }

  return { thinking, retry, mountMic, composerHtml, setSending };
})();
