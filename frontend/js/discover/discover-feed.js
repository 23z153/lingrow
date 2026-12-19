(function () {
  'use strict';
  window.LinGrowDiscover = window.LinGrowDiscover || {};

  const BATCH_SIZE = 10;
  const PREFETCH_THRESHOLD = 3;
  const SWIPE_THRESHOLD = 50;
  const WHEEL_THRESHOLD = 24;
  const NAV_LOCK_MS = 380;
  const OBSERVER_THRESHOLD = 0.55;

  let session = null;
  let feedSeq = 0;

  function notify(msg, kind) {
    try {
      if (typeof toast === 'function') toast(msg, kind || 'info');
    } catch (_) {}
  }

  function escSafe(value) {
    const s = value === null || value === undefined ? '' : String(value);
    if (typeof esc === 'function') return esc(s);
    return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function isSafeMediaUrl(ref) {
    return typeof ref === 'string' && (/^https:\/\//i.test(ref) || (ref.startsWith('/') && !ref.startsWith('//')));
  }

  function reelClassesOn() {
    const view = document.getElementById('view');
    if (view) view.classList.add('view--reel');
    if (document.body) document.body.classList.add('discover-reel-active');
  }

  function reelClassesOff() {
    const view = document.getElementById('view');
    if (view) view.classList.remove('view--reel');
    if (document.body) document.body.classList.remove('discover-reel-active');
  }

  function stopProgressTimer(s) {
    if (s && s.progressTimer) {
      clearInterval(s.progressTimer);
      s.progressTimer = null;
    }
  }

  function clearScrollTarget(s) {
    if (s.scrollTargetTimer) {
      clearTimeout(s.scrollTargetTimer);
      s.scrollTargetTimer = null;
    }
    s.scrollTargetIndex = null;
  }

  function setScrollTarget(s, idx) {
    clearScrollTarget(s);
    s.scrollTargetIndex = idx;
    s.scrollTargetTimer = setTimeout(() => {
      s.scrollTargetIndex = null;
      s.scrollTargetTimer = null;
    }, 700);
  }

  function bindListener(s, target, type, fn, options) {
    target.addEventListener(type, fn, options);
    s.listeners.push(() => {
      try { target.removeEventListener(type, fn, options); } catch (_) {}
    });
  }

  function shortText(text, max) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return '';
    return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
  }

  function buildItemEl(s, video, index) {
    const id = String(video._id);
    const allocation = video.allocationCategory === 'ENGLISH' || video.isEnglishLearning ? 'ENGLISH' : 'INTEREST';
    const category = video.mainCategory || 'general';
    const liked = Boolean(video.userState && video.userState.liked);
    const saved = Boolean(video.userState && video.userState.saved);
    const desc = shortText(video.description, 150);
    const duration = Number(video.durationSeconds) > 0 ? `${video.durationSeconds}s` : '';
    const metaBits = [category, video.englishLevel || 'B1', duration].filter(Boolean).join(' · ');
    const allocationLabel = allocation === 'ENGLISH' ? 'Improve your English' : 'For your interests';
    const allocationIcon = allocation === 'ENGLISH' ? 'bi-chat-quote-fill' : 'bi-stars';

    const article = document.createElement('article');
    article.className = 'reel-item';
    article.dataset.index = String(index);
    article.dataset.videoId = id;
    article.dataset.allocation = allocation;
    article.setAttribute('role', 'group');
    article.setAttribute('aria-roledescription', 'reel');
    article.setAttribute('aria-label', `Reel ${index + 1}: ${video.title || 'Short video'}`);

    article.innerHTML = `
      <div class="reel-stage">
        <img class="reel-poster" alt="" loading="lazy" decoding="async">
        <div class="reel-player-box" data-reel-player></div>
        <div class="reel-vignette" aria-hidden="true"></div>
        <div class="reel-top-overlay">
          <span class="reel-category-chip"><i class="bi bi-hash"></i>${escSafe(category)}</span>
          <span class="reel-allocation-chip" data-allocation="${allocation}"><i class="bi ${allocationIcon}"></i>${allocationLabel}</span>
        </div>
        <div class="reel-progress" aria-hidden="true"><div class="reel-progress-fill" data-reel-progress></div></div>
        <div class="reel-bottom-overlay">
          <div class="reel-meta">
            <div class="reel-creator">@${escSafe(video.creatorName || 'LinGrow')}</div>
            <h3 class="reel-title">${escSafe(video.title || 'Short video')}</h3>
            ${desc ? `<p class="reel-desc">${escSafe(desc)}</p>` : ''}
            <div class="reel-meta-sub">${escSafe(metaBits)}</div>
          </div>
          <div class="reel-actions" role="group" aria-label="Reel actions">
            <button type="button" class="reel-action-btn ${liked ? 'active' : ''}" data-reel-action="like" data-reel-id="${id}" aria-label="Like video" aria-pressed="${liked}" title="Like">
              <i class="bi ${liked ? 'bi-heart-fill' : 'bi-heart'}"></i><span class="reel-action-label">${liked ? 'Liked' : 'Like'}</span>
            </button>
            <button type="button" class="reel-action-btn ${saved ? 'active' : ''}" data-reel-action="save" data-reel-id="${id}" aria-label="Save video" aria-pressed="${saved}" title="Save">
              <i class="bi ${saved ? 'bi-bookmark-fill' : 'bi-bookmark'}"></i><span class="reel-action-label">${saved ? 'Saved' : 'Save'}</span>
            </button>
            <button type="button" class="reel-action-btn" data-reel-action="share" data-reel-id="${id}" aria-label="Share video" title="Share">
              <i class="bi bi-share"></i><span class="reel-action-label">Share</span>
            </button>
            <button type="button" class="reel-action-btn" data-reel-action="not-interested" data-reel-id="${id}" aria-label="Not interested" title="Not interested">
              <i class="bi bi-hand-thumbs-down"></i><span class="reel-action-label">Not for me</span>
            </button>
            <button type="button" class="reel-action-btn" data-reel-action="report" data-reel-id="${id}" aria-label="Report video" title="Report">
              <i class="bi bi-flag"></i><span class="reel-action-label">Report</span>
            </button>
            <button type="button" class="reel-action-btn ${s.muted ? 'is-muted' : ''}" data-reel-action="mute" data-reel-id="${id}" aria-label="Toggle mute" aria-pressed="${s.muted}" title="Mute / Unmute">
              <i class="bi ${s.muted ? 'bi-volume-mute-fill' : 'bi-volume-up-fill'}"></i><span class="reel-action-label">${s.muted ? 'Muted' : 'Sound'}</span>
            </button>
          </div>
        </div>
        <div class="reel-player-state" data-reel-state="idle" aria-hidden="true"></div>
      </div>
    `;

    const img = article.querySelector('.reel-poster');
    const thumb = String(video.thumbnailUrl || '').trim();
    if (img) {
      if (isSafeMediaUrl(thumb)) {
        img.dataset.thumb = thumb;
        img.src = thumb;
        img.addEventListener('error', () => { img.style.display = 'none'; }, { once: true });
      } else {
        img.remove();
      }
    }
    return article;
  }

  function appendItems(s, items) {
    let added = 0;
    for (const video of items || []) {
      if (!video || !video._id) continue;
      const id = String(video._id);
      if (s.byId.has(id)) continue;
      const idx = s.items.length;
      s.items.push(video);
      s.byId.set(id, video);
      const el = buildItemEl(s, video, idx);
      s.itemEls.push(el);
      s.feedEl.appendChild(el);
      if (s.observer) s.observer.observe(el);
      added += 1;
    }
    return added;
  }

  function skeletonMarkup() {
    return `
      <div class="reel-item reel-item--skeleton" aria-hidden="true">
        <div class="reel-stage reel-skeleton">
          <div class="reel-skeleton-shimmer"></div>
          <div class="reel-skeleton-lines">
            <div class="reel-skeleton-line w-40"></div>
            <div class="reel-skeleton-line w-70"></div>
            <div class="reel-skeleton-line w-50"></div>
          </div>
        </div>
      </div>
    `;
  }

  function renderEmpty(s, data) {
    const providers = (data && data.providerStatus && data.providerStatus.providers) || [];
    const ytConfigured = providers.some((p) => p.sourceType === 'youtube' && p.configured);
    s.feedEl.setAttribute('aria-busy', 'false');
    s.feedEl.innerHTML = `
      <div class="reel-empty">
        <div class="reel-empty-icon"><i class="bi bi-film"></i></div>
        <h3>No short videos available yet</h3>
        <p>${ytConfigured
          ? 'Run content discovery or ask an administrator to approve verified short videos.'
          : 'External YouTube discovery is not configured yet. Administrators can add approved LinGrow or institution short videos, or configure a verified provider.'}</p>
        <div class="reel-empty-actions">
          <button type="button" class="reel-btn reel-btn--primary" data-reel-choose-interests>Choose interests</button>
          <button type="button" class="reel-btn" data-reel-retry="feed">Retry</button>
        </div>
      </div>
    `;
  }

  function renderError(s, err) {
    s.feedEl.setAttribute('aria-busy', 'false');
    s.feedEl.innerHTML = `
      <div class="reel-empty reel-empty--error">
        <div class="reel-empty-icon"><i class="bi bi-wifi-off"></i></div>
        <h3>Couldn't load your Reels</h3>
        <p>${escSafe((err && err.message) || 'Network error. Please try again.')}</p>
        <div class="reel-empty-actions">
          <button type="button" class="reel-btn reel-btn--primary" data-reel-retry="feed">Retry</button>
        </div>
      </div>
    `;
  }

  function updateStatus(s) {
    const el = s.statusEl;
    if (!el) return;
    el.hidden = true;
    el.className = 'reel-status';
    el.innerHTML = '';
    if (s.loadMoreFailed) {
      el.hidden = false;
      el.classList.add('is-error');
      el.innerHTML = `<span>Couldn't load more reels.</span><button type="button" class="reel-status-btn" data-reel-retry="more">Retry</button>`;
      return;
    }
    if (s.loadingMore) {
      el.hidden = false;
      el.classList.add('is-loading');
      el.innerHTML = `<span class="reel-status-spinner" aria-hidden="true"></span><span>Loading more reels…</span>`;
      return;
    }
    if (s.items.length > 1 && !s.hasMore && s.activeIndex === s.items.length - 1) {
      el.hidden = false;
      el.classList.add('is-end');
      el.innerHTML = `<span>You're all caught up</span>`;
    }
  }

  function setupObserver(s) {
    if (typeof IntersectionObserver !== 'function') {
      const onScroll = () => {
        if (s.destroyed || !s.feedEl) return;
        const h = s.feedEl.clientHeight || 1;
        const idx = Math.round(s.feedEl.scrollTop / h);
        if (s.scrollTargetIndex != null) {
          if (idx === s.scrollTargetIndex) clearScrollTarget(s);
          return;
        }
        setActiveIndex(s, idx, { source: 'scroll' });
      };
      bindListener(s, s.feedEl, 'scroll', onScroll, { passive: true });
      return;
    }
    s.observer = new IntersectionObserver((entries) => {
      if (s.destroyed) return;
      let best = null;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        if (!best || entry.intersectionRatio > best.intersectionRatio) best = entry;
      }
      if (!best || best.intersectionRatio < OBSERVER_THRESHOLD) return;
      if (s.scrollTargetIndex != null) {
        const targetEl = s.itemEls[s.scrollTargetIndex];
        if (best.target === targetEl) clearScrollTarget(s);
        return;
      }
      const idx = Number(best.target.dataset.index);
      if (Number.isInteger(idx) && idx >= 0) setActiveIndex(s, idx, { source: 'observer' });
    }, { root: s.feedEl, threshold: [0.25, OBSERVER_THRESHOLD, 0.75] });
    s.itemEls.forEach((el) => s.observer.observe(el));
  }

  function startProgressTimer(s) {
    stopProgressTimer(s);
    s.progressTimer = setInterval(() => {
      if (s.destroyed || !s.activeEl) return;
      const player = window.LinGrowDiscover.player;
      if (!player || typeof player.getProgress !== 'function') return;
      const p = player.getProgress();
      const bar = s.activeEl.querySelector('.reel-progress');
      const fill = s.activeEl.querySelector('[data-reel-progress]');
      if (!fill || !bar) return;
      const pct = p && Number.isFinite(p.percent) ? p.percent : 0;
      fill.style.width = `${pct}%`;
      bar.classList.toggle('is-visible', Boolean(p && p.duration > 0));
    }, 400);
  }

  function clearPreloads(s) {
    if (!s.preloadNodes) return;
    for (const n of s.preloadNodes) {
      try { n.remove(); } catch (_) {}
    }
    s.preloadNodes = [];
  }

  // Rolling prefetch window: next reel's media metadata (HTML5 only, hidden
  // preload=metadata element — never a second live player), the following
  // reel's poster only, and a one-time YouTube preconnect. Distant reels
  // stay untouched; nodes are discarded on every activation change.
  function preparePrefetchWindow(s) {
    clearPreloads(s);
    if (s.destroyed || !s.container) return;
    const next = s.items[s.activeIndex + 1];
    if (next && next.playbackType === 'html5_video' && isSafeMediaUrl(next.playbackRef)) {
      try {
        const v = document.createElement('video');
        v.preload = 'metadata';
        v.muted = true;
        v.setAttribute('aria-hidden', 'true');
        v.style.display = 'none';
        v.src = next.playbackRef;
        s.container.appendChild(v);
        s.preloadNodes.push(v);
      } catch (_) {}
    }
    if (next && next.playbackType === 'youtube_iframe' && !s.ytPreconnected) {
      try {
        const link = document.createElement('link');
        link.rel = 'preconnect';
        link.href = 'https://www.youtube-nocookie.com';
        s.container.appendChild(link);
        s.preloadNodes.push(link);
        s.ytPreconnected = true;
      } catch (_) {}
    }
    const afterNext = s.items[s.activeIndex + 2];
    const thumb = afterNext && String(afterNext.thumbnailUrl || '').trim();
    if (thumb && isSafeMediaUrl(thumb)) {
      try {
        const link = document.createElement('link');
        link.rel = 'preload';
        link.as = 'image';
        link.href = thumb;
        s.container.appendChild(link);
        s.preloadNodes.push(link);
      } catch (_) {}
    }
  }

  // Bounded poster memory: only a window around the active reel keeps poster
  // bitmaps; distant posters unload and restore on approach.
  function prunePosterWindow(s) {
    const WINDOW = 3;
    for (let i = 0; i < s.itemEls.length; i += 1) {
      const img = s.itemEls[i] && s.itemEls[i].querySelector('.reel-poster');
      if (!img || !img.dataset.thumb) continue;
      const near = Math.abs(i - s.activeIndex) <= WINDOW;
      if (near && !img.getAttribute('src')) {
        img.style.display = '';
        img.src = img.dataset.thumb;
      } else if (!near && img.getAttribute('src')) {
        img.removeAttribute('src');
      }
    }
  }

  function setActiveIndex(s, rawIdx, { force = false, source = 'observer' } = {}) {
    if (s.destroyed || !s.items.length) return;
    const n = s.items.length;
    const idx = Math.max(0, Math.min(n - 1, rawIdx));
    const video = s.items[idx];
    const el = s.itemEls[idx];
    if (!video || !el) return;
    const id = String(video._id);
    if (!force && s.activeVideoId === id && s.activeEl === el) return;

    if (s.activeEl && s.activeEl !== el) {
      s.activeEl.classList.remove('is-active');
      const prevBar = s.activeEl.querySelector('.reel-progress');
      const prevFill = s.activeEl.querySelector('[data-reel-progress]');
      if (prevBar) prevBar.classList.remove('is-visible');
      if (prevFill) prevFill.style.width = '0%';
      const prevBox = s.activeEl.querySelector('[data-reel-player]');
      if (prevBox) prevBox.textContent = '';
      const prevState = s.activeEl.querySelector('[data-reel-state]');
      if (prevState) prevState.dataset.reelState = 'idle';
    }

    stopProgressTimer(s);
    const player = window.LinGrowDiscover.player;
    if (player && typeof player.cleanupPlayer === 'function') player.cleanupPlayer();

    s.activeIndex = idx;
    s.activeVideoId = id;
    s.activeEl = el;
    el.classList.add('is-active');
    if (source === 'observer' || source === 'scroll') {
      // Keep programmatic/nav targets stable; nothing else to sync here.
    }

    const box = el.querySelector('[data-reel-player]');
    const stateEl = el.querySelector('[data-reel-state]');
    if (box && player && typeof player.renderPlayer === 'function') {
      if (stateEl) stateEl.dataset.reelState = 'loading';
      player.renderPlayer(box, video, {
        muted: s.muted,
        autoplay: true,
        onStateChange: (patch) => {
          if (s.destroyed || s.activeVideoId !== id || !stateEl) return;
          if (patch.mutedFallback) { s.muted = true; syncMuteButtons(s); }
          if (patch.unavailable) stateEl.dataset.reelState = 'unavailable';
          else if (patch.error) stateEl.dataset.reelState = 'error';
          else if (patch.playing) stateEl.dataset.reelState = 'playing';
          else if (patch.buffering) stateEl.dataset.reelState = 'buffering';
          else if (patch.ready) stateEl.dataset.reelState = patch.paused ? 'paused' : 'ready';
        },
      });
    }

    if (!s.viewedIds.has(id)) {
      s.viewedIds.add(id);
      try {
        window.LinGrowDiscover.api.interact(video._id, 'view', 0).catch(() => {});
      } catch (_) {}
    }

    startProgressTimer(s);
    updateStatus(s);
    preparePrefetchWindow(s);
    prunePosterWindow(s);
    maybePrefetch(s);
  }

  function scrollToIndex(s, idx, smooth = true) {
    if (!s.feedEl) return;
    const clamped = Math.max(0, Math.min(s.items.length - 1, idx));
    const el = s.itemEls[clamped];
    if (!el) return;
    const top = el.offsetTop;
    if (typeof s.feedEl.scrollTo === 'function') {
      try {
        s.feedEl.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
      } catch (_) {
        s.feedEl.scrollTop = top;
      }
    } else {
      s.feedEl.scrollTop = top;
    }
  }

  function goToIndex(s, idx, { smooth = true, fromUser = true } = {}) {
    if (s.destroyed || !s.items.length) return;
    const now = (window.performance && performance.now) ? performance.now() : Date.now();
    if (fromUser && s.navLockUntil && now < s.navLockUntil) return;
    const n = s.items.length;
    if (idx < 0) return;
    if (idx >= n) {
      if (s.hasMore && s.nextCursor) {
        s.pendingAdvance = true;
        if (!s.loadingMore) loadMore(s, { manual: true });
      }
      return;
    }
    if (fromUser) s.navLockUntil = now + NAV_LOCK_MS;
    s.pendingAdvance = false;
    setScrollTarget(s, idx);
    scrollToIndex(s, idx, smooth);
    setActiveIndex(s, idx, { source: 'nav' });
  }

  function maybePrefetch(s) {
    if (s.destroyed) return;
    if (!s.hasMore || !s.nextCursor || s.loadingMore || s.loadMoreFailed) return;
    if (s.activeIndex >= s.items.length - PREFETCH_THRESHOLD) loadMore(s);
  }

  function loadMore(s, { manual = false } = {}) {
    if (s.destroyed) return Promise.resolve(false);
    if (!s.hasMore || !s.nextCursor) return Promise.resolve(false);
    if (s.loadingMore) return s.loadMorePromise || Promise.resolve(false);
    if (s.loadMoreFailed && !manual) return Promise.resolve(false);

    const token = s.token;
    const cursor = s.nextCursor;
    s.loadingMore = true;
    s.loadMoreFailed = false;
    s.loadError = '';
    updateStatus(s);

    const promise = (async () => {
      try {
        const more = await window.LinGrowDiscover.api.getFeed({ limit: BATCH_SIZE, cursor, signal: s.abort ? s.abort.signal : null });
        if (s.destroyed || s.token !== token || s.token !== feedSeq) return false;
        const incoming = Array.isArray(more.items) ? more.items : [];
        const added = appendItems(s, incoming);
        s.nextCursor = more.nextCursor || null;
        s.hasMore = Boolean(more.hasMore);
        if (incoming.length > 0 && added === 0) s.hasMore = false;
        if (incoming.length === 0) s.hasMore = false;
        if (s.pendingAdvance && added > 0) {
          const target = Math.min(s.items.length - 1, s.activeIndex + 1);
          s.pendingAdvance = false;
          goToIndex(s, target, { smooth: true, fromUser: false });
        }
        updateStatus(s);
        return added > 0;
      } catch (err) {
        if (err && err.name === 'AbortError') return false;
        if (!s.destroyed && s.token === token && s.token === feedSeq) {
          s.loadMoreFailed = true;
          s.loadError = (err && err.message) ? err.message : 'Network error';
          s.pendingAdvance = false;
          updateStatus(s);
        }
        return false;
      } finally {
        if (s.token === token) {
          s.loadingMore = false;
          s.loadMorePromise = null;
          if (!s.destroyed) updateStatus(s);
        }
      }
    })();
    s.loadMorePromise = promise;
    return promise;
  }

  function paintToggle(btn, active, kind) {
    if (!btn) return;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
    const icon = btn.querySelector('i');
    if (icon) {
      const cls = kind === 'like'
        ? (active ? 'bi-heart-fill' : 'bi-heart')
        : (active ? 'bi-bookmark-fill' : 'bi-bookmark');
      icon.className = `bi ${cls}`;
    }
    const label = btn.querySelector('.reel-action-label');
    if (label) {
      label.textContent = kind === 'like'
        ? (active ? 'Liked' : 'Like')
        : (active ? 'Saved' : 'Save');
    }
  }

  async function handleLike(s, video, btn) {
    if (!video || !btn || btn.dataset.pending === '1') return;
    btn.dataset.pending = '1';
    const wasLiked = Boolean(video.userState && video.userState.liked);
    try {
      const res = await window.LinGrowDiscover.api.interact(video._id, wasLiked ? 'unlike' : 'like');
      if (s.destroyed) return;
      const liked = Boolean(res && res.userState ? res.userState.liked : !wasLiked);
      video.userState = { ...(video.userState || {}), ...((res && res.userState) || {}), liked };
      paintToggle(btn, liked, 'like');
    } catch (err) {
      if (!s.destroyed) notify((err && err.message) || 'Could not update like', 'coral');
    } finally {
      delete btn.dataset.pending;
    }
  }

  async function handleSave(s, video, btn) {
    if (!video || !btn || btn.dataset.pending === '1') return;
    btn.dataset.pending = '1';
    const wasSaved = Boolean(video.userState && video.userState.saved);
    try {
      if (wasSaved) {
        await window.LinGrowDiscover.api.unsaveVideo(video._id);
        if (s.destroyed) return;
        video.userState = { ...(video.userState || {}), saved: false };
        paintToggle(btn, false, 'save');
        notify('Removed from saved videos', 'info');
      } else {
        await window.LinGrowDiscover.api.saveVideo(video._id);
        if (s.destroyed) return;
        video.userState = { ...(video.userState || {}), saved: true };
        paintToggle(btn, true, 'save');
        notify('Saved for revision!', 'sprout');
      }
    } catch (err) {
      if (!s.destroyed) notify((err && err.message) || 'Could not update saved videos', 'coral');
    } finally {
      delete btn.dataset.pending;
    }
  }

  function syncMuteButtons(s) {
    if (!s.container) return;
    s.container.querySelectorAll('[data-reel-action="mute"]').forEach((btn) => {
      btn.classList.toggle('is-muted', s.muted);
      btn.setAttribute('aria-pressed', String(s.muted));
      const icon = btn.querySelector('i');
      if (icon) icon.className = `bi ${s.muted ? 'bi-volume-mute-fill' : 'bi-volume-up-fill'}`;
      const label = btn.querySelector('.reel-action-label');
      if (label) label.textContent = s.muted ? 'Muted' : 'Sound';
    });
  }

  function toggleMute(s) {
    s.muted = !s.muted;
    const player = window.LinGrowDiscover.player;
    if (player && typeof player.setMuted === 'function') player.setMuted(s.muted);
    syncMuteButtons(s);
  }

  function removeItemAt(s, idx) {
    const el = s.itemEls[idx];
    const video = s.items[idx];
    if (!el || !video) return false;
    const wasActive = s.activeIndex === idx;
    if (wasActive) {
      stopProgressTimer(s);
      const player = window.LinGrowDiscover.player;
      if (player && typeof player.cleanupPlayer === 'function') player.cleanupPlayer();
    }
    if (s.observer && el) {
      try { s.observer.unobserve(el); } catch (_) {}
    }
    el.remove();
    s.items.splice(idx, 1);
    s.itemEls.splice(idx, 1);
    s.byId.delete(String(video._id));
    s.itemEls.forEach((node, i) => {
      node.dataset.index = String(i);
      const v = s.items[i];
      node.setAttribute('aria-label', `Reel ${i + 1}: ${(v && v.title) || 'Short video'}`);
    });
    if (wasActive) {
      s.activeIndex = -1;
      s.activeVideoId = null;
      s.activeEl = null;
    } else if (s.activeIndex > idx) {
      s.activeIndex -= 1;
    }
    return wasActive;
  }

  async function handleNotInterested(s, video) {
    if (!video) return;
    try {
      await window.LinGrowDiscover.api.interact(video._id, 'not_interested');
      if (s.destroyed) return;
      notify('We will show fewer videos like this.', 'info');
      const idx = s.items.indexOf(video);
      if (idx === -1) return;
      const wasActive = removeItemAt(s, idx);
      if (!s.items.length) {
        const container = s.container;
        const opts = s.opts;
        cleanup();
        renderFeed(container, opts);
        return;
      }
      if (wasActive) {
        const target = Math.min(idx, s.items.length - 1);
        clearScrollTarget(s);
        s.feedEl.scrollTop = s.itemEls[target].offsetTop;
        setActiveIndex(s, target, { force: true });
        updateStatus(s);
      }
    } catch (err) {
      if (!s.destroyed) notify((err && err.message) || 'Could not update preferences', 'coral');
    }
  }

  async function handleShare(s, video) {
    if (!video || s.destroyed) return;
    const url = `${window.location.origin}/#discover`;
    const payload = { title: video.title || 'LinGrow Reel', text: video.title || 'Watch this on LinGrow AI', url };
    try {
      if (navigator.share) {
        await navigator.share(payload);
        return;
      }
      throw new Error('no-web-share');
    } catch (err) {
      if (err && err.name === 'AbortError') return; // user dismissed share sheet
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(url);
          notify('Link copied to clipboard', 'sprout');
          return;
        }
      } catch (_) {}
      notify('Could not share this reel', 'coral');
    }
  }

  function handleReport(s, video) {
    if (!video) return;
    const interactions = window.LinGrowDiscover.interactions;
    if (!interactions || typeof interactions.openReportModal !== 'function') return;
    interactions.openReportModal(video, () => {
      if (s.destroyed) return;
      const idx = s.items.indexOf(video);
      if (idx >= 0 && idx < s.items.length - 1) {
        goToIndex(s, idx + 1, { smooth: true, fromUser: false });
      }
    });
  }

  function onContainerClick(s, e) {
    if (s.destroyed) return;
    const target = e.target;
    if (!target || typeof target.closest !== 'function') return;
    const choose = target.closest('[data-reel-choose-interests]');
    if (choose) {
      e.preventDefault();
      if (s.opts && typeof s.opts.onOpenPreferences === 'function') s.opts.onOpenPreferences();
      return;
    }
    const retry = target.closest('[data-reel-retry]');
    if (retry) {
      e.preventDefault();
      if (retry.dataset.reelRetry === 'more') {
        loadMore(s, { manual: true });
      } else {
        const container = s.container;
        const opts = s.opts;
        cleanup();
        renderFeed(container, opts);
      }
      return;
    }
    // Tap on the video stage (not on any control) toggles play/pause.
    const stageEl = target.closest('.reel-stage');
    if (stageEl && !target.closest('button, a')) {
      const player = window.LinGrowDiscover.player;
      if (player && typeof player.togglePlay === 'function') player.togglePlay();
      return;
    }
    const actionEl = target.closest('[data-reel-action]');
    if (!actionEl) return;
    e.preventDefault();
    e.stopPropagation();
    const action = actionEl.dataset.reelAction;
    if (action === 'mute') {
      toggleMute(s);
      return;
    }
    const itemEl = actionEl.closest('.reel-item');
    const id = actionEl.dataset.reelId || (itemEl && itemEl.dataset.videoId) || '';
    const video = id ? s.byId.get(String(id)) : null;
    if (!video) return;
    if (action === 'like') handleLike(s, video, actionEl);
    else if (action === 'save') handleSave(s, video, actionEl);
    else if (action === 'share') handleShare(s, video);
    else if (action === 'not-interested') handleNotInterested(s, video);
    else if (action === 'report') handleReport(s, video);
  }

  function onWheel(s, e) {
    if (s.destroyed || !s.feedEl) return;
    if (e.ctrlKey) return;
    let dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 32;
    else if (e.deltaMode === 2) dy *= (s.feedEl.clientHeight || 600);
    if (!dy) return;
    e.preventDefault();
    const now = (window.performance && performance.now) ? performance.now() : Date.now();
    if (s.navLockUntil && now < s.navLockUntil) return;
    s.wheelAccum += dy;
    if (Math.abs(s.wheelAccum) < WHEEL_THRESHOLD) return;
    const dir = s.wheelAccum > 0 ? 1 : -1;
    s.wheelAccum = 0;
    goToIndex(s, s.activeIndex + dir, { fromUser: true });
  }

  function onKeyDown(s, e) {
    if (s.destroyed) return;
    if (document.getElementById('discover-report-modal')) return;
    const t = e.target;
    const tag = (t && t.tagName) || '';
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
    if (t && t.isContentEditable) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === 'j') {
      e.preventDefault();
      goToIndex(s, s.activeIndex + 1, { fromUser: true });
    } else if (e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === 'k') {
      e.preventDefault();
      goToIndex(s, s.activeIndex - 1, { fromUser: true });
    } else if (e.key === ' ' || e.code === 'Space') {
      if (tag === 'BUTTON' || tag === 'A') return;
      e.preventDefault();
      const player = window.LinGrowDiscover.player;
      if (player && typeof player.togglePlay === 'function') player.togglePlay();
    }
  }

  function onTouchStart(s, e) {
    if (s.destroyed || !s.feedEl) return;
    const t = e.touches && e.touches[0];
    if (!t) return;
    s.touchStart = { x: t.clientX, y: t.clientY, scrollTop: s.feedEl.scrollTop, time: Date.now() };
    s.wheelAccum = 0;
  }

  function onTouchEnd(s, e) {
    if (s.destroyed || !s.feedEl || !s.touchStart) return;
    const start = s.touchStart;
    s.touchStart = null;
    const t = e.changedTouches && e.changedTouches[0];
    if (!t) return;
    const dy = start.y - t.clientY;
    const dx = t.clientX - start.x;
    if (Math.abs(dy) < SWIPE_THRESHOLD) return;
    if (Math.abs(dx) > Math.abs(dy) * 0.8) return;
    if (Date.now() - start.time > 900) return;
    const moved = Math.abs(s.feedEl.scrollTop - start.scrollTop) > 8;
    if (moved) return;
    if (dy > 0) goToIndex(s, s.activeIndex + 1, { fromUser: true });
    else goToIndex(s, s.activeIndex - 1, { fromUser: true });
  }

  function bindNavigation(s) {
    const feedEl = s.feedEl;
    if (!feedEl) return;
    bindListener(s, feedEl, 'wheel', (e) => onWheel(s, e), { passive: false });
    bindListener(s, feedEl, 'touchstart', (e) => onTouchStart(s, e), { passive: true });
    bindListener(s, feedEl, 'touchend', (e) => onTouchEnd(s, e), { passive: true });
    bindListener(s, feedEl, 'touchcancel', () => { s.touchStart = null; }, { passive: true });
    bindListener(s, window, 'keydown', (e) => onKeyDown(s, e));
    bindListener(s, window, 'resize', () => {
      if (s.destroyed) return;
      if (s.resizeTimer) clearTimeout(s.resizeTimer);
      s.resizeTimer = setTimeout(() => {
        if (!s.destroyed && s.activeIndex >= 0) {
          clearScrollTarget(s);
          scrollToIndex(s, s.activeIndex, false);
        }
      }, 150);
    });
  }

  function createSession(container, opts) {
    const s = {
      token: ++feedSeq,
      container,
      opts: opts || {},
      items: [],
      itemEls: [],
      byId: new Map(),
      activeIndex: -1,
      activeVideoId: null,
      activeEl: null,
      nextCursor: null,
      hasMore: false,
      muted: false, // start unmuted; player falls back to muted only if the browser blocks unmuted autoplay
      loadingMore: false,
      loadMorePromise: null,
      loadMoreFailed: false,
      loadError: '',
      viewedIds: new Set(),
      observer: null,
      feedEl: null,
      statusEl: null,
      progressTimer: null,
      resizeTimer: null,
      scrollTargetIndex: null,
      scrollTargetTimer: null,
      listeners: [],
      abort: typeof AbortController === 'function' ? new AbortController() : null,
      preloadNodes: [],
      ytPreconnected: false,
      destroyed: false,
      navLockUntil: 0,
      wheelAccum: 0,
      touchStart: null,
      pendingAdvance: false,
    };
    s.onClick = (e) => onContainerClick(s, e);
    container.addEventListener('click', s.onClick);
    s.listeners.push(() => {
      try { container.removeEventListener('click', s.onClick); } catch (_) {}
    });
    return s;
  }

  function destroySession(s) {
    if (!s) return;
    s.destroyed = true;
    if (s.abort) { try { s.abort.abort(); } catch (_) {} }
    clearPreloads(s);
    stopProgressTimer(s);
    if (s.resizeTimer) {
      clearTimeout(s.resizeTimer);
      s.resizeTimer = null;
    }
    clearScrollTarget(s);
    if (s.observer) {
      try { s.observer.disconnect(); } catch (_) {}
      s.observer = null;
    }
    for (const fn of s.listeners) {
      try { fn(); } catch (_) {}
    }
    s.listeners = [];
    const player = window.LinGrowDiscover.player;
    if (player && typeof player.cleanupPlayer === 'function') {
      try { player.cleanupPlayer(); } catch (_) {}
    }
  }

  function cleanup() {
    feedSeq += 1;
    if (session) {
      const s = session;
      session = null;
      destroySession(s);
    } else if (window.LinGrowDiscover.player && typeof window.LinGrowDiscover.player.cleanupPlayer === 'function') {
      try { window.LinGrowDiscover.player.cleanupPlayer(); } catch (_) {}
    }
    reelClassesOff();
    const modal = document.getElementById('discover-report-modal');
    if (modal) modal.remove();
  }

  async function renderFeed(container, { onOpenPreferences } = {}) {
    cleanup();
    const s = createSession(container, { onOpenPreferences });
    session = s;
    reelClassesOn();

    container.innerHTML = `
      <div class="reel-shell">
        <div class="reel-feed" id="reel-feed-scroll" tabindex="-1" role="feed" aria-label="Short video reels" aria-busy="true">${skeletonMarkup()}</div>
        <div class="reel-status" data-reel-status hidden></div>
      </div>
    `;
    s.feedEl = container.querySelector('.reel-feed');
    s.statusEl = container.querySelector('[data-reel-status]');

    try {
      const data = await window.LinGrowDiscover.api.getFeed({ limit: BATCH_SIZE, signal: s.abort ? s.abort.signal : null });
      if (s.destroyed || s.token !== feedSeq) return;
      const items = Array.isArray(data && data.items) ? data.items : [];
      s.nextCursor = (data && data.nextCursor) || null;
      s.hasMore = Boolean(data && data.hasMore);
      s.feedEl.setAttribute('aria-busy', 'false');
      if (!items.length) {
        renderEmpty(s, data);
        return;
      }
      s.feedEl.innerHTML = '';
      appendItems(s, items);
      bindNavigation(s);
      setupObserver(s);
      setActiveIndex(s, 0, { force: true, source: 'init' });
      maybePrefetch(s);
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      if (s.destroyed || s.token !== feedSeq) return;
      renderError(s, err);
    }
  }

  window.LinGrowDiscover.feed = {
    renderFeed,
    cleanup,
    getState: () => {
      const player = window.LinGrowDiscover.player;
      if (!session || session.destroyed) return { active: false };
      return {
        active: true,
        itemsCount: session.items.length,
        activeIndex: session.activeIndex,
        activeVideoId: session.activeVideoId,
        muted: session.muted,
        hasMore: session.hasMore,
        loadingMore: session.loadingMore,
        loadMoreFailed: session.loadMoreFailed,
        viewedCount: session.viewedIds.size,
        playerKind: player && typeof player.getKind === 'function' ? player.getKind() : null,
        playerPlaying: player && typeof player.isPlaying === 'function' ? player.isPlaying() : false,
      };
    },
  };
})();
