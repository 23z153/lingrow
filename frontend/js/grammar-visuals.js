/* ==========================================================================
   Grammar Castle — Reusable Safe HTML/SVG Visual Components
   --------------------------------------------------------------------------
   - Driven purely by structured JSON from GrammarTopic.lesson.visuals[].
   - NEVER injects raw HTML from the database: every string is escaped via esc().
   - Never relies on colour alone: every segment carries explicit text labels.
   - Accessible: role="figure", figcaption, aria-label / alt text, dark mode
     and 360px responsive support via grammar-lesson.css.
   ========================================================================== */

(function () {
  'use strict';

  function escText(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeRoleKey(role) {
    const k = String(role || 'other').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    if (['subject', 'verb', 'predicate', 'object', 'complement', 'modifier', 'connector', 'auxiliary', 'fragment', 'time', 'place'].includes(k)) {
      return k;
    }
    return 'other';
  }

  function renderSentenceAnatomy(data) {
    const parts = Array.isArray(data && data.parts) ? data.parts : [];
    const legend = Array.isArray(data && data.legend) ? data.legend : [];
    const note = data && data.note ? String(data.note) : '';
    const status = data && data.status ? String(data.status) : '';

    const partsHtml = parts.map((p) => {
      const roleKey = safeRoleKey(p.role);
      const roleTag = p.tag ? ` <span class="gl-anat__tag">&middot; ${escText(p.tag)}</span>` : '';
      return `
        <span class="gl-anat__seg gl-role--${roleKey}">
          <span class="gl-anat__text">${escText(p.text)}</span>
          <span class="gl-anat__label">${escText(p.label)}${roleTag}</span>
        </span>`;
    }).join('');

    const statusBadge = status
      ? `<span class="gl-anat__status ${status === 'incomplete' ? 'is-incomplete' : 'is-complete'}">${status === 'incomplete' ? '✗ Incomplete' : '✓ Complete'}</span>`
      : '';

    const legendHtml = legend.length
      ? `<div class="gl-anat__legend">${legend.map((l) => `<span class="gl-anat__legend-item gl-role--${safeRoleKey(l.role)}">${escText(l.label)}</span>`).join('')}</div>`
      : '';

    return `
      <div class="gl-vis-anatomy">
        ${statusBadge ? `<div class="gl-anat__head">${statusBadge}</div>` : ''}
        <div class="gl-anat__row">${partsHtml}</div>
        ${note ? `<p class="gl-vis-note">${escText(note)}</p>` : ''}
        ${legendHtml}
      </div>`;
  }

  function renderTimeline(data) {
    const events = Array.isArray(data && data.events) ? data.events : [];
    const markers = events.map((ev) => {
      const pos = Math.max(8, Math.min(92, Number(ev.position != null ? ev.position : 50)));
      const kind = ev.kind === 'range' ? 'range' : 'point';
      const endPos = kind === 'range' ? Math.max(pos + 6, Math.min(94, Number(ev.endPosition != null ? ev.endPosition : pos + 20))) : pos;
      if (kind === 'range') {
        const w = endPos - pos;
        const cx = (pos + endPos) / 2;
        return `
          <rect x="${pos}%" y="38" width="${w}%" height="12" rx="6" class="gl-tl__range" />
          <text x="${cx}%" y="28" text-anchor="middle" class="gl-tl__label">${escText(ev.label)}</text>`;
      }
      return `
        <circle cx="${pos}%" cy="44" r="7" class="gl-tl__dot" />
        <text x="${pos}%" y="26" text-anchor="middle" class="gl-tl__label">${escText(ev.label)}</text>`;
    }).join('');

    const detailsHtml = events.map((ev) => `
      <div class="gl-tl__detail">
        <strong>${escText(ev.label)}</strong>
        ${ev.example ? `<span class="gl-tl__example">${escText(ev.example)}</span>` : ''}
      </div>`).join('');

    return `
      <div class="gl-vis-timeline">
        <svg viewBox="0 0 600 92" class="gl-tl__svg" role="presentation" aria-hidden="true">
          <line x1="24" y1="44" x2="576" y2="44" class="gl-tl__axis" />
          <polygon points="576,39 588,44 576,49" class="gl-tl__arrow" />
          <line x1="50%" y1="30" x2="50%" y2="58" class="gl-tl__now" />
          <text x="8%" y="76" text-anchor="middle" class="gl-tl__zone">PAST</text>
          <text x="50%" y="76" text-anchor="middle" class="gl-tl__zone gl-tl__zone--now">NOW</text>
          <text x="92%" y="76" text-anchor="middle" class="gl-tl__zone">FUTURE</text>
          ${markers}
        </svg>
        <div class="gl-tl__details">${detailsHtml}</div>
      </div>`;
  }

  function renderPositionScene(data) {
    const items = Array.isArray(data && data.items) ? data.items : [];
    const cards = items.map((item) => {
      const prep = String(item.preposition || item.label || '').toLowerCase();
      let ball = { cx: 80, cy: 26 };
      if (prep === 'in' || prep === 'inside') ball = { cx: 80, cy: 62 };
      else if (prep === 'under' || prep === 'below') ball = { cx: 80, cy: 98 };
      else if (prep === 'beside' || prep === 'next to') ball = { cx: 126, cy: 62 };
      else if (prep === 'behind') ball = { cx: 108, cy: 40 };
      else if (prep === 'in front of') ball = { cx: 52, cy: 84 };
      else if (prep === 'between') ball = { cx: 80, cy: 62 };
      return `
        <div class="gl-pos__card">
          <svg viewBox="0 0 160 116" class="gl-pos__svg" role="presentation" aria-hidden="true">
            <rect x="48" y="40" width="64" height="44" rx="6" class="gl-pos__box" />
            ${prep === 'between' ? '<rect x="14" y="46" width="24" height="36" rx="4" class="gl-pos__box" /><rect x="122" y="46" width="24" height="36" rx="4" class="gl-pos__box" />' : ''}
            <circle cx="${ball.cx}" cy="${ball.cy}" r="11" class="gl-pos__ball" />
          </svg>
          <div class="gl-pos__word">${escText(item.preposition || item.label)}</div>
          ${item.example ? `<div class="gl-pos__ex">${escText(item.example)}</div>` : ''}
        </div>`;
    }).join('');
    return `<div class="gl-vis-position">${cards}</div>`;
  }

  function renderComparison(data) {
    const columns = Array.isArray(data && data.columns) ? data.columns : [];
    const rows = Array.isArray(data && data.rows) ? data.rows : [];
    const headHtml = columns.map((c) => `<th scope="col">${escText(c)}</th>`).join('');
    const bodyHtml = rows.map((row) => {
      const cells = Array.isArray(row) ? row : (Array.isArray(row && row.cells) ? row.cells : []);
      return `<tr>${cells.map((cell, i) => (i === 0 ? `<th scope="row">${escText(cell)}</th>` : `<td>${escText(cell)}</td>`)).join('')}</tr>`;
    }).join('');
    return `
      <div class="gl-vis-comparison">
        <table class="gl-cmp__table">
          <thead><tr>${headHtml}</tr></thead>
          <tbody>${bodyHtml}</tbody>
        </table>
      </div>`;
  }

  function renderDecisionFlow(data) {
    const steps = Array.isArray(data && data.steps) ? data.steps : [];
    const stepsHtml = steps.map((st, idx) => {
      const branches = Array.isArray(st.branches) ? st.branches : [];
      const branchesHtml = branches.length
        ? `<div class="gl-flow__branches">${branches.map((b) => `
            <div class="gl-flow__branch ${b.tone === 'warn' ? 'is-warn' : b.tone === 'good' ? 'is-good' : ''}">
              <span class="gl-flow__branch-label">${escText(b.when)}</span>
              <span class="gl-flow__branch-outcome">${escText(b.result)}</span>
              ${b.example ? `<span class="gl-flow__branch-ex">${escText(b.example)}</span>` : ''}
            </div>`).join('')}</div>`
        : '';
      return `
        <div class="gl-flow__step">
          <div class="gl-flow__node">
            <span class="gl-flow__num">${idx + 1}</span>
            <span class="gl-flow__q">${escText(st.question || st.label)}</span>
          </div>
          ${branchesHtml}
        </div>
        ${idx < steps.length - 1 ? '<div class="gl-flow__connector" aria-hidden="true">↓</div>' : ''}`;
    }).join('');
    return `<div class="gl-vis-flow">${stepsHtml}</div>`;
  }

  function renderBuildingBlocks(data) {
    const blocks = Array.isArray(data && data.blocks) ? data.blocks : [];
    const result = data && data.result ? String(data.result) : '';
    const blocksHtml = blocks.map((b, idx) => `
      ${idx > 0 ? '<span class="gl-blk__plus" aria-hidden="true">+</span>' : ''}
      <div class="gl-blk__slot gl-role--${safeRoleKey(b.role)}">
        <span class="gl-blk__label">${escText(b.label)}</span>
        <span class="gl-blk__example">${escText(b.example)}</span>
      </div>`).join('');
    return `
      <div class="gl-vis-blocks">
        <div class="gl-blk__row">${blocksHtml}</div>
        ${result ? `<div class="gl-blk__result"><span class="gl-blk__result-tag">Result</span> <span>${escText(result)}</span></div>` : ''}
      </div>`;
  }

  function renderCategoryTree(data) {
    const root = escText(data && data.root ? data.root : '');
    const branches = Array.isArray(data && data.branches) ? data.branches : [];
    const branchesHtml = branches.map((b) => {
      const items = Array.isArray(b.items) ? b.items : [];
      return `
        <div class="gl-tree__branch">
          <div class="gl-tree__node">${escText(b.label)}</div>
          ${b.note ? `<div class="gl-tree__note">${escText(b.note)}</div>` : ''}
          ${items.length ? `<ul class="gl-tree__leaves">${items.map((it) => `<li>${escText(it)}</li>`).join('')}</ul>` : ''}
        </div>`;
    }).join('');
    return `
      <div class="gl-vis-tree">
        <div class="gl-tree__root">${root}</div>
        <div class="gl-tree__stem" aria-hidden="true"></div>
        <div class="gl-tree__branches">${branchesHtml}</div>
      </div>`;
  }

  function renderLinkingArrows(data) {
    const pairs = Array.isArray(data && data.pairs) ? data.pairs : [];
    const rowsHtml = pairs.map((p) => `
      <div class="gl-link__row">
        <span class="gl-link__box gl-role--${safeRoleKey(p.leftRole || 'subject')}">
          <span class="gl-link__tag">${escText(p.leftLabel || 'Subject')}</span>
          <span class="gl-link__text">${escText(p.left)}</span>
        </span>
        <span class="gl-link__arrow" aria-hidden="true">
          <span class="gl-link__verb">${escText(p.connector || '=')}</span>
          <span class="gl-link__sym">&harr;</span>
        </span>
        <span class="gl-link__box gl-role--${safeRoleKey(p.rightRole || 'complement')}">
          <span class="gl-link__tag">${escText(p.rightLabel || 'Complement')}</span>
          <span class="gl-link__text">${escText(p.right)}</span>
        </span>
        ${p.note ? `<span class="gl-link__note">${escText(p.note)}</span>` : ''}
      </div>`).join('');
    return `<div class="gl-vis-linking">${rowsHtml}</div>`;
  }

  function renderComparisonLadder(data) {
    const items = Array.isArray(data && data.items) ? data.items : [];
    const rowsHtml = items.map((it) => `
      <div class="gl-ladder__row">
        <div class="gl-ladder__step gl-ladder__step--1">
          <span class="gl-ladder__deg">Base (1)</span>
          <span class="gl-ladder__word">${escText(it.base)}</span>
        </div>
        <span class="gl-ladder__sep" aria-hidden="true">&rarr;</span>
        <div class="gl-ladder__step gl-ladder__step--2">
          <span class="gl-ladder__deg">Comparative (2)</span>
          <span class="gl-ladder__word">${escText(it.comparative)}</span>
        </div>
        <span class="gl-ladder__sep" aria-hidden="true">&rarr;</span>
        <div class="gl-ladder__step gl-ladder__step--3">
          <span class="gl-ladder__deg">Superlative (3+)</span>
          <span class="gl-ladder__word">${escText(it.superlative)}</span>
        </div>
      </div>`).join('');
    return `<div class="gl-vis-ladder">${rowsHtml}</div>`;
  }

  function renderReplacementMap(data) {
    const pairs = Array.isArray(data && data.pairs) ? data.pairs : [];
    const rowsHtml = pairs.map((p) => `
      <div class="gl-rep__row">
        <span class="gl-rep__from">
          <span class="gl-rep__tag">Noun</span>
          <span>${escText(p.from)}</span>
        </span>
        <span class="gl-rep__arrow" aria-hidden="true">&rarr;</span>
        <span class="gl-rep__to">
          <span class="gl-rep__tag">${escText(p.role || 'Pronoun')}</span>
          <span>${escText(p.to)}</span>
        </span>
        ${p.example ? `<span class="gl-rep__ex">${escText(p.example)}</span>` : ''}
      </div>`).join('');
    return `<div class="gl-vis-replace">${rowsHtml}</div>`;
  }

  function renderVisual(visual) {
    if (!visual || typeof visual !== 'object') return '';
    const alt = escText(visual.alt || 'Grammar diagram');
    const caption = visual.caption ? escText(visual.caption) : '';
    let inner = '';
    switch (visual.type) {
      case 'sentenceAnatomy':
        inner = renderSentenceAnatomy(visual.data);
        break;
      case 'timeline':
        inner = renderTimeline(visual.data);
        break;
      case 'positionScene':
        inner = renderPositionScene(visual.data);
        break;
      case 'comparison':
        inner = renderComparison(visual.data);
        break;
      case 'decisionFlow':
        inner = renderDecisionFlow(visual.data);
        break;
      case 'buildingBlocks':
        inner = renderBuildingBlocks(visual.data);
        break;
      case 'categoryTree':
        inner = renderCategoryTree(visual.data);
        break;
      case 'linkingArrows':
        inner = renderLinkingArrows(visual.data);
        break;
      case 'comparisonLadder':
        inner = renderComparisonLadder(visual.data);
        break;
      case 'replacementMap':
        inner = renderReplacementMap(visual.data);
        break;
      default:
        return '';
    }
    return `
      <figure class="gl-figure" role="figure" aria-label="${alt}">
        <span class="sr-only">${alt}</span>
        ${inner}
        ${caption ? `<figcaption class="gl-figure__caption">${caption}</figcaption>` : ''}
      </figure>`;
  }

  window.GrammarVisuals = {
    render: renderVisual,
    esc: escText,
  };
})();
