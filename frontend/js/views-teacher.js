window.VIEW_RENDERERS = window.VIEW_RENDERERS || {};
var VIEW_RENDERERS = window.VIEW_RENDERERS;

VIEW_RENDERERS['t-dashboard'] = async (mount) => {
  const [students, weakSummary, readingAnalytics] = await Promise.all([
    Api.teacherStudents(),
    Api.weakWordsClassSummary().catch(() => ({ topMissed: [], totalStudents: 0 })),
    Api.readingAnalytics().catch(() => null),
  ]);

  const topMissed = weakSummary?.topMissed || [];

  mount.innerHTML = `
    <!-- Common Class Mistakes Panel -->
    <div class="card" style="margin-bottom:20px;border-left:4px solid var(--purple)">
      <div class="row" style="align-items:center;margin-bottom:12px">
        <div>
          <div class="section-title" style="margin:0">${ICONS.target} Common Class Pronunciation Mistakes</div>
          <div style="font-size:12.5px;color:var(--color-text-muted)">Top words frequently mispronounced or skipped by students across practice sessions.</div>
        </div>
        <div class="spacer"></div>
        <span class="pill voice" style="font-size:12px">${topMissed.length} Flagged Terms</span>
      </div>

      ${
        topMissed.length
          ? `
        <div class="grid grid-2" style="gap:10px">
          ${topMissed
            .map(
              (m, idx) => `
            <div class="card card-2 row gap-sm" style="align-items:center;padding:10px 14px;background:var(--color-surface-2)">
              <div style="font-weight:800;font-size:14px;color:var(--cream-faint);width:22px">#${idx + 1}</div>
              <div class="col" style="flex:1">
                <div style="font-weight:700;font-size:15px;color:var(--color-text)">${esc(m.word)}</div>
                <div style="font-size:12px;color:var(--cream-dim)">
                  Missed by ${m.studentCount} student${m.studentCount === 1 ? '' : 's'} (${m.totalMisses} total misses)${m.sourceLabels && m.sourceLabels.length ? ` · ${esc(m.sourceLabels.join(', '))}` : ''}
                </div>
              </div>
              <span class="pill coral" style="font-size:11px;font-weight:700">${m.totalMisses}x Missed</span>
              ${m.masteredCount > 0 ? `<span class="pill sprout" style="font-size:10px" title="${m.masteredCount} student(s) mastered this word">${m.masteredCount} Mastered</span>` : ''}
            </div>
          `
            )
            .join('')}
        </div>
      `
          : `
        <div class="empty-state" style="padding:16px;text-align:center">No pronunciation mistakes recorded across active students yet.</div>
      `
      }
    </div>

    ${renderTeacherReadingWidget(readingAnalytics)}

    <div class="card">
      <div class="row" style="margin-bottom:14px;align-items:center">
        <div>
          <div class="section-title" style="margin:0">${ICONS.grid} Managed Students (<span id="student-count">${students.length}</span>)</div>
          <div style="font-size:12.5px;color:var(--color-text-muted)">Monitor and manage enrolled students across all classes.</div>
        </div>
        <div class="spacer"></div>
        <div class="row gap-sm" style="align-items:center">
          <label class="field-label" style="margin:0">Filter by Class:</label>
          <select id="teacher-class-filter" style="width:180px;padding:6px 10px;font-size:13px;font-weight:600" aria-label="Filter students by class">
            <option value="">All Classes</option>
            <option value="CSE-A">CSE-A</option>
            <option value="CSE-B">CSE-B</option>
            <option value="CSE-C">CSE-C</option>
            <option value="IT-A">IT-A</option>
            <option value="IT-B">IT-B</option>
            <option value="MECHANICAL">MECHANICAL</option>
            <option value="CIVIL">CIVIL</option>
            <option value="ECE-A">ECE-A</option>
            <option value="ECE-B">ECE-B</option>
            <option value="EEE">EEE</option>
            <option value="A">Class A</option>
            <option value="B">Class B</option>
          </select>
          <input type="search" id="student-search" placeholder="Search students…" style="width:200px" aria-label="Search students">
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Student</th><th>Class / Section</th><th>Level</th><th>Streak</th><th>XP</th><th>Status</th><th>Last active</th><th>Actions</th></tr></thead>
          <tbody id="student-rows"></tbody>
        </table>
      </div>
    </div>
    <div id="student-detail" style="margin-top:20px"></div>
  `;

  function renderRows(list){
    const tbody = $('#student-rows');
    tbody.innerHTML = '';
    $('#student-count').textContent = (list || []).length;
    (list || []).forEach(s=>{
      tbody.insertAdjacentHTML('beforeend', `
        <tr class="tr-hover">
          <td class="row gap-sm">${avatarHTML(s.name,28)}<span>${esc(s.name)}</span></td>
          <td><span class="pill sprout" style="font-weight:700">Class ${esc(s.batch || s.section || 'A')}</span></td>
          <td><span class="pill ${levelColor(s.level)}">${s.level}</span></td>
          <td>${s.streak} 🔥</td>
          <td class="mono">${s.xp}</td>
          <td><span class="pill ${s.status==='Active'?'sprout':'coral'}">${s.status}</span></td>
          <td style="font-size:12px;color:var(--color-text-muted)">${timeAgo(s.updatedAt)}</td>
          <td><button class="btn btn-ghost btn-sm" data-view-student="${s._id}">View</button></td>
        </tr>`);
    });
    tbody.querySelectorAll('[data-view-student]').forEach(btn=>{
      btn.onclick = ()=> openStudentDetail(btn.dataset.viewStudent);
    });
  }

  renderRows(students);

  $('#teacher-reading-queue-btn')?.addEventListener('click', () => {
    if (typeof window.openReadingLibraryModal === 'function') {
      window.openReadingLibraryModal(() => setView('t-dashboard'));
    } else {
      toast('Scholar’s Citadel Library manager unavailable.', 'coral');
    }
  });

  $('#teacher-class-filter').onchange = async (e) => {
    const sec = e.target.value;
    try {
      students = await Api.teacherStudents(sec || '');
      renderRows(students);
    } catch (err) { apiError(err); }
  };

  $('#student-search').oninput = (e)=>{
    const q = e.target.value.toLowerCase();
    renderRows(students.filter(s=> s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)));
  };

  const discoverMount = document.createElement('div');
  mount.appendChild(discoverMount);
  if (window.LinGrowDiscover && window.LinGrowDiscover.admin) {
    window.LinGrowDiscover.admin.renderTeacherDiscoverPanel(discoverMount);
  }
};

async function openStudentDetail(id){
  const detail = $('#student-detail');
  detail.innerHTML = `<div class="empty-state">${wave(5)}</div>`;
  try{
    const { student, readAloud, debates, stories } = await Api.teacherStudentDetail(id);
    detail.innerHTML = `
      <div class="card">
        <div class="row gap-sm" style="margin-bottom:16px">
          ${avatarHTML(student.name, 44)}
          <div><h3>${esc(student.name)}</h3><div style="font-size:12.5px;color:var(--color-text-muted)">${esc(student.email)} · ${esc(student.batch||student.department||'')}</div></div>
          <div class="spacer"></div>
          <div class="pill amber">${student.xp} XP</div>
        </div>
        <div class="grid grid-2">
          <div>
            <div class="eyebrow">Read Aloud attempts</div>
            ${readAloud.length ? readAloud.map(a=>`
              <div class="row" style="padding:8px 0;border-bottom:1px solid var(--color-border)">
                <div style="flex:1;font-size:13px">${esc(a.passage?.title||'Passage')}</div>
                <div class="pill" style="color:${scoreColor(a.accuracy)};border-color:transparent">${a.accuracy}%</div>
              </div>
              <textarea placeholder="Add feedback for this attempt…" data-comment-type="readaloud" data-comment-id="${a._id}" style="margin:6px 0 12px" aria-label="Feedback for this read-aloud attempt">${esc(a.teacherComment||'')}</textarea>
            `).join('') : `<div class="empty-state">No attempts yet</div>`}
          </div>
          <div>
            <div class="eyebrow">Debate attempts</div>
            ${debates.length ? debates.map(a=>`
              <div class="row" style="padding:8px 0;border-bottom:1px solid var(--color-border)">
                <div style="flex:1;font-size:13px">${esc(a.topic?.topic||'Topic')}</div>
                <div class="pill" style="color:${scoreColor(a.scores.overall)};border-color:transparent">${a.scores.overall}</div>
              </div>
              <textarea placeholder="Add feedback for this debate…" data-comment-type="debate" data-comment-id="${a._id}" style="margin:6px 0 12px" aria-label="Feedback for this debate attempt">${esc(a.teacherComment||'')}</textarea>
            `).join('') : `<div class="empty-state">No attempts yet</div>`}
          </div>
        </div>
        <button class="btn btn-primary btn-sm" id="save-comments" style="margin-top:10px">Save feedback</button>
      </div>`;
    $('#save-comments').onclick = async ()=>{
      const areas = detail.querySelectorAll('textarea[data-comment-type]');
      try{
        await Promise.all([...areas].map(a=> Api.teacherComment(a.dataset.commentType, a.dataset.commentId, a.value)));
        toast('Feedback saved');
      } catch(err){ apiError(err); }
    };
  } catch(err){ apiError(err); }
}

/* =============================== GD ROOMS ===============================
   Teacher creates Group Discussion (GD) rooms, configures student capacity,
   monitors lobby/live discussion, and views local AI speech reports.
   ========================================================================= */
VIEW_RENDERERS['t-gd'] = async (mount) => {
  let rooms = [];
  try {
    rooms = await Api.getGdRooms();
  } catch (err) {
    rooms = [];
  }

  renderGdView();

  function renderGdView() {
    mount.innerHTML = `
      <div class="col gap-md">
        <!-- Create Room Card -->
        <div class="card">
          <div class="row" style="margin-bottom:14px">
            <div class="section-title" style="margin:0">${ICONS.users} Create a Group Discussion (GD) Room</div>
          </div>
          <form id="create-gd-form" class="grid grid-2" style="gap:14px">
            <div>
              <label class="field-label">Discussion Topic</label>
              <input type="text" id="gd-topic-input" placeholder="e.g., Impact of AI on Modern Engineering Careers" required list="gd-topic-suggestions" aria-label="Group discussion topic">
              <datalist id="gd-topic-suggestions">
                <option value="Impact of AI on Modern Careers">
                <option value="Is Remote Work Better Than Office Work?">
                <option value="Campus Placements vs Higher Studies">
                <option value="Climate Change Solutions & Engineering">
                <option value="Ethics of Generative AI Technology">
              </datalist>
            </div>
            <div>
              <label class="field-label">Number of Students Allowed</label>
              <select id="gd-max-students" aria-label="Maximum students">
                <option value="2">2 Students (Pair Discussion)</option>
                <option value="3">3 Students</option>
                <option value="4" selected>4 Students (Standard GD Group)</option>
                <option value="5">5 Students</option>
                <option value="6">6 Students</option>
                <option value="8">8 Students (Large Panel)</option>
              </select>
            </div>
            <div>
              <label class="field-label">Target Duration (Minutes)</label>
              <select id="gd-duration" aria-label="Discussion duration">
                <option value="3">3 Minutes (Quick Drill)</option>
                <option value="5" selected>5 Minutes (Standard GD)</option>
                <option value="10">10 Minutes (Extended GD)</option>
                <option value="15">15 Minutes (Full Session)</option>
              </select>
            </div>
            <div style="grid-column:1/-1">
              <button class="btn btn-primary" type="submit">${ICONS.plus} Create GD Room &amp; Open Lobby</button>
            </div>
          </form>
        </div>

        <!-- Active & Past GD Rooms Card -->
        <div class="card">
          <div class="section-title" style="margin-bottom:14px">${ICONS.grid} Managed GD Rooms (${rooms.length})</div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Topic</th>
                  <th>Capacity</th>
                  <th>Status</th>
                  <th>Participants</th>
                  <th>Created At</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody id="gd-room-rows">
                ${rooms.map((r) => `
                  <tr class="tr-hover">
                    <td style="font-weight:600;color:var(--color-text)">${esc(r.topic)}</td>
                    <td class="mono">${r.participants?.length || 0} / ${r.maxStudents} Students</td>
                    <td>
                      <span class="pill ${r.status === 'LOBBY' ? 'amber' : r.status === 'IN_PROGRESS' ? 'sprout' : 'voice'}">
                        ${r.status === 'LOBBY' ? '⌛ Lobby Open' : r.status === 'IN_PROGRESS' ? '🔴 Live In-Progress' : '✓ Completed'}
                      </span>
                    </td>
                    <td style="font-size:12.5px;color:var(--color-text-muted)">
                      ${(r.participants || []).map((p) => esc(p.name)).join(', ') || 'No students in lobby yet'}
                    </td>
                    <td style="font-size:12px;color:var(--color-text-muted)">${timeAgo(r.createdAt)}</td>
                    <td class="row gap-xs">
                      ${r.status === 'LOBBY' ? `
                        <button class="btn btn-primary btn-action btn-sm" data-start-gd="${r._id}">▶ Start GD</button>
                      ` : r.status === 'IN_PROGRESS' ? `
                        <button class="btn btn-ghost btn-sm" data-view-gd="${r._id}">👁️ Monitor</button>
                        <button class="btn btn-primary btn-sm" data-end-gd="${r._id}" style="background:var(--color-error);border-color:var(--color-error);color:#fff">⏹️ End &amp; AI Report</button>
                      ` : `
                        <button class="btn btn-ghost btn-sm" data-report-gd="${r._id}">📊 AI Report</button>
                      `}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          ${!rooms.length ? `<div class="empty-state">No Group Discussion rooms created yet. Use the form above to open a room.</div>` : ''}
        </div>

        <div id="gd-details-area"></div>
      </div>
    `;

    // Attach Event Listeners for Creation
    $('#create-gd-form').onsubmit = async (e) => {
      e.preventDefault();
      const topic = $('#gd-topic-input').value;
      const maxStudents = $('#gd-max-students').value;
      const targetDurationMinutes = $('#gd-duration').value;
      try {
        const newRoom = await Api.createGdRoom({ topic, maxStudents, targetDurationMinutes });
        toast(`Opened GD Room Lobby: "${newRoom.topic}"`, 'sprout');
        rooms = await Api.getGdRooms();
        renderGdView();
      } catch (err) {
        apiError(err);
      }
    };

    // Attach Action Listeners
    mount.querySelectorAll('[data-start-gd]').forEach((btn) => {
      btn.onclick = async () => {
        try {
          await Api.startGdRoom(btn.dataset.startGd);
          toast('Started Group Discussion Session! Students entering room now...', 'sprout');
          rooms = await Api.getGdRooms();
          renderGdView();
        } catch (err) {
          apiError(err);
        }
      };
    });

    mount.querySelectorAll('[data-end-gd]').forEach((btn) => {
      btn.onclick = async () => {
        btn.disabled = true;
        btn.textContent = 'Generating AI Reports...';
        try {
          const finished = await Api.endGdRoom(btn.dataset.endGd);
          toast('GD Session completed! AI reports generated.', 'sprout');
          rooms = await Api.getGdRooms();
          renderGdView();
          renderTeacherGdReport(finished);
        } catch (err) {
          apiError(err);
          btn.disabled = false;
        }
      };
    });

    mount.querySelectorAll('[data-view-gd], [data-report-gd]').forEach((btn) => {
      btn.onclick = async () => {
        const roomId = btn.dataset.viewGd || btn.dataset.reportGd;
        try {
          const room = await Api.getGdRoom(roomId);
          renderTeacherGdReport(room);
        } catch (err) {
          apiError(err);
        }
      };
    });
  }

  function renderTeacherGdReport(room) {
    const area = $('#gd-details-area');
    if (!area) return;

    area.innerHTML = `
      <div class="card card-2" style="margin-top:20px;border:1px solid var(--color-primary)">
        <div class="row gap-sm" style="margin-bottom:12px;align-items:center">
          <div>
            <h3 style="font-size:20px;margin:0;color:var(--color-text)">📊 Group Discussion AI Report &amp; Class Matrix</h3>
            <div style="font-size:14px;color:var(--color-text-muted)">Topic: <b>"${esc(room.topic)}"</b> | Host: ${esc(room.teacher?.name || 'Teacher')}</div>
          </div>
          <div class="spacer"></div>
          <span class="pill sprout">${room.participants?.length || 0} Students in Room</span>
        </div>

        ${room.reports && room.reports.length ? `
          <div class="eyebrow" style="margin-top:14px;margin-bottom:8px">Participant Performance Overview</div>
          <div class="table-wrap" style="margin-bottom:20px">
            <table>
              <thead>
                <tr>
                  <th>Student Name</th>
                  <th>Overall Score</th>
                  <th>Clarity</th>
                  <th>Grammar</th>
                  <th>Vocabulary</th>
                  <th>Interaction</th>
                </tr>
              </thead>
              <tbody>
                ${room.reports.map((rep) => `
                  <tr>
                    <td style="font-weight:700">${esc(rep.studentName)}</td>
                    <td><span class="pill sprout" style="font-size:13.5px">${rep.overallScore}%</span></td>
                    <td class="mono">${rep.clarityScore}%</td>
                    <td class="mono">${rep.grammarScore}%</td>
                    <td class="mono">${rep.vocabularyScore}%</td>
                    <td class="mono">${rep.interactionScore}%</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>

          <div class="eyebrow" style="margin-bottom:10px">Individual Student Feedback &amp; Skill Improvement Suggestions</div>
          <div class="col gap-md">
            ${room.reports.map((rep) => `
              <div class="card card-2" style="background:var(--color-surface);border:1px solid var(--color-border)">
                <div class="row gap-sm" style="margin-bottom:8px;align-items:center">
                  ${avatarHTML(rep.studentName, 32)}
                  <div style="font-size:16px;font-weight:700;color:var(--color-text)">${esc(rep.studentName)}</div>
                  <div class="spacer"></div>
                  <span class="pill amber" style="font-weight:700">Overall: ${rep.overallScore}/100</span>
                </div>

                <!-- Strengths -->
                ${rep.strengths && rep.strengths.length ? `
                  <div style="margin-bottom:10px">
                    <div style="font-size:13px;font-weight:700;color:var(--color-success-text);margin-bottom:4px">🌟 Key Strengths:</div>
                    <ul style="margin:0;padding-left:18px;font-size:13.5px;color:var(--color-text)">
                      ${rep.strengths.map((s) => `<li>${esc(s)}</li>`).join('')}
                    </ul>
                  </div>
                ` : ''}

                <!-- Corrections -->
                ${rep.corrections && rep.corrections.length ? `
                  <div style="margin-bottom:10px">
                    <div style="font-size:13px;font-weight:700;color:var(--color-error-text);margin-bottom:4px">✏️ Sentence &amp; Grammar Corrections:</div>
                    ${rep.corrections.map((c) => `
                      <div class="card" style="padding:10px;margin-bottom:6px;background:var(--color-error-soft);border-left:3px solid var(--color-error)">
                        <div style="font-size:13px;color:var(--color-error-text)"><b>Spoken:</b> "${esc(c.original)}"</div>
                        <div style="font-size:13px;color:var(--color-success-text);margin-top:2px"><b>Improved:</b> "${esc(c.corrected)}"</div>
                      </div>
                    `).join('')}
                  </div>
                ` : ''}

                <!-- Targeted Suggestions -->
                ${rep.suggestions && rep.suggestions.length ? `
                  <div>
                    <div style="font-size:13px;font-weight:700;color:var(--color-streak-text);margin-bottom:4px">💡 Skill Improvement Suggestions:</div>
                    <ul style="margin:0;padding-left:18px;font-size:13.5px;color:var(--color-text)">
                      ${rep.suggestions.map((sug) => `<li>${esc(sug)}</li>`).join('')}
                    </ul>
                  </div>
                ` : ''}
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="empty-state">No AI reports generated yet for this room. End the live session above to process speech analysis.</div>
        `}
      </div>
    `;

    area.scrollIntoView({ behavior: 'smooth' });
  }
};

function renderTeacherReadingWidget(analytics) {
  if (!analytics) {
    return `
      <div class="card" style="margin-bottom:20px;border-left:4px solid #0EA5E9">
        <div class="row" style="align-items:center">
          <div>
            <div class="section-title" style="margin:0">Scholar's Citadel · Reading Analytics</div>
            <div style="font-size:12.5px;color:var(--color-text-muted)">Reading analytics currently unavailable.</div>
          </div>
          <div class="spacer"></div>
          <button type="button" class="btn btn-ghost btn-sm" id="teacher-reading-queue-btn">Review Passages</button>
        </div>
      </div>
    `;
  }

  const taxMap = Object.fromEntries((analytics.taxonomy || []).map((t) => [t.key, t]));
  const byInterest = analytics.byInterest || [];
  const byType = analytics.byQuestionType || [];
  const declining = analytics.decliningStudents || [];

  return `
    <div class="card" style="margin-bottom:20px;border-left:4px solid #0EA5E9">
      <div class="row" style="align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:10px">
        <div>
          <div class="section-title" style="margin:0">Scholar's Citadel · Class Reading Analytics</div>
          <div style="font-size:12.5px;color:var(--color-text-muted)">Comprehension accuracy by interest realm, question skill, reading speed &amp; declining alerts.</div>
        </div>
        <div class="spacer"></div>
        <div class="row gap-sm" style="flex-wrap:wrap">
          <span class="pill sprout">${analytics.totalAttempts || 0} Completed Reads</span>
          <span class="pill amber">Avg Score: ${analytics.avgScore || 0}%</span>
          <span class="pill voice">Avg Speed: ${analytics.avgWpm || 0} WPM</span>
          <button type="button" class="btn btn-primary btn-sm" id="teacher-reading-queue-btn">
            Review &amp; Edit Passages${analytics.pendingReviewCount ? ` (${analytics.pendingReviewCount})` : ''}
          </button>
        </div>
      </div>

      <div class="grid grid-2" style="gap:14px;margin-bottom:${declining.length ? '14px' : '0'}">
        <div class="card card-2" style="background:var(--color-surface-2);padding:12px 14px">
          <div style="font-size:12.5px;font-weight:700;margin-bottom:8px">Class Scores by Interest Realm</div>
          ${byInterest.length ? byInterest.map((it) => {
            const cat = taxMap[it.interestKey] || { label: it.interestKey, icon: '📘' };
            return `
              <div class="row" style="padding:5px 0;font-size:12.5px;border-bottom:1px solid var(--color-border)">
                <span style="flex:1">${esc(cat.icon)} ${esc(cat.label)} (${it.count})</span>
                <span style="font-weight:700;color:${scoreColor(it.avgScore)}">${it.avgScore}% · ${it.avgWpm} WPM</span>
              </div>
            `;
          }).join('') : '<div style="font-size:12.5px;color:var(--color-text-muted)">No reading attempts recorded yet.</div>'}
        </div>

        <div class="card card-2" style="background:var(--color-surface-2);padding:12px 14px">
          <div style="font-size:12.5px;font-weight:700;margin-bottom:8px">Accuracy by Comprehension Skill</div>
          ${byType.length ? byType.map((q) => `
            <div class="row" style="padding:5px 0;font-size:12.5px;border-bottom:1px solid var(--color-border)">
              <span style="flex:1">${esc(q.label)} (${q.correct}/${q.total})</span>
              <span style="font-weight:700;color:${scoreColor(q.accuracy)}">${q.accuracy}%</span>
            </div>
          `).join('') : '<div style="font-size:12.5px;color:var(--color-text-muted)">No skill breakdown data yet.</div>'}
        </div>
      </div>

      ${declining.length ? `
        <div class="card card-2" style="background:var(--color-error-soft);border:1px solid var(--color-error);padding:12px 14px">
          <div style="font-size:12.5px;font-weight:700;color:var(--color-error-text);margin-bottom:6px">⚠️ Students With Declining Comprehension</div>
          ${declining.map((d) => `
            <div class="row" style="font-size:12.5px;padding:4px 0">
              <strong style="flex:1">${esc(d.name)} (${esc(d.section)})</strong>
              <span>Prev ${d.prevAvg}% &rarr; Recent <strong>${d.recentAvg}%</strong> (${d.delta >= 0 ? '+' : ''}${d.delta}%)</span>
            </div>
          `).join('')}
        </div>
      ` : ''}
    </div>
  `;
}


