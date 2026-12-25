(function () {
  'use strict';
  window.VIEW_RENDERERS = window.VIEW_RENDERERS || {};
  window.LinGrowDiscover = window.LinGrowDiscover || {};

  let activeTab = 'feed';
  let _switchGen = 0;
  const TAB_LABELS = { feed: 'Reels', interests: 'Interests', progress: 'Progress & Saved' };
  const TAB_ORDER = ['feed', 'interests', 'progress'];

  function cleanupDiscover() {
    if (window.LinGrowDiscover.feed) window.LinGrowDiscover.feed.cleanup();
    if (window.LinGrowDiscover.player) window.LinGrowDiscover.player.cleanupPlayer();
    const modal = document.getElementById('discover-report-modal');
    if (modal) modal.remove();
  }

  window.LinGrowDiscover.cleanup = cleanupDiscover;

  window.VIEW_RENDERERS['discover'] = async function (mount) {
    cleanupDiscover();
    const _mountGen = ++_switchGen;
    mount.innerHTML = `
      <div class="discover-shell da-discover">
        <div class="discover-header">
          <button type="button" class="discover-back-btn" aria-label="Back to dashboard" title="Back"><i class="bi bi-arrow-left"></i></button>
          <div class="discover-heading-wrap">
            <h2 class="discover-heading"><i class="bi bi-play-btn-fill"></i> LinGrow Reels</h2>
            <div class="discover-subtitle">Short-form videos tailored to your interests &amp; English mastery</div>
          </div>
          <div class="discover-tabs" role="tablist" aria-label="Discover sections">
            <button type="button" role="tab" id="discover-tab-feed" aria-controls="discover-tab-body" aria-selected="${activeTab === 'feed'}" tabindex="${activeTab === 'feed' ? '0' : '-1'}" class="discover-tab-btn ${activeTab === 'feed' ? 'active' : ''}" data-tab="feed"><i class="bi bi-play-fill"></i> Reels</button>
            <button type="button" role="tab" id="discover-tab-interests" aria-controls="discover-tab-body" aria-selected="${activeTab === 'interests'}" tabindex="${activeTab === 'interests' ? '0' : '-1'}" class="discover-tab-btn ${activeTab === 'interests' ? 'active' : ''}" data-tab="interests"><i class="bi bi-stars"></i> Interests</button>
            <button type="button" role="tab" id="discover-tab-progress" aria-controls="discover-tab-body" aria-selected="${activeTab === 'progress'}" tabindex="${activeTab === 'progress' ? '0' : '-1'}" class="discover-tab-btn ${activeTab === 'progress' ? 'active' : ''}" data-tab="progress"><i class="bi bi-bar-chart-fill"></i> Progress &amp; Saved</button>
          </div>
        </div>
        <span id="da-discover-live" class="da-discover-sr-only" aria-live="polite" aria-atomic="true"></span>
        <div id="discover-tab-body" role="tabpanel" tabindex="0" aria-labelledby="discover-tab-${activeTab}"></div>
      </div>
    `;

    const body = mount.querySelector('#discover-tab-body');
    const tabBtns = Array.from(mount.querySelectorAll('.discover-tab-btn'));
    const liveEl = mount.querySelector('#da-discover-live');
    const announce = (msg) => { if (liveEl) liveEl.textContent = msg; };
    const isCurrent = (gen) => gen === _switchGen && mount._daDiscoverGen === _mountGen;

    mount._daDiscoverGen = _mountGen;

    async function switchTab(tab) {
      const gen = ++_switchGen;
      activeTab = tab;
      tabBtns.forEach((b) => {
        const selected = b.dataset.tab === tab;
        b.classList.toggle('active', selected);
        b.setAttribute('aria-selected', String(selected));
        b.tabIndex = selected ? 0 : -1;
      });
      body.setAttribute('aria-labelledby', 'discover-tab-' + tab);
      announce('Loading ' + (TAB_LABELS[tab] || tab) + '…');
      cleanupDiscover();
      try {
        if (tab === 'feed') {
          await window.LinGrowDiscover.feed.renderFeed(body, {
            onOpenPreferences: () => switchTab('interests'),
          });
        } else if (tab === 'interests') {
          await window.LinGrowDiscover.preferences.renderPreferences(body, {
            onSaved: () => switchTab('feed'),
          });
        } else {
          await window.LinGrowDiscover.progress.renderProgress(body);
        }
      } catch (err) {
        if (isCurrent(gen)) announce(TAB_LABELS[tab] + ' could not be loaded. Please try again.');
        return;
      }
      if (gen !== _switchGen) {
        // A newer switch superseded this one, but this renderer's late write may
        // have landed in the shared body last. Re-render the current tab once,
        // only if this Discover mount is still the active view.
        if (mount._daDiscoverGen === _mountGen && mount.querySelector('.da-discover')) switchTab(activeTab);
        return;
      }
      if (mount._daDiscoverGen === _mountGen && mount.querySelector('.da-discover')) announce((TAB_LABELS[tab] || tab) + ' loaded.');
    }

    tabBtns.forEach((b) => {
      b.onclick = () => switchTab(b.dataset.tab);
    });

    const tablistEl = mount.querySelector('.discover-tabs');
    if (tablistEl) {
      tablistEl.addEventListener('keydown', (e) => {
        if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
        e.preventDefault();
        const curIdx = TAB_ORDER.indexOf(activeTab);
        let nextIdx = curIdx;
        if (e.key === 'ArrowRight') nextIdx = Math.min(TAB_ORDER.length - 1, curIdx + 1);
        else if (e.key === 'ArrowLeft') nextIdx = Math.max(0, curIdx - 1);
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = TAB_ORDER.length - 1;
        const nextTab = TAB_ORDER[nextIdx];
        switchTab(nextTab);
        const target = mount.querySelector('#discover-tab-' + nextTab);
        if (target) target.focus();
      });
    }

    const backBtn = mount.querySelector('.discover-back-btn');
    if (backBtn) {
      backBtn.onclick = () => {
        if (typeof window.setView === 'function') {
          window.setView('dashboard');
        } else if (window.history) {
          window.history.back();
        }
      };
    }

    await switchTab(activeTab);
  };
})();
