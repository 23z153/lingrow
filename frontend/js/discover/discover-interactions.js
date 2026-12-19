(function () {
  'use strict';
  window.LinGrowDiscover = window.LinGrowDiscover || {};

  function openReportModal(video, onReported) {
    const existing = document.getElementById('discover-report-modal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'discover-report-modal';
    modal.className = 'modal-backdrop open';
    modal.innerHTML = `
      <div class="modal card" role="dialog" aria-modal="true" aria-label="Report Video" style="max-width:420px;width:92%">
        <h3 style="margin-bottom:8px">Report Video</h3>
        <p style="font-size:12.5px;color:var(--color-text-muted);margin-bottom:12px">${esc(video.title)}</p>
        <label class="field-label">Reason</label>
        <select id="discover-report-reason" style="width:100%;margin-bottom:10px" aria-label="Discover Report Reason">
          <option value="inappropriate_content">Inappropriate content</option>
          <option value="misleading_or_inaccurate">Misleading or inaccurate</option>
          <option value="not_short_form">Not short-form / wrong format</option>
          <option value="wrong_language">Wrong language</option>
          <option value="playback_broken">Playback broken</option>
          <option value="copyright_or_permission">Copyright or permission concern</option>
          <option value="other">Other</option>
        </select>
        <label class="field-label">Details (optional)</label>
        <textarea id="discover-report-details" rows="3" maxlength="500" style="width:100%;margin-bottom:12px" placeholder="Describe the issue…" aria-label="Describe the issue"></textarea>
        <div class="row gap-sm" style="justify-content:flex-end">
          <button type="button" class="btn btn-ghost btn-sm" id="discover-report-cancel">Cancel</button>
          <button type="button" class="btn btn-primary btn-sm" id="discover-report-submit">Submit Report</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector('#discover-report-cancel').onclick = () => modal.remove();
    modal.querySelector('#discover-report-submit').onclick = async () => {
      const reason = modal.querySelector('#discover-report-reason').value;
      const details = modal.querySelector('#discover-report-details').value;
      try {
        await window.LinGrowDiscover.api.reportVideo(video._id, reason, details);
        toast('Report submitted for moderator review.', 'info');
        modal.remove();
        if (typeof onReported === 'function') onReported();
      } catch (err) {
        apiError(err);
      }
    };
  }

  window.LinGrowDiscover.interactions = { openReportModal };
})();
