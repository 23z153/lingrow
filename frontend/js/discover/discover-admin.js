(function () {
  'use strict';
  window.LinGrowDiscover = window.LinGrowDiscover || {};

  async function renderAdminDiscoverPanel(mount) {
    if (!mount) return;
    mount.innerHTML = `<div class="card" style="margin-top:16px">Loading Discover Moderation &amp; Sources…</div>`;

    try {
      const [analytics, modQueue, sourcesData, reportsData, dailyData] = await Promise.all([
        window.LinGrowDiscover.api.adminAnalytics(),
        window.LinGrowDiscover.api.adminModeration(),
        window.LinGrowDiscover.api.adminSources(),
        window.LinGrowDiscover.api.adminReports(),
        window.LinGrowDiscover.api.adminDailyIngestionReport().catch(() => ({ report: null })),
      ]);
      const daily = dailyData?.report || null;

      mount.innerHTML = `
        <div class="card" style="margin-top:20px;border-left:4px solid var(--color-primary)">
          <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:12px">
            <div>
              <h3 style="margin:0">🎬 Discover Realm Moderation &amp; Ingestion</h3>
              <div style="font-size:12.5px;color:var(--color-text-muted)">
                Approved: <b>${analytics.videos?.approved || 0}</b> · Pending/Review: <b>${(analytics.videos?.pending || 0) + (analytics.videos?.needsReview || 0)}</b> · Open Reports: <b>${analytics.openReports || 0}</b>
              </div>
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="discover-admin-run-job">Run Discovery Job</button>
          </div>
          <div id="discover-admin-daily" style="margin-bottom:14px"></div>
          <div id="discover-admin-sources" style="margin-bottom:14px"></div>
          <div id="discover-admin-channels" style="margin-bottom:14px"></div>
          <h4 style="margin-bottom:8px">Moderation Queue</h4>
          <div id="discover-admin-queue"></div>
          <h4 style="margin:14px 0 8px">Open Content Reports</h4>
          <div id="discover-admin-reports"></div>
        </div>
      `;

      const dailyBox = mount.querySelector('#discover-admin-daily');
      if (daily) {
        const pct = Math.min(100, Math.round((daily.uniqueCandidates / Math.max(1, daily.target)) * 100));
        const rows = [
          ['Daily discovery target', daily.target],
          ['Candidates discovered', daily.candidatesDiscovered],
          ['Unique candidates', daily.uniqueCandidates],
          ['Duplicate candidates', daily.duplicateCandidates],
          ['Metadata verified', daily.metadataVerifiedVideos],
          ['Awaiting review', daily.awaitingReviewVideos],
          ['Verified videos', daily.verifiedVideos],
          ['Eligible videos', daily.eligibleVideos],
          ['Quarantined videos', daily.quarantinedVideos],
          ['Rejected videos', daily.rejectedVideos],
          ['Published videos', daily.publishedVideos],
          ['Playable videos', daily.playableVideos],
          ['Active trusted channels', daily.activeTrustedChannels],
          ['Quota used today', daily.quota ? daily.quota.usedToday : '—'],
          ['Quota budget', daily.quota && daily.quota.budget != null ? daily.quota.budget : 'unlimited'],
          ['Quota remaining', daily.quota && daily.quota.remaining != null ? daily.quota.remaining : '—'],
        ];
        const providerRows = (daily.providerBreakdown || [])
          .map((p) => `<span class="pill" style="margin-right:6px">${esc(p.sourceType)}: ${p.candidates} candidates / ${p.eligible} eligible</span>`)
          .join('') || '<span style="font-size:12px;color:var(--color-text-muted)">No provider activity yet today.</span>';
        const limitations = (daily.limitations || [])
          .map((l) => `<li>${esc(l)}</li>`)
          .join('');
        dailyBox.innerHTML = `
          <div style="border:1px solid var(--color-border);border-radius:12px;padding:12px 14px;background:var(--color-surface-2)">
            <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:6px">
              <b style="font-size:13px">Daily Ingestion (${esc(daily.date)} UTC)</b>
              <span class="pill ${daily.targetMet ? 'sprout' : 'amber'}">${daily.uniqueCandidates} / ${daily.target} unique</span>
            </div>
            <div style="height:6px;border-radius:999px;background:var(--color-border);overflow:hidden;margin-bottom:10px">
              <div style="height:100%;width:${pct}%;background:var(--color-primary)"></div>
            </div>
            <div class="grid grid-4" style="gap:8px;margin-bottom:10px">
              ${rows.map(([label, value]) => `<div style="font-size:11.5px;color:var(--color-text-muted)">${esc(label)}<div style="font-size:17px;font-weight:800;color:var(--color-text)">${Number(value) || 0}</div></div>`).join('')}
            </div>
            <div style="font-size:12px;margin-bottom:6px"><b>Provider breakdown:</b> ${providerRows}</div>
            ${daily.quota ? `<div style="font-size:12px;margin-bottom:6px"><b>YouTube quota:</b> ${daily.quota.usedToday} used${daily.quota.budget != null ? ` / ${daily.quota.budget} budget` : ' (app budget unlimited)'} · ${daily.quota.exhausted ? '<b style="color:var(--color-error-text)">EXHAUSTED — discovery pauses until reset</b>' : `${daily.quota.remaining != null ? daily.quota.remaining + ' remaining' : ''}`} · Last run: ${daily.quota.lastRunAt ? new Date(daily.quota.lastRunAt).toLocaleString() : '—'} · Next scheduled: ${daily.quota.nextScheduledRun ? new Date(daily.quota.nextScheduledRun).toLocaleString() : 'scheduler interval'}</div>` : ''}
            ${limitations ? `<ul style="font-size:11.5px;color:var(--color-text-muted);margin:6px 0 0 16px;padding:0">${limitations}</ul>` : ''}
          </div>
        `;
      }

      mount.querySelector('#discover-admin-run-job').onclick = async () => {
        const res = await window.LinGrowDiscover.api.adminRunJob();
        toast(`Discovery finished: ${res.summary?.candidatesDiscovered || 0} candidates`, 'info');
        renderAdminDiscoverPanel(mount);
      };

      const srcBox = mount.querySelector('#discover-admin-sources');
      srcBox.innerHTML = (sourcesData.sources || [])
        .map((s) => `<span class="pill ${s.liveCapabilities?.configured ? 'sprout' : 'amber'}" style="margin-right:6px">${esc(s.displayName)} (${esc(s.lastStatus)})</span>`)
        .join('');

      /* Trusted YouTube channels: administrators search real public channels,
         inspect them, and explicitly register/enable them. Registration is
         never automatic from search results. */
      const chBox = mount.querySelector('#discover-admin-channels');
      chBox.innerHTML = `
        <div style="border:1px solid var(--color-border);border-radius:12px;padding:12px 14px;background:var(--color-surface-2)">
          <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px">
            <b style="font-size:13px">Trusted YouTube Channels</b>
            <button type="button" class="btn btn-primary btn-sm" id="discover-admin-discover-uploads">Discover uploads from trusted channels</button>
          </div>
          <div class="row gap-sm" style="margin-bottom:8px">
            <input type="text" id="discover-channel-search-q" aria-label="Search YouTube channels" placeholder="Search a public YouTube channel (e.g. BBC Learning English)" style="flex:1;padding:7px 10px;border-radius:8px;border:1px solid var(--color-border)" />
            <button type="button" class="btn btn-secondary btn-sm" id="discover-channel-search-btn">Search channels</button>
          </div>
          <div id="discover-channel-search-results" style="margin-bottom:10px"></div>
          <div id="discover-channel-registered"></div>
        </div>
      `;
      const renderRegisteredChannels = async () => {
        const regBox = chBox.querySelector('#discover-channel-registered');
        try {
          const data = await window.LinGrowDiscover.api.adminListChannels();
          const list = data.channels || [];
          if (!list.length) {
            regBox.innerHTML = `<div style="font-size:12.5px;color:var(--color-text-muted)">No trusted channels registered yet. Search above, inspect a channel, then explicitly register it.</div>`;
            return;
          }
          const fmtDate = (d) => (d ? new Date(d).toLocaleString() : '—');
          regBox.innerHTML = `<div style="font-size:12px;font-weight:700;margin-bottom:6px">Registered channels (${list.length})</div>` + list.map((c) => `
            <div style="padding:8px 0;border-top:1px solid var(--color-border)">
              <div class="row" style="justify-content:space-between;align-items:center">
                <div style="font-size:12.5px">
                  <b>${esc(c.displayName)}</b> <span style="color:var(--color-text-muted)">${esc(c.channelId)}${c.isEnglishChannel ? ' · English' : ''}</span>
                  <div style="font-size:11.5px;color:var(--color-text-muted)">
                    ${c.isActive ? 'Active' : 'Paused'} · Trusted: ${c.isTrusted ? 'Yes' : 'No'} · Auto-approve: <b>${c.autoApproveEnabled ? 'ON' : 'OFF'}</b> · Auto-publish: <b>${c.autoPublishEnabled ? 'ON' : 'OFF'}</b><br/>
                    Last discovery: ${fmtDate(c.lastPolledAt)} · Last successful: ${fmtDate(c.lastSuccessfulDiscoveryAt || c.lastSuccessAt)} · Status: ${esc(c.lastDiscoveryStatus || c.lastStatus || 'idle')}<br/>
                    New candidates: ${c.totalDiscovered || 0} · Auto-approved: ${c.totalAutoApproved || 0} · Published: ${c.totalPublished || 0} · To review: ${c.totalReview || 0} · Rejected: ${c.totalRejected || 0}
                    ${c.lastError ? `<br/>Last error: ${esc(c.lastError)}` : ''}
                  </div>
                </div>
                <div class="row gap-xs" style="flex-wrap:wrap;justify-content:flex-end">
                  <button type="button" class="btn ${c.autoApproveEnabled ? 'btn-ghost' : 'btn-primary'} btn-sm" data-ch-autoapprove="${esc(c._id)}" data-ch-autoapprove-on="${c.autoApproveEnabled ? 'true' : 'false'}">${c.autoApproveEnabled ? 'Disable auto-approve' : 'Enable auto-approve'}</button>
                  <button type="button" class="btn ${c.autoPublishEnabled ? 'btn-ghost' : 'btn-secondary'} btn-sm" data-ch-autopublish="${esc(c._id)}" data-ch-autopublish-on="${c.autoPublishEnabled ? 'true' : 'false'}">${c.autoPublishEnabled ? 'Disable auto-publish' : 'Enable auto-publish'}</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-ch-toggle="${esc(c._id)}" data-ch-active="${c.isActive ? 'true' : 'false'}">${c.isActive ? 'Pause' : 'Resume'}</button>
                  <button type="button" class="btn btn-secondary btn-sm" data-ch-poll="${esc(c._id)}">Poll RSS</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-ch-history="${esc(c._id)}">History</button>
                </div>
              </div>
              <div data-ch-history-box="${esc(c._id)}" style="margin-top:6px"></div>
            </div>`).join('');
          regBox.querySelectorAll('[data-ch-toggle]').forEach((btn) => {
            btn.onclick = async () => {
              await window.LinGrowDiscover.api.adminUpdateChannel(btn.dataset.chToggle, { isActive: btn.dataset.chActive !== 'true' });
              renderRegisteredChannels();
            };
          });
          regBox.querySelectorAll('[data-ch-autoapprove]').forEach((btn) => {
            btn.onclick = async () => {
              const on = btn.dataset.chAutoapproveOn !== 'true';
              if (on && !window.confirm('Enable automatic approval for this channel? Future uploads that pass every verification check will be approved and (if auto-publish is on) published without per-video review. Uncertain videos will still be quarantined.')) return;
              await window.LinGrowDiscover.api.adminUpdateChannel(btn.dataset.chAutoapprove, { autoApproveEnabled: on });
              toast(on ? 'Automatic approval enabled' : 'Automatic approval disabled', 'info');
              renderRegisteredChannels();
            };
          });
          regBox.querySelectorAll('[data-ch-autopublish]').forEach((btn) => {
            btn.onclick = async () => {
              const on = btn.dataset.chAutopublishOn !== 'true';
              if (on && !window.confirm('Enable automatic publication for this channel? Automatically approved videos will appear in the student feed immediately.')) return;
              await window.LinGrowDiscover.api.adminUpdateChannel(btn.dataset.chAutopublish, { autoPublishEnabled: on });
              toast(on ? 'Automatic publication enabled' : 'Automatic publication disabled', 'info');
              renderRegisteredChannels();
            };
          });
          regBox.querySelectorAll('[data-ch-poll]').forEach((btn) => {
            btn.onclick = async () => {
              const res = await window.LinGrowDiscover.api.adminPollChannel(btn.dataset.chPoll);
              toast(`RSS poll finished: ${res.summary?.newCandidates || 0} new candidates`, 'info');
              renderRegisteredChannels();
            };
          });
          regBox.querySelectorAll('[data-ch-history]').forEach((btn) => {
            btn.onclick = async () => {
              const box = regBox.querySelector(`[data-ch-history-box="${btn.dataset.chHistory}"]`);
              if (!box) return;
              box.innerHTML = '<div style="font-size:12px;color:var(--color-text-muted)">Loading history…</div>';
              try {
                const data = await window.LinGrowDiscover.api.adminChannelHistory(btn.dataset.chHistory);
                const rows = (data.history || []).map((h) => `<div style="font-size:11.5px;padding:3px 0;border-top:1px solid var(--color-border)"><b>${esc(h.action)}</b> · ${esc(h.actorRole)} · ${new Date(h.createdAt).toLocaleString()} <span style="color:var(--color-text-muted)">${esc(h.details?.op || h.details?.decision || h.details?.source || '')}</span></div>`).join('');
                box.innerHTML = rows || '<div style="font-size:12px;color:var(--color-text-muted)">No ingestion history yet.</div>';
              } catch (err) {
                box.innerHTML = `<div style="font-size:12px;color:var(--color-error-text)">${esc(err.message)}</div>`;
              }
            };
          });
        } catch (err) {
          regBox.innerHTML = `<div style="font-size:12.5px;color:var(--color-error-text)">Could not load trusted channels: ${esc(err.message)}</div>`;
        }
      };
      chBox.querySelector('#discover-channel-search-btn').onclick = async () => {
        const q = chBox.querySelector('#discover-channel-search-q').value.trim();
        const resBox = chBox.querySelector('#discover-channel-search-results');
        if (!q) { resBox.innerHTML = '<div style="font-size:12.5px;color:var(--color-text-muted)">Enter a channel name to search.</div>'; return; }
        resBox.innerHTML = '<div style="font-size:12.5px;color:var(--color-text-muted)">Searching YouTube…</div>';
        try {
          const data = await window.LinGrowDiscover.api.adminSearchChannels(q, 5);
          const found = data.channels || [];
          if (!found.length) { resBox.innerHTML = '<div style="font-size:12.5px;color:var(--color-text-muted)">No channels found.</div>'; return; }
          resBox.innerHTML = found.map((c) => `
            <div class="row" style="justify-content:space-between;align-items:center;padding:6px 0;border-top:1px solid var(--color-border)">
              <div style="font-size:12.5px">
                <b>${esc(c.title)}</b> <span style="color:var(--color-text-muted)">${esc(c.customUrl || '')} · ${esc(c.channelId)} · ${c.subscriberCount != null ? Number(c.subscriberCount).toLocaleString() + ' subs' : ''}${c.registered ? ' · Already registered' : ''}</span>
              </div>
              ${c.registered ? '' : `<label style="font-size:12px"><input type="checkbox" data-ch-english="${esc(c.channelId)}" checked /> English</label>
              <button type="button" class="btn btn-primary btn-sm" data-ch-register="${esc(c.channelId)}" data-ch-title="${esc(c.title)}">Register channel</button>`}
            </div>`).join('');
          resBox.querySelectorAll('[data-ch-register]').forEach((btn) => {
            btn.onclick = async () => {
              const englishBox = resBox.querySelector(`[data-ch-english="${btn.dataset.chRegister}"]`);
              await window.LinGrowDiscover.api.adminCreateChannel({
                channelId: btn.dataset.chRegister,
                displayName: btn.dataset.chTitle,
                category: 'education',
                isEnglishChannel: englishBox ? englishBox.checked : false,
                interestSlugs: englishBox && englishBox.checked ? ['english'] : [],
              });
              toast('Trusted channel registered', 'sprout');
              renderAdminDiscoverPanel(mount);
            };
          });
        } catch (err) {
          resBox.innerHTML = `<div style="font-size:12.5px;color:var(--color-error-text)">Channel search failed: ${esc(err.message)}</div>`;
        }
      };
      chBox.querySelector('#discover-admin-discover-uploads').onclick = async () => {
        const res = await window.LinGrowDiscover.api.adminDiscoverTrustedChannels(50, 4);
        toast(`Trusted discovery: ${res.summary?.newCandidates || 0} new candidates, ${res.summary?.approved || 0} approved`, 'info');
        renderAdminDiscoverPanel(mount);
      };
      renderRegisteredChannels();

      const qBox = mount.querySelector('#discover-admin-queue');
      const items = modQueue.items || [];
      if (!items.length) {
        qBox.innerHTML = `<div style="font-size:12.5px;color:var(--color-text-muted)">No pending or needs-review videos.</div>`;
      } else {
        for (const v of items) {
          const row = document.createElement('div');
          row.className = 'row';
          row.style.cssText = 'justify-content:space-between;padding:8px 0;border-top:1px solid var(--color-border)';
          row.innerHTML = `
            <div>
              <b>${esc(v.title)}</b>
              <div style="font-size:12px;color:var(--color-text-muted)">
                Source: ${esc(v.sourceType)} · Status: ${esc(v.status)} · Short-form: ${esc(v.permission?.shortFormVerificationMethod || 'unverified')}
              </div>
            </div>
            <div class="row gap-xs">
              <button type="button" class="btn btn-primary btn-sm" data-approve="${esc(v._id)}">Approve</button>
              <button type="button" class="btn btn-ghost btn-sm" data-reject="${esc(v._id)}">Reject</button>
            </div>
          `;
          row.querySelector('[data-approve]').onclick = async () => {
            try {
              await window.LinGrowDiscover.api.adminApprove(v._id);
              toast('Video approved', 'sprout');
              renderAdminDiscoverPanel(mount);
            } catch (err) {
              apiError(err);
            }
          };
          row.querySelector('[data-reject]').onclick = async () => {
            await window.LinGrowDiscover.api.adminReject(v._id, 'Rejected by admin');
            toast('Video rejected', 'info');
            renderAdminDiscoverPanel(mount);
          };
          qBox.appendChild(row);
        }
      }

      const rBox = mount.querySelector('#discover-admin-reports');
      const reports = reportsData.items || [];
      if (!reports.length) {
        rBox.innerHTML = `<div style="font-size:12.5px;color:var(--color-text-muted)">No open reports.</div>`;
      } else {
        for (const r of reports) {
          const row = document.createElement('div');
          row.className = 'row';
          row.style.cssText = 'justify-content:space-between;padding:8px 0;border-top:1px solid var(--color-border)';
          row.innerHTML = `
            <div><b>${esc(r.video?.title || 'Video')}</b> — ${esc(r.reason)}</div>
            <div class="row gap-xs">
              <button type="button" class="btn btn-secondary btn-sm" data-resolve="${esc(r._id)}">Resolve &amp; Reject Video</button>
              <button type="button" class="btn btn-ghost btn-sm" data-dismiss="${esc(r._id)}">Dismiss</button>
            </div>
          `;
          row.querySelector('[data-resolve]').onclick = async () => {
            await window.LinGrowDiscover.api.adminResolveReport(r._id, 'RESOLVED', true);
            renderAdminDiscoverPanel(mount);
          };
          row.querySelector('[data-dismiss]').onclick = async () => {
            await window.LinGrowDiscover.api.adminResolveReport(r._id, 'DISMISSED', false);
            renderAdminDiscoverPanel(mount);
          };
          rBox.appendChild(row);
        }
      }
    } catch (err) {
      mount.innerHTML = `<div class="error-box">Could not load Discover admin panel: ${esc(err.message)}</div>`;
    }
  }

  async function renderTeacherDiscoverPanel(mount) {
    if (!mount) return;
    mount.innerHTML = `<div class="card" style="margin-top:16px">Loading Discover Class Collections…</div>`;
    try {
      const [colData, progData] = await Promise.all([
        window.LinGrowDiscover.api.teacherCollections(),
        window.LinGrowDiscover.api.teacherStudentsProgress(),
      ]);

      mount.innerHTML = `
        <div class="card" style="margin-top:20px;border-left:4px solid var(--color-gem)">
          <h3 style="margin-bottom:6px">🎬 Discover Realm — Class Collections &amp; Progress</h3>
          <p style="font-size:12.5px;color:var(--color-text-muted);margin-bottom:12px">
            Curate topic recommendations for your assigned classes and review student Discover XP.
          </p>
          <div style="font-size:13px;margin-bottom:10px">
            <b>Active Collections:</b> ${(colData.collections || []).length} · <b>Tracked Students:</b> ${(progData.students || []).length}
          </div>
          <div id="discover-teacher-student-rows"></div>
        </div>
      `;

      const box = mount.querySelector('#discover-teacher-student-rows');
      for (const s of (progData.students || []).slice(0, 10)) {
        const row = document.createElement('div');
        row.style.cssText = 'font-size:12.5px;padding:6px 0;border-top:1px solid var(--color-border)';
        row.textContent = `${s.name} (${s.section || '—'}) — ${s.wordsLearnedCount} words · ${s.quizAttempts} quizzes · ${s.discoverXp} XP`;
        box.appendChild(row);
      }
    } catch (err) {
      mount.innerHTML = `<div class="error-box">Could not load Teacher Discover panel: ${esc(err.message)}</div>`;
    }
  }

  window.LinGrowDiscover.admin = {
    renderAdminDiscoverPanel,
    renderTeacherDiscoverPanel,
  };
})();
