(function () {
  'use strict';
  window.VIEW_RENDERERS = window.VIEW_RENDERERS || {};
  window.LinGrowDiscover = window.LinGrowDiscover || {};

  let activeTab = 'feed';

  function cleanupDiscover() {
    if (window.LinGrowDiscover.feed) window.LinGrowDiscover.feed.cleanup();
    if (window.LinGrowDiscover.player) window.LinGrowDiscover.player.cleanupPlayer();
    const modal = document.getElementById('discover-report-modal');
    if (modal) modal.remove();
  }

  window.LinGrowDiscover.cleanup = cleanupDiscover;

  window.VIEW_RENDERERS['discover'] = async function (mount) {
    cleanupDiscover();
    mount.innerHTML = `
      <div class="discover-shell">
        <div class="discover-header">
          <button type="button" class="discover-back-btn" aria-label="Back to dashboard" title="Back"><i class="bi bi-arrow-left"></i></button>
          <div class="discover-heading-wrap">
            <h2 class="discover-heading"><i class="bi bi-play-btn-fill"></i> LinGrow Reels</h2>
            <div class="discover-subtitle">Short-form videos tailored to your interests &amp; English mastery</div>
          </div>
          <div class="discover-tabs" role="tablist" aria-label="Discover sections">
            <button type="button" class="discover-tab-btn ${activeTab === 'feed' ? 'active' : ''}" data-tab="feed"><i class="bi bi-play-fill"></i> Reels</button>
            <button type="button" class="discover-tab-btn ${activeTab === 'interests' ? 'active' : ''}" data-tab="interests"><i class="bi bi-stars"></i> Interests</button>
            <button type="button" class="discover-tab-btn ${activeTab === 'progress' ? 'active' : ''}" data-tab="progress"><i class="bi bi-bar-chart-fill"></i> Progress &amp; Saved</button>
          </div>
        </div>
        <div id="discover-tab-body"></div>
      </div>
    `;

    const body = mount.querySelector('#discover-tab-body');
    const tabBtns = mount.querySelectorAll('.discover-tab-btn');

    async function switchTab(tab) {
      activeTab = tab;
      tabBtns.forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
      cleanupDiscover();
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
    }

    tabBtns.forEach((b) => {
      b.onclick = () => switchTab(b.dataset.tab);
    });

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
