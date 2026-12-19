(function () {
  'use strict';
  window.LinGrowDiscover = window.LinGrowDiscover || {};

  let activeCleanup = null;
  let ytApiPromise = null;
  let activePlayer = null;
  let activeVideoEl = null;
  let activeKind = null; // 'html5' | 'youtube' | 'iframe' | null
  let activeMuted = true;
  let activeStateCallback = null;
  let renderSeq = 0;

  const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;

  function loadYouTubeApi() {
    if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
    if (ytApiPromise) return ytApiPromise;
    ytApiPromise = new Promise((resolve, reject) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof prev === 'function') { try { prev(); } catch (_) {} }
        resolve(window.YT);
      };
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.onerror = () => reject(new Error('YouTube IFrame API failed to load'));
      document.head.appendChild(tag);
      setTimeout(() => reject(new Error('YouTube IFrame API load timeout')), 6000);
    }).catch((e) => { ytApiPromise = null; throw e; });
    return ytApiPromise;
  }

  function notifyState(patch) {
    if (typeof activeStateCallback !== 'function') return;
    try { activeStateCallback(patch); } catch (_) {}
  }

  function showUnavailable(container, title) {
    container.textContent = '';
    const box = document.createElement('div');
    box.className = 'empty-state';
    box.id = 'discover-player-unavailable';
    box.textContent = `This video ("${title || 'video'}") is unavailable: the official YouTube player could not load it (removed, private, or embedding disabled).`;
    container.appendChild(box);
    notifyState({ playing: false, unavailable: true });
  }

  function renderPlainIframe(container, video, seq) {
    if (seq !== renderSeq) return;
    const iframe = document.createElement('iframe');
    const vidId = encodeURIComponent(video.externalId || '');
    iframe.src = `https://www.youtube-nocookie.com/embed/${vidId}?autoplay=0&mute=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=1`;
    iframe.title = video.title || 'Discover short video';
    iframe.allow = 'accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    iframe.allowFullscreen = true;
    iframe.loading = 'lazy';
    iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    container.appendChild(iframe);
    activeKind = 'iframe';
    activeCleanup = () => {
      iframe.src = 'about:blank';
      iframe.remove();
    };
    notifyState({ playing: false, fallback: true });
  }

  function renderYouTube(container, video, { muted = true, autoplay = false, onStateChange = null } = {}, seq) {
    const vidId = String(video.externalId || '');
    if (!YT_ID_RE.test(vidId)) {
      showUnavailable(container, video.title);
      return;
    }
    const holder = document.createElement('div');
    holder.className = 'discover-yt-holder';
    container.appendChild(holder);
    const loading = document.createElement('div');
    loading.className = 'reel-player-loading';
    loading.textContent = 'Loading video…';
    container.appendChild(loading);

    activeKind = 'youtube';
    let destroyed = false;
    let player = null;
    activeCleanup = () => {
      destroyed = true;
      try { if (player && typeof player.stopVideo === 'function') player.stopVideo(); } catch (_) {}
      try { if (player && typeof player.destroy === 'function') player.destroy(); } catch (_) {}
      if (activePlayer === player) activePlayer = null;
      holder.remove();
      loading.remove();
    };

    loadYouTubeApi()
      .then((YT) => {
        if (destroyed || seq !== renderSeq || !YT || !YT.Player) throw new Error('YT unavailable');
        loading.remove();
        player = new YT.Player(holder, {
          videoId: vidId,
          width: '100%',
          height: '100%',
          playerVars: {
            autoplay: autoplay ? 1 : 0,
            mute: muted ? 1 : 0,
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            controls: 1,
            fs: 1,
            enablejsapi: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: (e) => {
              if (destroyed || seq !== renderSeq) {
                try { e.target.destroy(); } catch (_) {}
                return;
              }
              activePlayer = e.target;
              try {
                if (muted) e.target.mute();
                else e.target.unMute();
              } catch (_) {}
              if (autoplay) {
                try { e.target.playVideo(); } catch (_) {}
                if (!muted) {
                  // Unmuted autoplay is often blocked: if playback does not reach the
                  // playing state shortly after the attempt, fall back to muted
                  // playback so the reel still plays (feed syncs its mute UI).
                  setTimeout(() => {
                    if (destroyed || seq !== renderSeq) return;
                    try {
                      const st = typeof e.target.getPlayerState === 'function' ? e.target.getPlayerState() : -1;
                      if (st !== 1 && st !== 3) {
                        activeMuted = true;
                        e.target.mute();
                        e.target.playVideo();
                        notifyState({ mutedFallback: true });
                      }
                    } catch (_) {}
                  }, 900);
                }
              }
              notifyState({ ready: true, playing: false, cued: true });
            },
            onStateChange: (e) => {
              if (destroyed || seq !== renderSeq) return;
              const data = e && e.data;
              notifyState({
                // Actual playback (1) is reported separately from cueing/
                // initialisation (5/-1) and buffering (3).
                playing: data === 1,
                buffering: data === 3,
                paused: data === 2,
                cued: data === 5 || data === -1,
                ended: data === 0,
              });
            },
            onError: (e) => {
              if (destroyed || seq !== renderSeq) return;
              // Official IFrame error codes: 100 not found/private, 101/150 embedding
              // restricted by owner, 152 embeds disabled in this context.
              const code = e && e.data;
              const box = document.createElement('div');
              box.className = 'empty-state';
              box.id = 'discover-player-unavailable';
              box.textContent = code === 101 || code === 150 || code === 152
                ? `Playback of "${video.title || 'this video'}" is not allowed: embedding is disabled by the owner.`
                : code === 100
                  ? `This video ("${video.title || 'video'}") is unavailable: it may have been removed or made private.`
                  : `This video ("${video.title || 'video'}") is unavailable: the official YouTube player could not load it.`;
              container.textContent = '';
              container.appendChild(box);
              notifyState({ playing: false, unavailable: true });
            },
          },
        });
        activePlayer = player;
      })
      .catch(() => {
        if (destroyed || seq !== renderSeq) return;
        // API script unreachable (offline dev): fall back to the plain embed iframe.
        loading.remove();
        holder.remove();
        renderPlainIframe(container, video, seq);
      });
  }

  function renderPlayer(container, video, { muted = true, autoplay = false, onStateChange = null } = {}) {
    const seq = ++renderSeq;
    cleanupPlayer();
    // cleanupPlayer increments renderSeq, so claim the current sequence again.
    renderSeq = seq;
    container.textContent = '';
    activeKind = null;
    activeMuted = Boolean(muted);
    activeStateCallback = typeof onStateChange === 'function' ? onStateChange : null;

    if (!video) return;

    if (video.playbackType === 'youtube_iframe') {
      renderYouTube(container, video, { muted, autoplay, onStateChange }, seq);
      return;
    }

    const ref = String(video.playbackRef || '').trim();
    const isSafeSrc = (ref.startsWith('/') && !ref.startsWith('//')) || /^https:\/\//i.test(ref);
    if (!isSafeSrc) {
      const errBox = document.createElement('div');
      errBox.className = 'empty-state';
      errBox.textContent = 'Blocked unsafe video playback reference.';
      container.appendChild(errBox);
      notifyState({ playing: false, unavailable: true });
      return;
    }

    const vid = document.createElement('video');
    vid.src = ref;
    vid.controls = true;
    vid.playsInline = true;
    vid.loop = true;
    vid.muted = Boolean(muted);
    vid.preload = 'metadata';
    vid.setAttribute('aria-label', video.title || 'Discover short video');
    vid.className = video.isVertical === false ? 'is-horizontal' : 'is-vertical';
    container.appendChild(vid);
    activeVideoEl = vid;
    activeKind = 'html5';

    const onPlay = () => notifyState({ playing: true, paused: false, ready: true });
    const onPause = () => notifyState({ playing: false, paused: true, ready: true });
    const onLoaded = () => notifyState({ ready: true, duration: Number.isFinite(vid.duration) ? vid.duration : 0 });
    const onError = () => {
      const err = document.createElement('div');
      err.className = 'reel-player-error';
      err.textContent = 'Unable to play media.';
      if (!container.querySelector('.reel-player-error')) container.appendChild(err);
      notifyState({ playing: false, error: true });
    };
    vid.addEventListener('play', onPlay);
    vid.addEventListener('pause', onPause);
    vid.addEventListener('loadedmetadata', onLoaded);
    vid.addEventListener('error', onError);

    activeCleanup = () => {
      vid.removeEventListener('play', onPlay);
      vid.removeEventListener('pause', onPause);
      vid.removeEventListener('loadedmetadata', onLoaded);
      vid.removeEventListener('error', onError);
      try { vid.pause(); } catch (_) {}
      vid.removeAttribute('src');
      try { vid.load(); } catch (_) {}
      vid.remove();
    };

    if (autoplay) {
      const start = () => {
        let p;
        try { p = vid.play(); } catch (_) { return; }
        if (p && p.catch) {
          p.catch(() => {
            // Browser blocked unmuted autoplay: retry muted so the reel still
            // plays, and tell the feed to sync its mute state/UI.
            if (!vid.muted) {
              vid.muted = true;
              activeMuted = true;
              notifyState({ mutedFallback: true });
              try { const p2 = vid.play(); if (p2 && p2.catch) p2.catch(() => {}); } catch (_) {}
            }
          });
        }
      };
      if (vid.readyState >= 2) start();
      else vid.addEventListener('loadedmetadata', start, { once: true });
    }
  }

  function cleanupPlayer() {
    renderSeq += 1;
    if (typeof activeCleanup === 'function') {
      try {
        activeCleanup();
      } catch (_) {}
      activeCleanup = null;
    }
    activePlayer = null;
    activeVideoEl = null;
    activeKind = null;
    activeStateCallback = null;
  }

  function setMuted(muted) {
    activeMuted = Boolean(muted);
    if (activeKind === 'html5' && activeVideoEl) {
      activeVideoEl.muted = activeMuted;
      return true;
    }
    if (activeKind === 'youtube' && activePlayer) {
      try {
        if (activeMuted) activePlayer.mute();
        else activePlayer.unMute();
        return true;
      } catch (_) {}
    }
    return false;
  }

  function playVideo() {
    if (activeKind === 'html5' && activeVideoEl) {
      try { const p = activeVideoEl.play(); if (p && p.catch) p.catch(() => {}); return true; } catch (_) {}
      return false;
    }
    if (activeKind === 'youtube' && activePlayer) {
      try { activePlayer.playVideo(); return true; } catch (_) {}
    }
    return false;
  }

  function pauseVideo() {
    if (activeKind === 'html5' && activeVideoEl) {
      try { activeVideoEl.pause(); return true; } catch (_) {}
      return false;
    }
    if (activeKind === 'youtube' && activePlayer) {
      try { activePlayer.pauseVideo(); return true; } catch (_) {}
    }
    return false;
  }

  function togglePlay() {
    if (activeKind === 'html5' && activeVideoEl) {
      if (activeVideoEl.paused) return playVideo();
      return pauseVideo();
    }
    if (activeKind === 'youtube' && activePlayer) {
      try {
        const state = typeof activePlayer.getPlayerState === 'function' ? activePlayer.getPlayerState() : -1;
        if (state === 1) return pauseVideo();
        return playVideo();
      } catch (_) {}
    }
    return false;
  }

  function isPlaying() {
    if (activeKind === 'html5' && activeVideoEl) return !activeVideoEl.paused && !activeVideoEl.ended;
    if (activeKind === 'youtube' && activePlayer) {
      try {
        const state = typeof activePlayer.getPlayerState === 'function' ? activePlayer.getPlayerState() : -1;
        return state === 1;
      } catch (_) {}
    }
    return false;
  }

  function getProgress() {
    if (activeKind === 'html5' && activeVideoEl) {
      const duration = Number(activeVideoEl.duration);
      const current = Number(activeVideoEl.currentTime);
      return {
        kind: 'html5',
        current: Number.isFinite(current) ? current : 0,
        duration: Number.isFinite(duration) ? duration : 0,
        percent: Number.isFinite(duration) && duration > 0 ? Math.min(100, (current / duration) * 100) : 0,
      };
    }
    if (activeKind === 'youtube' && activePlayer) {
      try {
        const current = Number(activePlayer.getCurrentTime ? activePlayer.getCurrentTime() : 0);
        const duration = Number(activePlayer.getDuration ? activePlayer.getDuration() : 0);
        return {
          kind: 'youtube',
          current: Number.isFinite(current) ? current : 0,
          duration: Number.isFinite(duration) ? duration : 0,
          percent: Number.isFinite(duration) && duration > 0 ? Math.min(100, (current / duration) * 100) : 0,
        };
      } catch (_) {}
    }
    return { kind: activeKind, current: 0, duration: 0, percent: 0 };
  }

  window.LinGrowDiscover.player = {
    renderPlayer,
    cleanupPlayer,
    setMuted,
    isMuted: () => activeMuted,
    playVideo,
    pauseVideo,
    togglePlay,
    isPlaying,
    getProgress,
    getKind: () => activeKind,
    // State introspection for tests/diagnostics (no-op without a YT player).
    getPlayerState: () => { try { return activePlayer && typeof activePlayer.getPlayerState === 'function' ? activePlayer.getPlayerState() : null; } catch (_) { return null; } },
    getVideoId: () => { try { return activePlayer && typeof activePlayer.getVideoData === 'function' ? (activePlayer.getVideoData().video_id || null) : null; } catch (_) { return null; } },
  };
})();
