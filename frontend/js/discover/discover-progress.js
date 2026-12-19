(function () {
  'use strict';
  window.LinGrowDiscover = window.LinGrowDiscover || {};

  async function renderProgress(container) {
    container.innerHTML = `<div class="empty-state">Loading your Discover progress…</div>`;
    try {
      const [prog, saved] = await Promise.all([
        window.LinGrowDiscover.api.getProgress(),
        window.LinGrowDiscover.api.getSaved(1),
      ]);

      container.innerHTML = `
        <div class="grid grid-3" style="gap:14px;margin-bottom:16px">
          <div class="card"><div style="font-size:12px;color:var(--color-text-muted)">Words Learned</div><div style="font-size:24px;font-weight:800">${prog.wordsLearnedCount || 0}</div></div>
          <div class="card"><div style="font-size:12px;color:var(--color-text-muted)">Quiz Accuracy</div><div style="font-size:24px;font-weight:800">${prog.quizAccuracy || 0}%</div></div>
          <div class="card"><div style="font-size:12px;color:var(--color-text-muted)">Discover XP Earned</div><div style="font-size:24px;font-weight:800">${prog.xpEarned || 0} XP</div></div>
        </div>
        <div class="card" style="margin-bottom:16px">
          <h3 style="margin-bottom:8px">Activity Summary</h3>
          <p style="font-size:13px;color:var(--color-text-muted)">
            Quiz attempts: <b>${prog.quizAttempts || 0}</b> · Speaking attempts: <b>${prog.speakingAttempts || 0}</b> · Pronunciation attempts: <b>${prog.pronunciationAttempts || 0}</b> · Saved videos: <b>${prog.savedVideosCount || 0}</b>
          </p>
        </div>
        <div class="card">
          <h3 style="margin-bottom:10px">Saved Videos</h3>
          <div id="discover-saved-list"></div>
        </div>
      `;

      const savedList = container.querySelector('#discover-saved-list');
      const items = saved.items || [];
      if (!items.length) {
        savedList.innerHTML = `<div style="font-size:13px;color:var(--color-text-muted)">No saved videos yet. Tap the bookmark icon in the Discover feed to save videos for revision.</div>`;
        return;
      }

      for (const v of items) {
        const row = document.createElement('div');
        row.className = 'row';
        row.style.cssText = 'justify-content:space-between;padding:8px 0;border-top:1px solid var(--color-border)';
        row.innerHTML = `
          <div>
            <div style="font-weight:700;font-size:13.5px">${esc(v.title)}</div>
            <div style="font-size:12px;color:var(--color-text-muted)">${esc(v.mainCategory)} · ${v.durationSeconds}s</div>
          </div>
        `;
        const unsaveBtn = document.createElement('button');
        unsaveBtn.type = 'button';
        unsaveBtn.className = 'btn btn-ghost btn-sm';
        unsaveBtn.textContent = 'Remove';
        unsaveBtn.onclick = async () => {
          await window.LinGrowDiscover.api.unsaveVideo(v._id);
          renderProgress(container);
        };
        row.appendChild(unsaveBtn);
        savedList.appendChild(row);
      }
    } catch (err) {
      container.innerHTML = `<div class="error-box">Could not load progress: ${esc(err.message)}</div>`;
    }
  }

  window.LinGrowDiscover.progress = { renderProgress };
})();
