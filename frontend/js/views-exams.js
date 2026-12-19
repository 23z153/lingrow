/* ==========================================================================
   LinGrow AI — Exam Hall Module (Teacher Builder/Monitor/Analytics + Student Lobby/Runner/Results)
   Uses vanilla JS DOM rendering, Api client, esc(), toast(), and DragonMascot.
   ========================================================================== */
(function (window) {
  'use strict';

  const LETTER = ['A', 'B', 'C', 'D'];
  let _activeCleanups = [];

  function registerCleanup(fn) {
    if (typeof fn === 'function') _activeCleanups.push(fn);
  }

  function cleanupExamHallTimers() {
    while (_activeCleanups.length) {
      const fn = _activeCleanups.pop();
      try { fn(); } catch (_) {}
    }
  }
  window.cleanupExamHallTimers = cleanupExamHallTimers;

  function fmtDuration(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
  }

  function fmtDateTime(dt) {
    if (!dt) return '—';
    const d = new Date(dt);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function toDatetimeLocalValue(dt) {
    if (!dt) return '';
    const d = new Date(dt);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function statusBadge(status) {
    const map = {
      draft: { cls: '', label: 'Draft' },
      scheduled: { cls: 'amber', label: 'Scheduled' },
      live: { cls: 'sprout', label: 'Live Now' },
      closed: { cls: 'coral', label: 'Closed' },
    };
    const cfg = map[status] || { cls: '', label: status || 'Draft' };
    return `<span class="pill ${cfg.cls}">${esc(cfg.label)}</span>`;
  }

  function audienceSummary(audience = {}) {
    const t = audience.targetType || 'all';
    if (t === 'all') return 'All Students';
    const cls = (audience.classIds || []).join(', ');
    const stCount = (audience.studentIds || []).length;
    if (t === 'classes') return cls ? `Classes: ${cls}` : 'Classes';
    if (t === 'students') return `${stCount} student${stCount === 1 ? '' : 's'}`;
    return `${cls ? cls + ' + ' : ''}${stCount} student${stCount === 1 ? '' : 's'}`;
  }

  function confirmDialog({ title, message, confirmLabel = 'Confirm', danger = false }) {
    return new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.className = 'modal-overlay exam-modal-overlay';
      overlay.innerHTML = `
        <div class="modal exam-modal" role="dialog" aria-modal="true" aria-labelledby="ex-modal-title">
          <h3 id="ex-modal-title" style="margin:0 0 8px">${esc(title)}</h3>
          <div style="font-size:14px;color:var(--color-text-muted);line-height:1.5;margin-bottom:20px">${message}</div>
          <div class="row gap-sm" style="justify-content:flex-end">
            <button type="button" class="btn btn-ghost btn-sm" id="ex-dlg-cancel">Cancel</button>
            <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'} btn-sm" id="ex-dlg-ok">${esc(confirmLabel)}</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
      const close = (val) => {
        overlay.remove();
        resolve(val);
      };
      overlay.querySelector('#ex-dlg-cancel').onclick = () => close(false);
      overlay.querySelector('#ex-dlg-ok').onclick = () => close(true);
      overlay.onclick = (e) => {
        if (e.target === overlay) close(false);
      };
    });
  }

  /* ========================================================================
     TEACHER EXAM HALL (`VIEW_RENDERERS['t-exams']`)
  ======================================================================== */

  async function renderTeacherExamHall(mount, initialFilter = 'all') {
    cleanupExamHallTimers();
    let statusFilter = initialFilter;

    async function loadList() {
      mount.innerHTML = `<div class="empty-state">${wave(5)}<div style="margin-top:10px">Loading Exam Hall…</div></div>`;
      try {
        const res = await Api.teacherExams(statusFilter === 'all' ? '' : statusFilter);
        renderList(res.exams || []);
      } catch (err) {
        apiError(err);
      }
    }

    function renderList(exams) {
      mount.innerHTML = `
        <div class="col gap-md exam-shell">
          <div class="exam-hero card row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px">
            <div>
              <div class="eyebrow">EXAM HALL CONTROL CENTER</div>
              <h2 style="margin:4px 0 4px">Scheduled MCQ Assessments</h2>
              <div class="muted" style="font-size:13.5px">Mix Grammar Bank draws &amp; custom MCQs, schedule auto-start, monitor live sessions, and release graded reviews.</div>
            </div>
            <button class="btn btn-primary" id="ex-new-btn">${ICONS.plus} Create New Exam</button>
          </div>

          <div class="row gap-xs exam-filter-bar" role="tablist" aria-label="Filter exams by status">
            ${['all', 'draft', 'scheduled', 'live', 'closed']
              .map(
                (st) => `
              <button type="button" class="btn btn-sm ${statusFilter === st ? 'btn-primary' : 'btn-ghost'}" data-filter="${st}">
                ${st === 'all' ? 'All Exams' : st.charAt(0).toUpperCase() + st.slice(1)}
              </button>
            `
              )
              .join('')}
          </div>

          ${
            exams.length === 0
              ? `<div class="card empty-state" style="padding:36px">
                  <div style="font-size:28px;margin-bottom:8px">📝</div>
                  <div style="font-weight:700;margin-bottom:4px">No ${statusFilter === 'all' ? '' : esc(statusFilter) + ' '}exams found</div>
                  <div class="muted" style="font-size:13px;margin-bottom:14px">Create a structured MCQ exam with bank slots and custom questions.</div>
                  <button class="btn btn-primary btn-sm" id="ex-empty-new-btn">${ICONS.plus} Build First Exam</button>
                </div>`
              : `<div class="exam-grid">
                  ${exams
                    .map(
                      (ex) => `
                    <div class="card exam-card exam-status-${esc(ex.status)}">
                      <div class="row" style="justify-content:space-between;align-items:flex-start;gap:8px">
                        <div style="min-width:0">
                          <div class="row gap-xs" style="margin-bottom:6px;flex-wrap:wrap">
                            ${statusBadge(ex.status)}
                            <span class="pill">${ex.questionCount} Qs</span>
                            <span class="pill">${ex.settings?.durationMinutes || 30}m</span>
                            ${ex.settings?.negativeMarking?.enabled ? `<span class="pill amber">-${ex.settings.negativeMarking.penalty} neg</span>` : ''}
                          </div>
                          <h3 style="margin:0 0 4px;font-size:17px">${esc(ex.title)}</h3>
                          <div class="muted" style="font-size:12.5px">${esc(audienceSummary(ex.audience))}</div>
                        </div>
                      </div>

                      <div class="exam-card-meta">
                        ${
                          ex.status === 'scheduled'
                            ? `<div>Starts: <strong>${esc(fmtDateTime(ex.scheduledStartAt))}</strong></div>`
                            : ex.status === 'live'
                              ? `<div>Ends: <strong>${esc(fmtDateTime(ex.endsAt))}</strong> &middot; ${ex.stats?.inProgressCount || 0} active / ${ex.stats?.submittedCount || 0} submitted</div>`
                              : ex.status === 'closed'
                                ? `<div>Closed: <strong>${esc(fmtDateTime(ex.closedAt))}</strong> &middot; ${ex.stats?.submittedCount || 0} submitted${ex.stats?.avgPercentage != null ? ` (Avg ${ex.stats.avgPercentage}%)` : ''}</div>`
                                : `<div>Results policy: <strong>${esc(ex.resultsPolicy?.mode || 'after_close')}</strong></div>`
                        }
                      </div>

                      <div class="row gap-xs exam-card-actions" style="flex-wrap:wrap">
                        ${
                          ex.status === 'draft' || ex.status === 'scheduled'
                            ? `<button class="btn btn-secondary btn-sm" data-edit="${ex._id}">Edit Builder</button>
                               <button class="btn btn-primary btn-sm" data-start="${ex._id}">Start Now</button>`
                            : ''
                        }
                        ${
                          ex.status === 'live'
                            ? `<button class="btn btn-primary btn-sm" data-monitor="${ex._id}">Live Monitor</button>
                               <button class="btn btn-secondary btn-sm" data-results="${ex._id}">Partial Results</button>`
                            : ''
                        }
                        ${
                          ex.status === 'closed'
                            ? `<button class="btn btn-primary btn-sm" data-results="${ex._id}">Results &amp; Analytics</button>`
                            : ''
                        }
                        ${
                          ex.status === 'scheduled'
                            ? `<button class="btn btn-ghost btn-sm" data-cancel-sched="${ex._id}">Unschedule</button>`
                            : ''
                        }
                        <button class="btn btn-ghost btn-sm" data-dup="${ex._id}">Duplicate</button>
                        ${
                          ex.status === 'draft'
                            ? `<button class="btn btn-ghost btn-sm" style="color:var(--coral)" data-del="${ex._id}">Delete</button>`
                            : ''
                        }
                      </div>
                    </div>
                  `
                    )
                    .join('')}
                </div>`
          }
        </div>
      `;

      $('#ex-new-btn').onclick = () => openTeacherBuilder(mount, null, () => renderTeacherExamHall(mount, statusFilter));
      const emptyBtn = $('#ex-empty-new-btn');
      if (emptyBtn) emptyBtn.onclick = () => openTeacherBuilder(mount, null, () => renderTeacherExamHall(mount, statusFilter));

      mount.querySelectorAll('[data-filter]').forEach((btn) => {
        btn.onclick = () => {
          statusFilter = btn.dataset.filter;
          loadList();
        };
      });
      mount.querySelectorAll('[data-edit]').forEach((btn) => {
        btn.onclick = () => openTeacherBuilder(mount, btn.dataset.edit, () => renderTeacherExamHall(mount, statusFilter));
      });
      mount.querySelectorAll('[data-monitor]').forEach((btn) => {
        btn.onclick = () => openTeacherLiveMonitor(mount, btn.dataset.monitor, () => renderTeacherExamHall(mount, statusFilter));
      });
      mount.querySelectorAll('[data-results]').forEach((btn) => {
        btn.onclick = () => openTeacherResults(mount, btn.dataset.results, () => renderTeacherExamHall(mount, statusFilter));
      });
      mount.querySelectorAll('[data-dup]').forEach((btn) => {
        btn.onclick = async () => {
          try {
            await Api.duplicateExam(btn.dataset.dup);
            toast('Exam duplicated as draft', 'sprout');
            loadList();
          } catch (err) { apiError(err); }
        };
      });
      mount.querySelectorAll('[data-cancel-sched]').forEach((btn) => {
        btn.onclick = async () => {
          try {
            await Api.cancelExamSchedule(btn.dataset.cancelSched);
            toast('Schedule cancelled — returned to draft');
            loadList();
          } catch (err) { apiError(err); }
        };
      });
      mount.querySelectorAll('[data-start]').forEach((btn) => {
        btn.onclick = async () => {
          const ok = await confirmDialog({
            title: 'Start Exam Immediately?',
            message: 'Starting the exam freezes all question slots and opens the live window for assigned students right now.',
            confirmLabel: 'Start Exam Now',
          });
          if (!ok) return;
          try {
            await Api.startExamNow(btn.dataset.start);
            toast('Exam is now LIVE!', 'sprout');
            openTeacherLiveMonitor(mount, btn.dataset.start, () => renderTeacherExamHall(mount, 'live'));
          } catch (err) { apiError(err); }
        };
      });
      mount.querySelectorAll('[data-del]').forEach((btn) => {
        btn.onclick = async () => {
          const ok = await confirmDialog({
            title: 'Delete Draft Exam?',
            message: 'This draft exam and its question slots will be permanently deleted.',
            confirmLabel: 'Delete Draft',
            danger: true,
          });
          if (!ok) return;
          try {
            await Api.deleteExam(btn.dataset.del);
            toast('Draft deleted');
            loadList();
          } catch (err) { apiError(err); }
        };
      });
    }

    await loadList();
  }

  /* ------------------------------------------------------------------------
     TEACHER EXAM BUILDER
  ------------------------------------------------------------------------ */

  async function openTeacherBuilder(mount, examId, onBack) {
    cleanupExamHallTimers();
    mount.innerHTML = `<div class="empty-state">${wave(5)}<div style="margin-top:10px">Loading Exam Builder…</div></div>`;

    let exam = null;
    let topics = [];
    let classesList = ['CSE-A', 'CSE-B', 'CSE-C', 'IT-A', 'IT-B', 'MECHANICAL', 'CIVIL', 'ECE-A', 'ECE-B', 'EEE'];
    let allStudents = [];

    try {
      const [topicsRes, classesRes, studentsRes, detailRes] = await Promise.all([
        Api.examTopics(),
        Api.teacherClasses().catch(() => ({ classes: classesList })),
        Api.teacherStudents({}).catch(() => []),
        examId ? Api.teacherExamDetail(examId) : Promise.resolve(null),
      ]);
      topics = topicsRes?.topics || [];
      if (Array.isArray(classesRes?.classes) && classesRes.classes.length) {
        classesList = classesRes.classes;
      }
      allStudents = Array.isArray(studentsRes) ? studentsRes : studentsRes?.students || [];
      exam = detailRes?.exam || null;
    } catch (err) {
      apiError(err);
      onBack();
      return;
    }

    // Working builder state
    const state = {
      step: 1,
      title: exam?.title || '',
      instructions: exam?.instructions || '',
      targetType: exam?.audience?.targetType || 'all',
      classIds: new Set(exam?.audience?.classIds || []),
      studentIds: new Set((exam?.audience?.studentIds || []).map(String)),
      durationMinutes: exam?.settings?.durationMinutes ?? 30,
      passMark: exam?.settings?.passMark ?? '',
      defaultMarksPerQuestion: exam?.settings?.defaultMarksPerQuestion ?? 1,
      negEnabled: Boolean(exam?.settings?.negativeMarking?.enabled),
      negPenalty: exam?.settings?.negativeMarking?.penalty ?? 0.25,
      shuffleQuestions: Boolean(exam?.settings?.shuffleQuestions),
      shuffleOptions: Boolean(exam?.settings?.shuffleOptions),
      showOneAtATime: exam?.settings?.showOneAtATime !== false,
      lateJoinMode: exam?.settings?.lateJoinPolicy?.mode || 'full_capped',
      lateJoinWindow: exam?.settings?.lateJoinPolicy?.windowMinutes ?? 10,
      captureIntegritySignals: exam?.settings?.captureIntegritySignals !== false,
      showClassAverageToStudents: exam?.settings?.showClassAverageToStudents !== false,
      resultsMode: exam?.resultsPolicy?.mode || 'after_close',
      resultsReleaseAt: toDatetimeLocalValue(exam?.resultsPolicy?.releaseAt),
      scheduledStartAt: toDatetimeLocalValue(exam?.scheduledStartAt),
      slots: (exam?.questions || []).map((q) => ({ ...q })),
    };

    let topicSearch = '';
    let studentSearch = '';

    const STEPS = [
      { id: 1, title: 'Details & Audience' },
      { id: 2, title: 'Timing & Policy' },
      { id: 3, title: 'Questions' },
      { id: 4, title: 'Review & Launch' },
    ];

    function syncInputsFromDom() {
      const titleEl = $('#exb-title');
      if (titleEl) state.title = titleEl.value;
      const instEl = $('#exb-instructions');
      if (instEl) state.instructions = instEl.value;
      const tgtEl = $('#exb-target-type');
      if (tgtEl) {
        state.targetType = tgtEl.value;
        state.classIds = new Set(Array.from(mount.querySelectorAll('.exb-class-cb:checked')).map((c) => c.value));
      }

      const durEl = $('#exb-duration');
      if (durEl) state.durationMinutes = Number(durEl.value) || 30;
      const pmEl = $('#exb-passmark');
      if (pmEl) state.passMark = pmEl.value;
      const dmEl = $('#exb-default-marks');
      if (dmEl) state.defaultMarksPerQuestion = Number(dmEl.value) || 1;
      const oneEl = $('#exb-one-at-a-time');
      if (oneEl) state.showOneAtATime = oneEl.value === 'true';
      const negEnEl = $('#exb-neg-enabled');
      if (negEnEl) state.negEnabled = negEnEl.checked;
      const negPenEl = $('#exb-neg-penalty');
      if (negPenEl) state.negPenalty = Number(negPenEl.value) || 0;
      const shQEl = $('#exb-shuffle-q');
      if (shQEl) state.shuffleQuestions = shQEl.checked;
      const shOEl = $('#exb-shuffle-o');
      if (shOEl) state.shuffleOptions = shOEl.checked;
      const avgEl = $('#exb-show-avg');
      if (avgEl) state.showClassAverageToStudents = avgEl.checked;
      const intEl = $('#exb-integrity');
      if (intEl) state.captureIntegritySignals = intEl.checked;
      const lmEl = $('#exb-late-mode');
      if (lmEl) state.lateJoinMode = lmEl.value;
      const lwEl = $('#exb-late-window');
      if (lwEl) state.lateJoinWindow = Number(lwEl.value) || 10;
      const rmEl = $('#exb-results-mode');
      if (rmEl) state.resultsMode = rmEl.value;
      const rrEl = $('#exb-results-release-at');
      if (rrEl) state.resultsReleaseAt = rrEl.value;

      const schEl = $('#exb-scheduled-start');
      if (schEl) state.scheduledStartAt = schEl.value;
    }

    function validateStep(stepNum) {
      if (stepNum === 1) {
        if (!state.title.trim()) {
          toast('Please enter an exam title before continuing.', 'coral');
          return false;
        }
        if (state.targetType === 'classes' && state.classIds.size === 0) {
          toast('Select at least one target class.', 'coral');
          return false;
        }
        if (state.targetType === 'students' && state.studentIds.size === 0) {
          toast('Select at least one student.', 'coral');
          return false;
        }
      }
      if (stepNum === 2) {
        if (!Number.isFinite(state.durationMinutes) || state.durationMinutes < 1 || state.durationMinutes > 300) {
          toast('Duration must be between 1 and 300 minutes.', 'coral');
          return false;
        }
        if (state.passMark !== '' && (Number(state.passMark) < 0 || Number(state.passMark) > 100)) {
          toast('Pass mark must be between 0 and 100%.', 'coral');
          return false;
        }
        if (state.lateJoinMode === 'strict_window' && (!Number.isFinite(state.lateJoinWindow) || state.lateJoinWindow < 1)) {
          toast('Strict late-join window requires at least 1 minute.', 'coral');
          return false;
        }
        if (state.resultsMode === 'scheduled' && !state.resultsReleaseAt) {
          toast('Choose a date & time for scheduled results release.', 'coral');
          return false;
        }
      }
      return true;
    }

    async function persistExam() {
      syncInputsFromDom();
      if (!state.title.trim()) {
        toast('Exam title is required', 'coral');
        state.step = 1;
        renderBuilder();
        return null;
      }
      const payload = {
        title: state.title.trim(),
        instructions: state.instructions,
        audience: {
          targetType: state.targetType,
          classIds: Array.from(state.classIds),
          studentIds: Array.from(state.studentIds),
        },
        settings: {
          durationMinutes: state.durationMinutes,
          passMark: state.passMark === '' ? null : Number(state.passMark),
          defaultMarksPerQuestion: state.defaultMarksPerQuestion,
          negativeMarking: {
            enabled: state.negEnabled,
            penalty: state.negPenalty,
          },
          shuffleQuestions: state.shuffleQuestions,
          shuffleOptions: state.shuffleOptions,
          showOneAtATime: state.showOneAtATime,
          lateJoinPolicy: {
            mode: state.lateJoinMode,
            windowMinutes: state.lateJoinMode === 'strict_window' ? state.lateJoinWindow : null,
          },
          captureIntegritySignals: state.captureIntegritySignals,
          showClassAverageToStudents: state.showClassAverageToStudents,
        },
        resultsPolicy: {
          mode: state.resultsMode,
          releaseAt: state.resultsMode === 'scheduled' && state.resultsReleaseAt
            ? new Date(state.resultsReleaseAt).toISOString()
            : null,
        },
        questions: state.slots,
      };

      const res = exam
        ? await Api.updateExam(exam._id, payload)
        : await Api.createExam(payload);
      exam = res.exam;
      return exam;
    }

    function renderStepBody() {
      if (state.step === 1) {
        const filteredStudents = allStudents
          .filter((st) => {
            if (!studentSearch.trim()) return true;
            const s = studentSearch.toLowerCase();
            return (
              (st.name || '').toLowerCase().includes(s) ||
              (st.email || '').toLowerCase().includes(s) ||
              (st.batch || '').toLowerCase().includes(s)
            );
          })
          .slice(0, 60);

        return `
          <div class="card col gap-sm exam-wizard-card">
            <div class="eyebrow">STEP 1 OF 4 &middot; EXAM DETAILS &amp; AUDIENCE</div>
            <h3 style="margin:0 0 6px">Basic Information</h3>

            <div>
              <label class="field-label">Exam Title *</label>
              <input class="input" type="text" id="exb-title" value="${esc(state.title)}" placeholder="e.g., Midterm Grammar &amp; Syntax Exam" maxlength="200"  aria-label="Title" />
            </div>

            <div>
              <label class="field-label">Instructions for Students</label>
              <textarea class="input" id="exb-instructions" rows="4" placeholder="Explain exam rules, marking scheme, or allowed materials…" aria-label="Instructions">${esc(state.instructions)}</textarea>
            </div>

            <div>
              <label class="field-label">Target Audience</label>
              <select class="input" id="exb-target-type" aria-label="Target type">
                <option value="all" ${state.targetType === 'all' ? 'selected' : ''}>All Students</option>
                <option value="classes" ${state.targetType === 'classes' ? 'selected' : ''}>Specific Classes</option>
                <option value="students" ${state.targetType === 'students' ? 'selected' : ''}>Selected Students</option>
                <option value="mixed" ${state.targetType === 'mixed' ? 'selected' : ''}>Classes + Extra Students</option>
              </select>
            </div>

            <div id="exb-classes-panel" style="display:${state.targetType === 'classes' || state.targetType === 'mixed' ? 'block' : 'none'}">
              <div class="field-label">Choose Target Classes</div>
              <div class="exam-chip-grid">
                ${classesList
                  .map(
                    (cls) => `
                  <label class="exam-check-chip">
                    <input type="checkbox" class="exb-class-cb" value="${esc(cls)}" ${state.classIds.has(cls) ? 'checked' : ''} />
                    <span>${esc(cls)}</span>
                  </label>
                `
                  )
                  .join('')}
              </div>
            </div>

            <div id="exb-students-panel" style="display:${state.targetType === 'students' || state.targetType === 'mixed' ? 'block' : 'none'}">
              <div class="field-label">Selected Students (${state.studentIds.size})</div>
              <input class="input" type="search" id="exb-student-search" value="${esc(studentSearch)}" placeholder="Search student name, email or class…" style="margin-bottom:8px"  aria-label="Student search" />
              <div class="exam-student-picker">
                ${
                  filteredStudents.length
                    ? filteredStudents
                        .map(
                          (st) => `
                      <label class="exam-student-opt">
                        <input type="checkbox" class="exb-student-cb" value="${esc(st._id)}" ${state.studentIds.has(String(st._id)) ? 'checked' : ''} />
                        <span>${esc(st.name)}</span>
                        <span class="muted" style="font-size:11.5px;margin-left:auto">${esc(st.batch || st.section || '')}</span>
                      </label>
                    `
                        )
                        .join('')
                    : `<div class="muted" style="padding:10px;font-size:13px">No matching students</div>`
                }
              </div>
            </div>
          </div>

          <div class="row exam-wizard-footer">
            <button type="button" class="btn btn-ghost" id="exb-cancel-btn">Cancel</button>
            <div class="spacer"></div>
            <button type="button" class="btn btn-primary" id="exb-next-btn">Next: Timing &amp; Policy →</button>
          </div>
        `;
      }

      if (state.step === 2) {
        return `
          <div class="card col gap-md exam-wizard-card">
            <div>
              <div class="eyebrow">STEP 2 OF 4 &middot; RULES &amp; POLICIES</div>
              <h3 style="margin:2px 0 0">Timing, Marking &amp; Result Release</h3>
            </div>

            <div class="grid grid-2 gap-md">
              <div>
                <label class="field-label">Duration (minutes) *</label>
                <input class="input" type="number" id="exb-duration" min="1" max="300" value="${state.durationMinutes}"  aria-label="Duration" />
              </div>
              <div>
                <label class="field-label">Pass Mark (% optional)</label>
                <input class="input" type="number" id="exb-passmark" min="0" max="100" placeholder="e.g., 50" value="${esc(state.passMark)}"  aria-label="Passmark" />
              </div>
              <div>
                <label class="field-label">Default Marks per Question</label>
                <input class="input" type="number" id="exb-default-marks" min="0.25" step="0.25" value="${state.defaultMarksPerQuestion}"  aria-label="Default marks" />
              </div>
              <div>
                <label class="field-label">Question Display Mode</label>
                <select class="input" id="exb-one-at-a-time" aria-label="One at a time">
                  <option value="true" ${state.showOneAtATime ? 'selected' : ''}>One question at a time</option>
                  <option value="false" ${!state.showOneAtATime ? 'selected' : ''}>Full question list</option>
                </select>
              </div>
            </div>

            <div class="grid grid-2 gap-md">
              <div class="col gap-sm exam-subpanel">
                <div class="eyebrow">MARKING &amp; RANDOMIZATION</div>
                <label class="exam-toggle-row">
                  <input type="checkbox" id="exb-neg-enabled" ${state.negEnabled ? 'checked' : ''} />
                  <span>Enable Negative Marking</span>
                </label>
                <div id="exb-neg-wrap" style="display:${state.negEnabled ? 'block' : 'none'}">
                  <label class="field-label">Penalty subtracted per wrong answer</label>
                  <input class="input" type="number" id="exb-neg-penalty" min="0" step="0.25" value="${state.negPenalty}"  aria-label="Neg penalty" />
                </div>
                <label class="exam-toggle-row">
                  <input type="checkbox" id="exb-shuffle-q" ${state.shuffleQuestions ? 'checked' : ''} />
                  <span>Shuffle question order per student</span>
                </label>
                <label class="exam-toggle-row">
                  <input type="checkbox" id="exb-shuffle-o" ${state.shuffleOptions ? 'checked' : ''} />
                  <span>Shuffle options (A–D) per student</span>
                </label>
                <label class="exam-toggle-row">
                  <input type="checkbox" id="exb-show-avg" ${state.showClassAverageToStudents ? 'checked' : ''} />
                  <span>Show class average in released results</span>
                </label>
                <label class="exam-toggle-row">
                  <input type="checkbox" id="exb-integrity" ${state.captureIntegritySignals ? 'checked' : ''} />
                  <span>Flag tab switches &amp; fullscreen exits (advisory)</span>
                </label>
              </div>

              <div class="col gap-sm exam-subpanel">
                <div class="eyebrow">ACCESS &amp; RESULT RELEASE</div>
                <div>
                  <label class="field-label">Late-Join Policy</label>
                  <select class="input" id="exb-late-mode" aria-label="Late mode">
                    <option value="full_capped" ${state.lateJoinMode === 'full_capped' ? 'selected' : ''}>Full duration capped at exam end</option>
                    <option value="strict_window" ${state.lateJoinMode === 'strict_window' ? 'selected' : ''}>Strict window (block late join after X min)</option>
                  </select>
                </div>
                <div id="exb-late-window-wrap" style="display:${state.lateJoinMode === 'strict_window' ? 'block' : 'none'}">
                  <label class="field-label">Allowed Late-Join Window (minutes)</label>
                  <input class="input" type="number" id="exb-late-window" min="1" value="${state.lateJoinWindow}"  aria-label="Late window" />
                </div>

                <div>
                  <label class="field-label">Results Release Policy</label>
                  <select class="input" id="exb-results-mode" aria-label="Results mode">
                    <option value="immediate" ${state.resultsMode === 'immediate' ? 'selected' : ''}>Immediate (right after student submits)</option>
                    <option value="after_close" ${state.resultsMode === 'after_close' ? 'selected' : ''}>After exam closes (all students together)</option>
                    <option value="scheduled" ${state.resultsMode === 'scheduled' ? 'selected' : ''}>Scheduled date &amp; time</option>
                    <option value="manual" ${state.resultsMode === 'manual' ? 'selected' : ''}>Manual (teacher presses Release)</option>
                  </select>
                </div>
                <div id="exb-results-date-wrap" style="display:${state.resultsMode === 'scheduled' ? 'block' : 'none'}">
                  <label class="field-label">Results Release Date/Time</label>
                  <input class="input" type="datetime-local" id="exb-results-release-at" value="${esc(state.resultsReleaseAt)}"  aria-label="Results release at" />
                </div>
              </div>
            </div>
          </div>

          <div class="row exam-wizard-footer">
            <button type="button" class="btn btn-ghost" id="exb-prev-btn">← Back: Details</button>
            <div class="spacer"></div>
            <button type="button" class="btn btn-ghost" id="exb-save-draft-btn">Save Draft</button>
            <button type="button" class="btn btn-primary" id="exb-next-btn">Next: Build Questions →</button>
          </div>
        `;
      }

      if (state.step === 3) {
        const filteredTopics = topics.filter((t) => {
          if (!topicSearch.trim()) return true;
          const s = topicSearch.toLowerCase();
          return (
            String(t.topicId).includes(s) ||
            (t.title || '').toLowerCase().includes(s) ||
            (t.unit || '').toLowerCase().includes(s)
          );
        });

        return `
          <div class="col gap-md">
            <div class="card col gap-sm">
              <div class="eyebrow">STEP 3 OF 4 &middot; GRAMMAR BANK SLOTS (243 TOPICS)</div>
              <input class="input" type="search" id="exb-topic-search" value="${esc(topicSearch)}" placeholder="Search topic by number or name (e.g., 12, Tense, Conditional)…"  aria-label="Topic search" />
              <div class="exam-bank-row">
                <div style="flex:1;min-width:240px">
                  <label class="field-label">Grammar Topic</label>
                  <select class="input" id="exb-topic-select" aria-label="Topic select">
                    ${filteredTopics
                      .map(
                        (t) =>
                          `<option value="${t.topicId}">Topic ${t.topicId}: ${esc(t.title)} (${t.questionCount} Qs)</option>`
                      )
                      .join('')}
                  </select>
                </div>
                <div style="width:110px">
                  <label class="field-label">Count (N)</label>
                  <input class="input" type="number" id="exb-bank-count" min="1" max="50" value="3"  aria-label="Bank count" />
                </div>
                <div style="width:110px">
                  <label class="field-label">Marks Each</label>
                  <input class="input" type="number" id="exb-bank-marks" min="0" step="0.25" value="${state.defaultMarksPerQuestion}"  aria-label="Bank marks" />
                </div>
                <button type="button" class="btn btn-primary" id="exb-add-bank-btn" style="height:44px">${ICONS.plus} Draw &amp; Add</button>
              </div>
            </div>

            <div class="card row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
              <div>
                <div class="eyebrow">CUSTOM QUESTIONS</div>
                <div class="muted" style="font-size:13px;margin-top:2px">Write your own 4-option MCQ with required answer key and optional explanation.</div>
              </div>
              <button type="button" class="btn btn-primary btn-sm" id="exb-open-custom-modal-btn">${ICONS.plus} Add Custom Question</button>
            </div>

            <div class="card col gap-sm">
              <div class="row" style="justify-content:space-between;align-items:center">
                <div class="eyebrow">QUESTION SLOTS PREVIEW (${state.slots.length})</div>
                <span class="muted" style="font-size:12px">Snapshot freezes when started or scheduled</span>
              </div>

              ${
                state.slots.length === 0
                  ? `<div class="empty-state" style="padding:26px">No question slots yet — draw from a Grammar Topic or add a Custom Question above.</div>`
                  : `<div class="col gap-xs" id="exb-slots-list">
                      ${state.slots
                        .map(
                          (q, idx) => `
                        <div class="exam-slot-card">
                          <div class="row" style="justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;flex-wrap:wrap">
                            <div class="row gap-xs">
                              <span class="mono" style="font-weight:700">#${idx + 1}</span>
                              <span class="pill ${q.sourceType === 'bank' ? 'sprout' : 'amber'}">${
                                q.sourceType === 'bank'
                                  ? `Bank · Topic ${q.topicId}${q.topicTitle ? ': ' + esc(q.topicTitle) : ''}`
                                  : 'Custom Question'
                              }</span>
                            </div>
                            <div class="row gap-xs" style="align-items:center">
                              <label style="font-size:12px" class="muted">Marks</label>
                              <input type="number" class="input exb-slot-marks" data-slot-idx="${idx}" min="0" step="0.25" value="${q.marks ?? 1}" style="width:76px;min-height:34px;padding:4px 8px;font-size:13px"  aria-label="Marks" />
                              ${
                                q.sourceType === 'bank'
                                  ? `<button type="button" class="btn btn-ghost btn-sm" data-reroll="${idx}" title="Draw another question from this topic">${ICONS.refresh} Re-roll</button>`
                                  : `<button type="button" class="btn btn-ghost btn-sm" data-edit-custom="${idx}" title="Edit custom question">${ICONS.edit} Edit</button>`
                              }
                              <button type="button" class="btn btn-ghost btn-sm" data-move-up="${idx}" ${idx === 0 ? 'disabled' : ''} title="Move up">↑</button>
                              <button type="button" class="btn btn-ghost btn-sm" data-move-down="${idx}" ${idx === state.slots.length - 1 ? 'disabled' : ''} title="Move down">↓</button>
                              <button type="button" class="btn btn-ghost btn-sm" style="color:var(--coral)" data-remove-slot="${idx}" title="Remove slot">${ICONS.trash}</button>
                            </div>
                          </div>
                          <div style="font-weight:600;margin-bottom:6px">${esc(q.text)}</div>
                          <div class="exam-slot-options">
                            ${(q.options || [])
                              .map(
                                (opt, oIdx) => `
                              <div class="exam-slot-opt ${oIdx === q.correctIndex ? 'is-correct' : ''}">
                                <strong>${LETTER[oIdx]}.</strong> ${esc(opt)}
                                ${oIdx === q.correctIndex ? '<span class="pill sprout" style="font-size:10px;padding:1px 6px;margin-left:auto">Correct</span>' : ''}
                              </div>
                            `
                              )
                              .join('')}
                          </div>
                          ${q.explanation ? `<div class="muted" style="font-size:12px;margin-top:6px">Note: ${esc(q.explanation)}</div>` : ''}
                        </div>
                      `
                        )
                        .join('')}
                    </div>`
              }
            </div>
          </div>

          <div class="row exam-wizard-footer">
            <button type="button" class="btn btn-ghost" id="exb-prev-btn">← Back: Timing &amp; Policy</button>
            <div class="spacer"></div>
            <button type="button" class="btn btn-ghost" id="exb-save-draft-btn">Save Draft</button>
            <button type="button" class="btn btn-primary" id="exb-next-btn">Next: Review &amp; Launch →</button>
          </div>
        `;
      }

      // Step 4: Review & Launch
      const bankCount = state.slots.filter((q) => q.sourceType === 'bank').length;
      const customCount = state.slots.filter((q) => q.sourceType === 'custom').length;
      const totalMarks = Math.round(state.slots.reduce((sum, q) => sum + (Number(q.marks) || 0), 0) * 100) / 100;
      const audObj = { targetType: state.targetType, classIds: Array.from(state.classIds), studentIds: Array.from(state.studentIds) };

      return `
        <div class="col gap-md">
          <div class="card col gap-md exam-wizard-card">
            <div>
              <div class="eyebrow">STEP 4 OF 4 &middot; FINAL CHECK</div>
              <h3 style="margin:2px 0 0">${esc(state.title || 'Untitled Exam')}</h3>
              ${state.instructions ? `<div class="muted" style="font-size:13.5px;margin-top:6px">${esc(state.instructions)}</div>` : ''}
            </div>

            <div class="exam-kpi-row">
              <div class="exam-subpanel">
                <div class="eyebrow">AUDIENCE</div>
                <div style="font-weight:700;margin-top:4px">${esc(audienceSummary(audObj))}</div>
              </div>
              <div class="exam-subpanel">
                <div class="eyebrow">TIMING &amp; PASS MARK</div>
                <div style="font-weight:700;margin-top:4px">${state.durationMinutes} min &middot; ${state.passMark !== '' ? `${state.passMark}% pass` : 'No pass mark'}</div>
              </div>
              <div class="exam-subpanel">
                <div class="eyebrow">QUESTIONS &amp; MARKS</div>
                <div style="font-weight:700;margin-top:4px">${state.slots.length} Qs (${bankCount} Bank, ${customCount} Custom) &middot; ${totalMarks} Marks</div>
              </div>
              <div class="exam-subpanel">
                <div class="eyebrow">RESULT RELEASE</div>
                <div style="font-weight:700;margin-top:4px">${esc(state.resultsMode.replace('_', ' '))}${state.negEnabled ? ` &middot; -${state.negPenalty} neg` : ''}</div>
              </div>
            </div>

            <div class="exam-subpanel col gap-sm">
              <div class="eyebrow">LAUNCH OPTIONS</div>
              <div class="row gap-sm" style="align-items:flex-end;flex-wrap:wrap">
                <div style="flex:1;min-width:240px">
                  <label class="field-label">Schedule Auto-Start Date &amp; Time</label>
                  <input class="input" type="datetime-local" id="exb-scheduled-start" value="${esc(state.scheduledStartAt)}"  aria-label="Scheduled start" />
                </div>
                <button type="button" class="btn btn-secondary" id="exb-schedule-btn" style="height:44px">Schedule Exam</button>
              </div>
            </div>
          </div>

          <div class="row exam-wizard-footer">
            <button type="button" class="btn btn-ghost" id="exb-prev-btn">← Back: Questions</button>
            <div class="spacer"></div>
            <button type="button" class="btn btn-ghost" id="exb-save-draft-btn">Save as Draft</button>
            <button type="button" class="btn btn-primary" id="exb-start-now-btn">Start Exam Now</button>
          </div>
        </div>
      `;
    }

    function renderBuilder() {
      const totalMarks = Math.round(state.slots.reduce((sum, q) => sum + (Number(q.marks) || 0), 0) * 100) / 100;

      mount.innerHTML = `
        <div class="col gap-md exam-shell exam-wizard-shell">
          <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:10px">
            <div class="row gap-sm">
              <button type="button" class="btn btn-ghost btn-sm" id="exb-back-btn">⬅️ Back to Exam Hall</button>
              <h2 style="margin:0">${exam ? 'Edit Exam' : 'Create New Exam'}</h2>
              ${exam ? statusBadge(exam.status) : '<span class="pill">New Draft</span>'}
            </div>
            <div class="row gap-xs" style="flex-wrap:wrap">
              <span class="pill">${state.slots.length} Questions</span>
              <span class="pill amber">${totalMarks} Total Marks</span>
            </div>
          </div>

          <div class="exam-stepper" role="tablist" aria-label="Exam builder steps">
            ${STEPS.map((st) => {
              const cls = st.id === state.step ? 'is-active' : st.id < state.step ? 'is-done' : '';
              return `
                <button type="button" class="exam-step-btn ${cls}" data-step="${st.id}">
                  <span class="exam-step-num">${st.id < state.step ? '✓' : st.id}</span>
                  <span>${esc(st.title)}</span>
                </button>
              `;
            }).join('')}
          </div>

          ${renderStepBody()}
        </div>
      `;

      $('#exb-back-btn').onclick = onBack;
      const cancelBtn = $('#exb-cancel-btn');
      if (cancelBtn) cancelBtn.onclick = onBack;

      mount.querySelectorAll('.exam-step-btn').forEach((btn) => {
        btn.onclick = () => {
          const targetStep = Number(btn.dataset.step);
          syncInputsFromDom();
          if (targetStep > state.step && !validateStep(state.step)) return;
          state.step = targetStep;
          renderBuilder();
        };
      });

      const prevBtn = $('#exb-prev-btn');
      if (prevBtn) {
        prevBtn.onclick = () => {
          syncInputsFromDom();
          if (state.step > 1) {
            state.step -= 1;
            renderBuilder();
          }
        };
      }

      const nextBtn = $('#exb-next-btn');
      if (nextBtn) {
        nextBtn.onclick = () => {
          syncInputsFromDom();
          if (!validateStep(state.step)) return;
          if (state.step < 4) {
            state.step += 1;
            renderBuilder();
          }
        };
      }

      // Step 1 listeners
      const tgtSel = $('#exb-target-type');
      if (tgtSel) {
        tgtSel.onchange = (e) => {
          syncInputsFromDom();
          state.targetType = e.target.value;
          $('#exb-classes-panel').style.display = state.targetType === 'classes' || state.targetType === 'mixed' ? 'block' : 'none';
          $('#exb-students-panel').style.display = state.targetType === 'students' || state.targetType === 'mixed' ? 'block' : 'none';
        };
      }

      const stSearchEl = $('#exb-student-search');
      if (stSearchEl) {
        stSearchEl.oninput = (e) => {
          syncInputsFromDom();
          studentSearch = e.target.value;
          renderBuilder();
          const newEl = $('#exb-student-search');
          if (newEl) { newEl.focus(); newEl.setSelectionRange(newEl.value.length, newEl.value.length); }
        };
      }
      mount.querySelectorAll('.exb-student-cb').forEach((cb) => {
        cb.onchange = () => {
          if (cb.checked) state.studentIds.add(cb.value);
          else state.studentIds.delete(cb.value);
        };
      });

      // Step 2 listeners
      const negEn = $('#exb-neg-enabled');
      if (negEn) negEn.onchange = (e) => { $('#exb-neg-wrap').style.display = e.target.checked ? 'block' : 'none'; };
      const lateMode = $('#exb-late-mode');
      if (lateMode) lateMode.onchange = (e) => { $('#exb-late-window-wrap').style.display = e.target.value === 'strict_window' ? 'block' : 'none'; };
      const resMode = $('#exb-results-mode');
      if (resMode) resMode.onchange = (e) => { $('#exb-results-date-wrap').style.display = e.target.value === 'scheduled' ? 'block' : 'none'; };

      // Step 3 listeners
      const topicSearchEl = $('#exb-topic-search');
      if (topicSearchEl) {
        topicSearchEl.oninput = (e) => {
          syncInputsFromDom();
          topicSearch = e.target.value;
          renderBuilder();
          const el = $('#exb-topic-search');
          if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
        };
      }

      const addBankBtn = $('#exb-add-bank-btn');
      if (addBankBtn) {
        addBankBtn.onclick = async () => {
          syncInputsFromDom();
          const topicId = Number($('#exb-topic-select').value);
          const count = Number($('#exb-bank-count').value) || 1;
          const marks = Number($('#exb-bank-marks').value);
          if (!topicId) return toast('Choose a topic first', 'coral');
          try {
            const excludeQuestionIds = state.slots
              .filter((q) => q.sourceType === 'bank' && q.sourceQuestionId)
              .map((q) => q.sourceQuestionId);
            const excludeTexts = state.slots
              .filter((q) => q.sourceType === 'bank')
              .map((q) => q.text);
            const res = await Api.examDrawPreview({
              topicId,
              count,
              excludeQuestionIds,
              excludeTexts,
              marks: Number.isFinite(marks) ? marks : state.defaultMarksPerQuestion,
            });
            state.slots.push(...(res.questions || []));
            toast(`Added ${res.questions?.length || 0} bank question(s)`, 'sprout');
            renderBuilder();
          } catch (err) { apiError(err); }
        };
      }

      function openCustomQuestionModal(editIndex = null) {
        const existing = editIndex !== null ? state.slots[editIndex] : null;
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay exam-modal-overlay';
        overlay.innerHTML = `
          <div class="modal exam-modal exam-modal-lg" role="dialog" aria-modal="true" aria-labelledby="exb-cq-modal-title">
            <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:14px">
              <div>
                <div class="eyebrow">CUSTOM QUESTION</div>
                <h3 id="exb-cq-modal-title" style="margin:2px 0 0">${existing ? 'Edit Custom Question' : 'Create Custom Question'}</h3>
              </div>
              <button type="button" class="icon-btn" id="exb-cq-close-x" aria-label="Close modal">${ICONS.x}</button>
            </div>

            <form id="exb-custom-modal-form" class="col gap-sm">
              <div>
                <label class="field-label">Question Text *</label>
                <textarea class="input" id="exb-cq-text" rows="3" placeholder="Enter MCQ prompt…" aria-label="Cq text">${esc(existing?.text || '')}</textarea>
              </div>

              <div class="grid grid-2 gap-sm">
                <div>
                  <label class="field-label">Option A *</label>
                  <input class="input" type="text" id="exb-cq-opt0" value="${esc(existing?.options?.[0] || '')}" placeholder="Option A"  aria-label="Cq opt0" />
                </div>
                <div>
                  <label class="field-label">Option B *</label>
                  <input class="input" type="text" id="exb-cq-opt1" value="${esc(existing?.options?.[1] || '')}" placeholder="Option B"  aria-label="Cq opt1" />
                </div>
                <div>
                  <label class="field-label">Option C *</label>
                  <input class="input" type="text" id="exb-cq-opt2" value="${esc(existing?.options?.[2] || '')}" placeholder="Option C"  aria-label="Cq opt2" />
                </div>
                <div>
                  <label class="field-label">Option D *</label>
                  <input class="input" type="text" id="exb-cq-opt3" value="${esc(existing?.options?.[3] || '')}" placeholder="Option D"  aria-label="Cq opt3" />
                </div>
              </div>

              <div class="grid grid-2 gap-sm">
                <div>
                  <label class="field-label">Correct Answer (Required) *</label>
                  <select class="input" id="exb-cq-correct" aria-label="Cq correct">
                    <option value="">-- Select Correct Option --</option>
                    <option value="0" ${existing?.correctIndex === 0 ? 'selected' : ''}>Option A</option>
                    <option value="1" ${existing?.correctIndex === 1 ? 'selected' : ''}>Option B</option>
                    <option value="2" ${existing?.correctIndex === 2 ? 'selected' : ''}>Option C</option>
                    <option value="3" ${existing?.correctIndex === 3 ? 'selected' : ''}>Option D</option>
                  </select>
                </div>
                <div>
                  <label class="field-label">Marks</label>
                  <input class="input" type="number" id="exb-cq-marks" min="0" step="0.25" value="${existing ? existing.marks : state.defaultMarksPerQuestion}"  aria-label="Cq marks" />
                </div>
              </div>

              <div>
                <label class="field-label">Explanation (Optional — shown after results release)</label>
                <input class="input" type="text" id="exb-cq-exp" value="${esc(existing?.explanation || '')}" placeholder="Why is this option correct?"  aria-label="Cq exp" />
              </div>

              <div class="row gap-sm" style="justify-content:flex-end;margin-top:8px">
                <button type="button" class="btn btn-ghost btn-sm" id="exb-cq-cancel">Cancel</button>
                <button type="submit" class="btn btn-primary btn-sm">${existing ? 'Save Changes' : 'Add Question to Exam'}</button>
              </div>
            </form>
          </div>
        `;

        function closeModal() {
          window.removeEventListener('keydown', onEsc);
          overlay.remove();
        }
        function onEsc(ev) {
          if (ev.key === 'Escape') closeModal();
        }

        document.body.appendChild(overlay);
        window.addEventListener('keydown', onEsc);
        overlay.querySelector('#exb-cq-close-x').onclick = closeModal;
        overlay.querySelector('#exb-cq-cancel').onclick = closeModal;
        overlay.onclick = (ev) => {
          if (ev.target === overlay) closeModal();
        };

        const textEl = overlay.querySelector('#exb-cq-text');
        if (textEl) textEl.focus();

        overlay.querySelector('#exb-custom-modal-form').onsubmit = (ev) => {
          ev.preventDefault();
          const text = overlay.querySelector('#exb-cq-text').value.trim();
          const options = [0, 1, 2, 3].map((i) => overlay.querySelector(`#exb-cq-opt${i}`).value.trim());
          const rawCorrect = overlay.querySelector('#exb-cq-correct').value;
          const marks = Number(overlay.querySelector('#exb-cq-marks').value);
          const explanation = overlay.querySelector('#exb-cq-exp').value.trim();

          if (!text) return toast('Question text is required', 'coral');
          if (options.some((o) => !o)) return toast('All 4 options (A–D) are required', 'coral');
          if (rawCorrect === '') return toast('You must select the correct answer (A–D)', 'coral');

          const newSlot = {
            slotId: existing?.slotId || ('custom_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)),
            sourceType: 'custom',
            text,
            options,
            correctIndex: Number(rawCorrect),
            explanation,
            marks: Number.isFinite(marks) ? marks : state.defaultMarksPerQuestion,
          };

          if (existing) {
            state.slots[editIndex] = newSlot;
            toast('Custom question updated', 'sprout');
          } else {
            state.slots.push(newSlot);
            toast('Custom question added', 'sprout');
          }
          closeModal();
          renderBuilder();
        };
      }

      const openCustomBtn = $('#exb-open-custom-modal-btn');
      if (openCustomBtn) {
        openCustomBtn.onclick = () => {
          syncInputsFromDom();
          openCustomQuestionModal(null);
        };
      }

      mount.querySelectorAll('[data-edit-custom]').forEach((btn) => {
        btn.onclick = () => {
          syncInputsFromDom();
          openCustomQuestionModal(Number(btn.dataset.editCustom));
        };
      });

      mount.querySelectorAll('.exb-slot-marks').forEach((inp) => {
        inp.onchange = () => {
          const i = Number(inp.dataset.slotIdx);
          const val = Number(inp.value);
          if (state.slots[i] && Number.isFinite(val) && val >= 0) {
            state.slots[i].marks = val;
          }
        };
      });

      mount.querySelectorAll('[data-reroll]').forEach((btn) => {
        btn.onclick = async () => {
          syncInputsFromDom();
          const i = Number(btn.dataset.reroll);
          const slot = state.slots[i];
          if (!slot) return;
          try {
            if (exam && exam._id && exam.questions?.some((q) => q.slotId === slot.slotId)) {
              const res = await Api.rerollExamSlot(exam._id, slot.slotId);
              state.slots[i] = res.slot;
            } else {
              const excludeQuestionIds = state.slots
                .filter((q) => q.sourceType === 'bank' && q.sourceQuestionId)
                .map((q) => q.sourceQuestionId);
              const excludeTexts = state.slots.map((q) => q.text);
              const res = await Api.examDrawPreview({
                topicId: slot.topicId,
                count: 1,
                excludeQuestionIds,
                excludeTexts,
                marks: slot.marks,
              });
              if (res.questions?.[0]) {
                state.slots[i] = { ...res.questions[0], slotId: slot.slotId };
              }
            }
            toast('Re-rolled bank question');
            renderBuilder();
          } catch (err) { apiError(err); }
        };
      });

      mount.querySelectorAll('[data-move-up]').forEach((btn) => {
        btn.onclick = () => {
          syncInputsFromDom();
          const i = Number(btn.dataset.moveUp);
          if (i > 0) {
            [state.slots[i - 1], state.slots[i]] = [state.slots[i], state.slots[i - 1]];
            renderBuilder();
          }
        };
      });
      mount.querySelectorAll('[data-move-down]').forEach((btn) => {
        btn.onclick = () => {
          syncInputsFromDom();
          const i = Number(btn.dataset.moveDown);
          if (i < state.slots.length - 1) {
            [state.slots[i + 1], state.slots[i]] = [state.slots[i], state.slots[i + 1]];
            renderBuilder();
          }
        };
      });
      mount.querySelectorAll('[data-remove-slot]').forEach((btn) => {
        btn.onclick = () => {
          syncInputsFromDom();
          const i = Number(btn.dataset.removeSlot);
          state.slots.splice(i, 1);
          renderBuilder();
        };
      });

      const saveDraftBtn = $('#exb-save-draft-btn');
      if (saveDraftBtn) {
        saveDraftBtn.onclick = async () => {
          try {
            const saved = await persistExam();
            if (!saved) return;
            toast('Draft saved', 'sprout');
            onBack();
          } catch (err) { apiError(err); }
        };
      }

      const schedBtn = $('#exb-schedule-btn');
      if (schedBtn) {
        schedBtn.onclick = async () => {
          syncInputsFromDom();
          if (!state.scheduledStartAt) return toast('Pick a start date/time to schedule', 'coral');
          if (state.slots.length === 0) return toast('Add at least 1 question on Step 3 first', 'coral');
          try {
            const saved = await persistExam();
            if (!saved) return;
            await Api.scheduleExam(saved._id, new Date(state.scheduledStartAt).toISOString());
            toast('Exam scheduled! It will auto-start at the chosen time.', 'sprout');
            onBack();
          } catch (err) { apiError(err); }
        };
      }

      const startNowBtn = $('#exb-start-now-btn');
      if (startNowBtn) {
        startNowBtn.onclick = async () => {
          syncInputsFromDom();
          if (state.slots.length === 0) return toast('Add at least 1 question on Step 3 first', 'coral');
          const ok = await confirmDialog({
            title: 'Start Exam Now?',
            message: 'This freezes the final question set and opens the exam immediately for assigned students.',
            confirmLabel: 'Start Exam Now',
          });
          if (!ok) return;
          try {
            const saved = await persistExam();
            if (!saved) return;
            await Api.startExamNow(saved._id);
            toast('Exam is LIVE!', 'sprout');
            openTeacherLiveMonitor(mount, saved._id, onBack);
          } catch (err) { apiError(err); }
        };
      }
    }

    renderBuilder();
  }

  /* ------------------------------------------------------------------------
     TEACHER LIVE MONITOR
  ------------------------------------------------------------------------ */

  async function openTeacherLiveMonitor(mount, examId, onBack) {
    cleanupExamHallTimers();
    let pollId = null;
    let clockId = null;
    let offsetMs = 0;
    let latest = null;

    function stopTimers() {
      if (pollId) clearInterval(pollId);
      if (clockId) clearInterval(clockId);
      pollId = null;
      clockId = null;
    }
    registerCleanup(stopTimers);

    async function refresh() {
      try {
        const data = await Api.examLiveMonitor(examId);
        latest = data;
        offsetMs = new Date(data.serverNow).getTime() - Date.now();
        draw();
        if (data.status === 'closed') {
          stopTimers();
        }
      } catch (err) {
        stopTimers();
        apiError(err);
      }
    }

    function draw() {
      if (!latest) return;
      const d = latest;
      mount.innerHTML = `
        <div class="col gap-md exam-shell">
          <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:10px">
            <div class="row gap-sm">
              <button class="btn btn-ghost btn-sm" id="exm-back-btn">⬅️ Back to Exam Hall</button>
              <h2 style="margin:0">${esc(d.title)}</h2>
              ${statusBadge(d.status)}
            </div>
            <div class="row gap-xs" style="flex-wrap:wrap">
              ${
                d.status === 'live'
                  ? `<button class="btn btn-secondary btn-sm" id="exm-ext-5">+5m</button>
                     <button class="btn btn-secondary btn-sm" id="exm-ext-10">+10m</button>
                     <button class="btn btn-danger btn-sm" id="exm-close-btn">Close Exam Early</button>`
                  : `<button class="btn btn-primary btn-sm" id="exm-view-res-btn">Open Results &amp; Analytics</button>`
              }
            </div>
          </div>

          <div class="exam-kpi-row">
            <div class="card exam-kpi">
              <div class="eyebrow">COUNTDOWN</div>
              <div class="exam-kpi-val mono" id="exm-countdown">${d.status === 'live' ? fmtDuration(d.remainingSeconds) : '00:00'}</div>
              <div class="muted" style="font-size:12px">Ends ${esc(fmtDateTime(d.endsAt))}</div>
            </div>
            <div class="card exam-kpi">
              <div class="eyebrow">JOINED</div>
              <div class="exam-kpi-val mono">${d.counts.joined} / ${d.counts.eligible}</div>
              <div class="muted" style="font-size:12px">${d.counts.notJoined} waiting/absent</div>
            </div>
            <div class="card exam-kpi">
              <div class="eyebrow">IN PROGRESS</div>
              <div class="exam-kpi-val mono" style="color:var(--amber)">${d.counts.inProgress}</div>
              <div class="muted" style="font-size:12px">Active right now</div>
            </div>
            <div class="card exam-kpi">
              <div class="eyebrow">SUBMITTED</div>
              <div class="exam-kpi-val mono" style="color:var(--emerald)">${d.counts.submitted}</div>
              <div class="muted" style="font-size:12px">Auto/manual finalized</div>
            </div>
          </div>

          <div class="card">
            <div class="section-title" style="margin-bottom:12px">Live Student Status Roster</div>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Class</th>
                    <th>State</th>
                    <th>Answered</th>
                    <th>Flagged</th>
                    <th>Integrity Signals</th>
                  </tr>
                </thead>
                <tbody>
                  ${
                    d.roster.length === 0
                      ? `<tr><td colspan="6" class="muted" style="text-align:center;padding:18px">No eligible students found for this audience.</td></tr>`
                      : d.roster
                          .map((r) => {
                            const statePill =
                              r.state === 'submitted'
                                ? '<span class="pill sprout">Submitted</span>'
                                : r.state === 'in_progress'
                                  ? '<span class="pill amber">In Progress</span>'
                                  : '<span class="pill">Not Joined</span>';
                            return `
                              <tr>
                                <td><strong>${esc(r.name)}</strong><div class="muted" style="font-size:11.5px">${esc(r.email)}</div></td>
                                <td>${esc(r.batch || r.section || '—')}</td>
                                <td>${statePill}</td>
                                <td class="mono">${r.state === 'not_joined' ? '—' : `${r.answeredCount}/${d.totalQuestions}`}</td>
                                <td class="mono">${r.state === 'not_joined' ? '—' : r.flaggedCount}</td>
                                <td class="mono" style="font-size:12px">
                                  ${
                                    r.tabBlurCount > 0 || r.fullscreenExitCount > 0
                                      ? `<span class="pill amber">${r.tabBlurCount} tab &middot; ${r.fullscreenExitCount} fs</span>`
                                      : '<span class="muted">0</span>'
                                  }
                                </td>
                              </tr>
                            `;
                          })
                          .join('')
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;

      $('#exm-back-btn').onclick = () => {
        stopTimers();
        onBack();
      };
      const ext5 = $('#exm-ext-5');
      if (ext5) ext5.onclick = () => handleExtend(5);
      const ext10 = $('#exm-ext-10');
      if (ext10) ext10.onclick = () => handleExtend(10);

      const closeBtn = $('#exm-close-btn');
      if (closeBtn) {
        closeBtn.onclick = async () => {
          const ok = await confirmDialog({
            title: 'Close Exam Early?',
            message: 'All active attempts will be auto-submitted and graded immediately.',
            confirmLabel: 'Close Exam Now',
            danger: true,
          });
          if (!ok) return;
          try {
            await Api.closeExam(examId);
            toast('Exam closed and active attempts finalized', 'sprout');
            stopTimers();
            openTeacherResults(mount, examId, onBack);
          } catch (err) { apiError(err); }
        };
      }

      const viewResBtn = $('#exm-view-res-btn');
      if (viewResBtn) {
        viewResBtn.onclick = () => {
          stopTimers();
          openTeacherResults(mount, examId, onBack);
        };
      }
    }

    async function handleExtend(mins) {
      try {
        await Api.extendExam(examId, mins);
        toast(`Extended exam by +${mins} minutes`, 'sprout');
        await refresh();
      } catch (err) { apiError(err); }
    }

    mount.innerHTML = `<div class="empty-state">${wave(5)}<div style="margin-top:10px">Connecting to Live Monitor…</div></div>`;
    await refresh();
    pollId = setInterval(refresh, 3000);
    clockId = setInterval(() => {
      if (!latest || latest.status !== 'live' || !latest.endsAt) return;
      const el = $('#exm-countdown');
      if (!el) return;
      const serverNowApprox = Date.now() + offsetMs;
      const rem = Math.max(0, Math.ceil((new Date(latest.endsAt).getTime() - serverNowApprox) / 1000));
      el.textContent = fmtDuration(rem);
    }, 1000);
  }

  /* ------------------------------------------------------------------------
     TEACHER RESULTS & ANALYTICS
  ------------------------------------------------------------------------ */

  async function openTeacherResults(mount, examId, onBack) {
    cleanupExamHallTimers();
    mount.innerHTML = `<div class="empty-state">${wave(5)}<div style="margin-top:10px">Loading Results &amp; Analytics…</div></div>`;

    let data;
    try {
      data = await Api.examResults(examId);
    } catch (err) {
      apiError(err);
      onBack();
      return;
    }

    const { exam, summary, rankedAttempts, distribution, questionAnalytics, nonSubmitters } = data;
    const isReleased =
      !exam.resultsManuallyHidden &&
      (Boolean(exam.resultsReleasedAt) ||
        exam.resultsPolicy?.mode === 'immediate' ||
        (exam.resultsPolicy?.mode === 'after_close' && exam.status === 'closed'));
    const maxDist = Math.max(1, ...distribution.map((d) => d.count));

    mount.innerHTML = `
      <div class="col gap-md exam-shell">
        <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:10px">
          <div class="row gap-sm">
            <button class="btn btn-ghost btn-sm" id="exr-back-btn">⬅️ Back to Exam Hall</button>
            <h2 style="margin:0">${esc(exam.title)} — Results</h2>
            ${statusBadge(exam.status)}
            <span class="pill ${isReleased ? 'sprout' : 'amber'}">${isReleased ? 'Results Visible to Students' : 'Results Hidden'}</span>
          </div>
          <div class="row gap-xs" style="flex-wrap:wrap">
            ${
              isReleased
                ? `<button class="btn btn-secondary btn-sm" id="exr-unrelease-btn">Hide Results Again</button>`
                : `<button class="btn btn-primary btn-sm" id="exr-release-btn">Release Results Now</button>`
            }
            <button class="btn btn-secondary btn-sm" id="exr-csv-btn">⬇ Export CSV</button>
          </div>
        </div>

        <div class="exam-kpi-row">
          <div class="card exam-kpi">
            <div class="eyebrow">SUBMISSIONS</div>
            <div class="exam-kpi-val mono">${summary.submittedCount} / ${summary.totalEligible}</div>
            <div class="muted" style="font-size:12px">${summary.inProgressCount} in progress</div>
          </div>
          <div class="card exam-kpi">
            <div class="eyebrow">AVERAGE</div>
            <div class="exam-kpi-val mono">${summary.avgPercentage}%</div>
            <div class="muted" style="font-size:12px">Avg raw marks: ${summary.avgScore}</div>
          </div>
          <div class="card exam-kpi">
            <div class="eyebrow">HIGHEST / LOWEST</div>
            <div class="exam-kpi-val mono">${summary.highestPercentage}% / ${summary.lowestPercentage}%</div>
            <div class="muted" style="font-size:12px">Across submitted attempts</div>
          </div>
          <div class="card exam-kpi">
            <div class="eyebrow">PASS RATE</div>
            <div class="exam-kpi-val mono">${summary.passRate !== null ? summary.passRate + '%' : 'N/A'}</div>
            <div class="muted" style="font-size:12px">${exam.settings?.passMark != null ? `Pass mark: ${exam.settings.passMark}%` : 'No pass mark set'}</div>
          </div>
        </div>

        <div class="grid grid-2" style="align-items:start">
          <div class="card col gap-sm">
            <div class="eyebrow">SCORE DISTRIBUTION</div>
            <div class="exam-dist-chart">
              ${distribution
                .map((b) => {
                  const pctWidth = Math.round((b.count / maxDist) * 100);
                  return `
                    <div class="exam-dist-row">
                      <span class="mono" style="width:62px;font-size:12px">${esc(b.label)}</span>
                      <div class="exam-dist-track">
                        <div class="exam-dist-fill" style="width:${pctWidth}%"></div>
                      </div>
                      <span class="mono" style="width:28px;text-align:right;font-size:12px">${b.count}</span>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>

          <div class="card col gap-sm">
            <div class="eyebrow">NON-SUBMITTERS (${nonSubmitters.length})</div>
            ${
              nonSubmitters.length === 0
                ? `<div class="muted" style="font-size:13px">Every assigned student submitted!</div>`
                : `<div class="exam-nonsub-list">
                    ${nonSubmitters
                      .map(
                        (ns) => `
                      <div class="row" style="justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--color-border)">
                        <div>
                          <strong style="font-size:13px">${esc(ns.name)}</strong>
                          <span class="muted" style="font-size:12px;margin-left:6px">${esc(ns.batch || ns.section || '')}</span>
                        </div>
                        <span class="pill ${ns.state === 'in_progress' ? 'amber' : ''}">${ns.state === 'in_progress' ? 'In Progress' : 'Not Started'}</span>
                      </div>
                    `
                      )
                      .join('')}
                  </div>`
            }
          </div>
        </div>

        <div class="card col gap-sm">
          <div class="eyebrow">RANKED STUDENT RESULTS</div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Student</th>
                  <th>Class</th>
                  <th>Score</th>
                  <th>Percentage</th>
                  <th>Time</th>
                  <th>Flags</th>
                </tr>
              </thead>
              <tbody>
                ${
                  rankedAttempts.length === 0
                    ? `<tr><td colspan="7" class="muted" style="text-align:center;padding:18px">No submissions yet.</td></tr>`
                    : rankedAttempts
                        .map(
                          (r) => `
                      <tr>
                        <td class="mono">#${r.rank}</td>
                        <td><strong>${esc(r.student?.name || 'Student')}</strong><div class="muted" style="font-size:11.5px">${esc(r.student?.email || '')}</div></td>
                        <td>${esc(r.student?.batch || r.student?.section || '—')}</td>
                        <td class="mono">${r.score} / ${r.maxScore}</td>
                        <td>
                          <span class="pill ${r.passed === true ? 'sprout' : r.passed === false ? 'coral' : ''}">${r.percentage}%</span>
                          ${r.autoSubmitted ? '<span class="muted" style="font-size:11px;margin-left:4px">(auto)</span>' : ''}
                        </td>
                        <td class="mono">${fmtDuration(r.timeTakenSeconds)}</td>
                        <td class="mono" style="font-size:12px">${r.integrityEvents.tabBlurCount} tab / ${r.integrityEvents.fullscreenExitCount} fs</td>
                      </tr>
                    `
                        )
                        .join('')
                }
              </tbody>
            </table>
          </div>
        </div>

        <div class="card col gap-sm">
          <div class="eyebrow">PER-QUESTION ANALYTICS</div>
          <div class="col gap-sm">
            ${questionAnalytics
              .map(
                (qa) => `
              <div class="exam-qa-item">
                <div class="row" style="justify-content:space-between;gap:10px;flex-wrap:wrap">
                  <div style="font-weight:600;flex:1">Q${qa.questionIndex + 1}. ${esc(qa.text)}</div>
                  <span class="pill ${qa.correctPercent >= 70 ? 'sprout' : qa.correctPercent >= 40 ? 'amber' : 'coral'}">${qa.correctPercent}% right (${qa.correctCount}/${qa.totalSubmissions})</span>
                </div>
                <div class="muted" style="font-size:12.5px;margin-top:4px">
                  Correct: <strong>${LETTER[qa.correctIndex]}. ${esc(qa.options[qa.correctIndex])}</strong>
                  ${
                    qa.mostChosenWrongCount > 0
                      ? ` &middot; Most-chosen wrong: <strong style="color:var(--coral)">${LETTER[qa.mostChosenWrongIndex]}. ${esc(qa.mostChosenWrongOption)} (${qa.mostChosenWrongCount})</strong>`
                      : ''
                  }
                </div>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      </div>
    `;

    $('#exr-back-btn').onclick = onBack;
    $('#exr-csv-btn').onclick = async () => {
      try {
        await Api.downloadExamCsv(examId, `${exam.title.replace(/[^a-z0-9]+/gi, '_')}_results.csv`);
        toast('CSV downloaded', 'sprout');
      } catch (err) { apiError(err); }
    };
    const relBtn = $('#exr-release-btn');
    if (relBtn) {
      relBtn.onclick = async () => {
        try {
          await Api.releaseExamResults(examId);
          toast('Results released to students!', 'sprout');
          openTeacherResults(mount, examId, onBack);
        } catch (err) { apiError(err); }
      };
    }
    const unrelBtn = $('#exr-unrelease-btn');
    if (unrelBtn) {
      unrelBtn.onclick = async () => {
        try {
          await Api.unreleaseExamResults(examId);
          toast('Results hidden from students');
          openTeacherResults(mount, examId, onBack);
        } catch (err) { apiError(err); }
      };
    }
  }

  /* ========================================================================
     STUDENT EXAM HALL (`VIEW_RENDERERS['exams']`)
  ======================================================================== */

  async function renderStudentExamHall(mount) {
    cleanupExamHallTimers();
    mount.innerHTML = `<div class="empty-state">${wave(5)}<div style="margin-top:10px">Opening Exam Hall…</div></div>`;

    let data;
    try {
      data = await Api.myExams();
    } catch (err) {
      apiError(err);
      return;
    }

    const offsetMs = new Date(data.serverNow).getTime() - Date.now();
    const exams = data.exams || [];

    const liveExams = exams.filter((e) => e.status === 'live' && e.attempt?.status !== 'submitted');
    const upcomingExams = exams.filter((e) => e.status === 'scheduled');
    const completedExams = exams.filter((e) => e.status === 'closed' || e.attempt?.status === 'submitted');

    let activeTab = liveExams.length > 0 ? 'live' : upcomingExams.length > 0 ? 'upcoming' : completedExams.length > 0 ? 'completed' : 'live';

    function renderTabPanel() {
      const panel = $('#ex-stu-tab-panel');
      if (!panel) return;

      if (activeTab === 'live') {
        panel.innerHTML = liveExams.length === 0
          ? `<div class="card empty-state" style="padding:32px">
              <div style="font-size:26px;margin-bottom:6px">🟢</div>
              <div style="font-weight:700;margin-bottom:4px">No Live Exams Right Now</div>
              <div class="muted" style="font-size:13px">Switch to Upcoming to check scheduled exams or enter a waiting lobby.</div>
            </div>`
          : `<div class="exam-grid">
              ${liveExams
                .map((ex) => {
                  const inProg = ex.attempt?.status === 'in_progress';
                  return `
                    <div class="card exam-card exam-status-live">
                      <div class="row gap-xs" style="margin-bottom:6px">
                        <span class="pill sprout">● LIVE NOW</span>
                        <span class="pill">${ex.questionCount} Qs</span>
                        <span class="pill">${ex.settings?.durationMinutes}m</span>
                      </div>
                      <h3 style="margin:0 0 6px">${esc(ex.title)}</h3>
                      <div class="muted" style="font-size:12.5px">Window closes: <strong>${esc(fmtDateTime(ex.endsAt))}</strong></div>
                      ${ex.instructions ? `<div class="muted" style="font-size:12.5px;margin-top:6px">${esc(ex.instructions.slice(0, 120))}</div>` : ''}
                      <div class="row" style="margin-top:12px">
                        <button class="btn btn-primary btn-sm" data-enter-exam="${ex._id}">
                          ${inProg ? 'Resume Exam' : 'Enter Exam'} ${ICONS.arrowRight}
                        </button>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>`;
      } else if (activeTab === 'upcoming') {
        panel.innerHTML = upcomingExams.length === 0
          ? `<div class="card empty-state" style="padding:32px">
              <div style="font-size:26px;margin-bottom:6px">⌛</div>
              <div style="font-weight:700;margin-bottom:4px">No Upcoming Scheduled Exams</div>
              <div class="muted" style="font-size:13px">Scheduled exams for your class will appear here with a live countdown.</div>
            </div>`
          : `<div class="exam-grid">
              ${upcomingExams
                .map(
                  (ex) => `
                <div class="card exam-card exam-status-scheduled">
                  <div class="row gap-xs" style="margin-bottom:6px">
                    <span class="pill amber">Scheduled</span>
                    <span class="pill">${ex.questionCount} Qs</span>
                    <span class="pill">${ex.settings?.durationMinutes}m</span>
                  </div>
                  <h3 style="margin:0 0 6px">${esc(ex.title)}</h3>
                  <div class="muted" style="font-size:12.5px">Starts: <strong>${esc(fmtDateTime(ex.scheduledStartAt))}</strong></div>
                  <div class="mono ex-upcoming-cd" data-start-ts="${esc(ex.scheduledStartAt)}" style="font-size:13px;color:var(--amber);font-weight:700;margin-top:6px">--:--</div>
                  <div class="row" style="margin-top:12px">
                    <button class="btn btn-secondary btn-sm" data-enter-lobby="${ex._id}">Enter Waiting Lobby</button>
                  </div>
                </div>
              `
                )
                .join('')}
            </div>`;
      } else {
        panel.innerHTML = completedExams.length === 0
          ? `<div class="card empty-state" style="padding:32px">
              <div style="font-size:26px;margin-bottom:6px">📋</div>
              <div style="font-weight:700;margin-bottom:4px">No Completed Exams Yet</div>
              <div class="muted" style="font-size:13px">Completed exams and released score reviews appear here after submission.</div>
            </div>`
          : `<div class="exam-grid">
              ${completedExams
                .map((ex) => {
                  const att = ex.attempt;
                  const statusHtml = !att
                    ? '<span class="pill coral">Missed / Not Attempted</span>'
                    : att.resultsVisible
                      ? `<span class="pill ${att.passed === true ? 'sprout' : att.passed === false ? 'coral' : 'amber'}">${att.percentage}% (${att.score}/${att.maxScore})</span>`
                      : '<span class="pill amber">Results pending</span>';
                  return `
                    <div class="card exam-card exam-status-closed">
                      <div class="row gap-xs" style="margin-bottom:6px;justify-content:space-between">
                        ${statusHtml}
                        <span class="pill">${ex.questionCount} Qs</span>
                      </div>
                      <h3 style="margin:0 0 6px">${esc(ex.title)}</h3>
                      <div class="muted" style="font-size:12.5px">
                        ${att?.submittedAt ? `Submitted ${esc(fmtDateTime(att.submittedAt))}` : `Closed ${esc(fmtDateTime(ex.closedAt || ex.endsAt))}`}
                      </div>
                      ${
                        att
                          ? `<div class="row" style="margin-top:12px">
                              <button class="btn btn-secondary btn-sm" data-view-result="${ex._id}">
                                ${att.resultsVisible ? 'View Review & Score' : 'Check Status'}
                              </button>
                            </div>`
                          : ''
                      }
                    </div>
                  `;
                })
                .join('')}
            </div>`;
      }

      panel.querySelectorAll('[data-enter-exam]').forEach((btn) => {
        btn.onclick = () => launchStudentRunner(mount, btn.dataset.enterExam);
      });
      panel.querySelectorAll('[data-enter-lobby]').forEach((btn) => {
        btn.onclick = () => openStudentLobby(mount, btn.dataset.enterLobby);
      });
      panel.querySelectorAll('[data-view-result]').forEach((btn) => {
        btn.onclick = () => openStudentResultView(mount, btn.dataset.viewResult);
      });
    }

    function updateToggleButtons() {
      mount.querySelectorAll('.exam-seg-btn').forEach((btn) => {
        const isActive = btn.dataset.tab === activeTab;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
      });
    }

    mount.innerHTML = `
      <div class="col gap-md exam-shell">
        <div class="card exam-hero row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
          <div>
            <div class="eyebrow">SCHEDULED MCQ EXAMINATIONS</div>
            <h2 style="margin:4px 0">Exam Hall</h2>
            <div class="muted" style="font-size:13.5px">Live assessments, scheduled exam lobbies, and your graded result reviews.</div>
          </div>

          <div class="exam-segmented" role="tablist" aria-label="Switch Exam Hall section">
            <button type="button" role="tab" class="exam-seg-btn" data-tab="live">
              <span>Live Now</span>
              <span class="exam-seg-count">${liveExams.length}</span>
            </button>
            <button type="button" role="tab" class="exam-seg-btn" data-tab="upcoming">
              <span>Upcoming</span>
              <span class="exam-seg-count">${upcomingExams.length}</span>
            </button>
            <button type="button" role="tab" class="exam-seg-btn" data-tab="completed">
              <span>Completed</span>
              <span class="exam-seg-count">${completedExams.length}</span>
            </button>
          </div>
        </div>

        <div id="ex-stu-tab-panel"></div>
      </div>
    `;

    updateToggleButtons();
    renderTabPanel();

    mount.querySelectorAll('.exam-seg-btn').forEach((btn) => {
      btn.onclick = () => {
        activeTab = btn.dataset.tab;
        updateToggleButtons();
        renderTabPanel();
      };
    });

    // Live ticker for upcoming countdown pills
    const tickId = setInterval(() => {
      const serverNow = Date.now() + offsetMs;
      mount.querySelectorAll('.ex-upcoming-cd').forEach((el) => {
        const ts = new Date(el.dataset.startTs).getTime();
        const rem = Math.max(0, Math.ceil((ts - serverNow) / 1000));
        el.textContent = rem > 0 ? `Starts in ${fmtDuration(rem)}` : 'Starting…';
      });
    }, 1000);
    registerCleanup(() => clearInterval(tickId));
  }

  /* ------------------------------------------------------------------------
     STUDENT WAITING LOBBY (2.5s GD-style polling + auto-enter)
  ------------------------------------------------------------------------ */

  async function openStudentLobby(mount, examId) {
    cleanupExamHallTimers();
    let pollId = null;
    let tickId = null;
    let lobbyData = null;
    let offsetMs = 0;

    function stopTimers() {
      if (pollId) clearInterval(pollId);
      if (tickId) clearInterval(tickId);
      pollId = null;
      tickId = null;
    }
    registerCleanup(stopTimers);

    async function poll() {
      try {
        const fresh = await Api.examLobby(examId);
        lobbyData = fresh;
        offsetMs = new Date(fresh.serverNow).getTime() - Date.now();
        if (fresh.status === 'live') {
          stopTimers();
          toast('Exam is LIVE! Entering Exam Runner…', 'sprout');
          launchStudentRunner(mount, examId);
          return;
        }
        if (fresh.status === 'closed') {
          stopTimers();
          renderStudentExamHall(mount);
          return;
        }
        drawLobby();
      } catch (err) {
        stopTimers();
        apiError(err);
      }
    }

    function drawLobby() {
      if (!lobbyData) return;
      const ex = lobbyData;
      const serverNow = Date.now() + offsetMs;
      const rem = ex.scheduledStartAt
        ? Math.max(0, Math.ceil((new Date(ex.scheduledStartAt).getTime() - serverNow) / 1000))
        : 0;

      mount.innerHTML = `
        <div class="col gap-md exam-shell" style="max-width:760px;margin:0 auto">
          <div class="row" style="justify-content:space-between">
            <button class="btn btn-ghost btn-sm" id="exl-back-btn">⬅️ Back to Exam Hall</button>
            <span class="pill amber">⌛ Waiting Lobby</span>
          </div>

          <div class="card col gap-sm" style="padding:28px;text-align:center">
            <div class="eyebrow">UPCOMING EXAM</div>
            <h2 style="margin:4px 0 8px">${esc(ex.title)}</h2>
            ${ex.instructions ? `<p class="muted" style="max-width:560px;margin:0 auto 14px;line-height:1.5">${esc(ex.instructions)}</p>` : ''}

            <div class="exam-lobby-clock">
              <div class="eyebrow">STARTS IN</div>
              <div class="exam-lobby-digits mono" id="exl-countdown">${fmtDuration(rem)}</div>
              <div class="muted" style="font-size:12.5px">Scheduled for ${esc(fmtDateTime(ex.scheduledStartAt))}</div>
            </div>

            <div class="row gap-xs" style="justify-content:center;flex-wrap:wrap;margin-top:8px">
              <span class="pill">${ex.questionCount} Questions</span>
              <span class="pill">${ex.settings?.durationMinutes} Minutes</span>
              ${ex.settings?.passMark != null ? `<span class="pill">Pass Mark: ${ex.settings.passMark}%</span>` : ''}
              ${ex.settings?.negativeMarking?.enabled ? `<span class="pill coral">Negative Marking: -${ex.settings.negativeMarking.penalty}</span>` : ''}
            </div>

            <div class="exam-lobby-pulse">
              <span class="pulse-dot"></span>
              Auto-entering as soon as the exam starts…
            </div>
          </div>
        </div>
      `;

      $('#exl-back-btn').onclick = () => {
        stopTimers();
        renderStudentExamHall(mount);
      };
    }

    mount.innerHTML = `<div class="empty-state">${wave(5)}<div style="margin-top:10px">Joining Waiting Lobby…</div></div>`;
    await poll();
    pollId = setInterval(poll, 2500);
    tickId = setInterval(() => {
      const el = $('#exl-countdown');
      if (!el || !lobbyData?.scheduledStartAt) return;
      const serverNow = Date.now() + offsetMs;
      const rem = Math.max(0, Math.ceil((new Date(lobbyData.scheduledStartAt).getTime() - serverNow) / 1000));
      el.textContent = fmtDuration(rem);
    }, 1000);
  }

  /* ------------------------------------------------------------------------
     STUDENT EXAM RUNNER (Server Timer, Navigator, Autosave, Flagging, Submit)
  ------------------------------------------------------------------------ */

  async function launchStudentRunner(mount, examId) {
    cleanupExamHallTimers();
    mount.innerHTML = `<div class="empty-state">${wave(5)}<div style="margin-top:10px">Preparing Exam Paper…</div></div>`;

    let paper;
    try {
      paper = await Api.startMyExam(examId);
    } catch (err) {
      if (err.code === 'ALREADY_SUBMITTED') {
        openStudentResultView(mount, examId);
        return;
      }
      if (err.code === 'EXAM_NOT_LIVE') {
        openStudentLobby(mount, examId);
        return;
      }
      apiError(err);
      renderStudentExamHall(mount);
      return;
    }

    const offsetMs = new Date(paper.serverNow).getTime() - Date.now();
    const deadlineMs = new Date(paper.deadlineAt).getTime();
    const answers = { ...(paper.answers || {}) };
    const flaggedSet = new Set(paper.flagged || []);
    const pendingIntegrityEvents = [];
    let currentIdx = 0;
    let autosaveStatus = 'Synced with server';
    let autosaveTimer = null;
    let periodicTimer = null;
    let clockTimer = null;
    let submitting = false;

    function stopAll() {
      if (autosaveTimer) clearTimeout(autosaveTimer);
      if (periodicTimer) clearInterval(periodicTimer);
      if (clockTimer) clearInterval(clockTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      window.removeEventListener('keydown', onKeyDown);
    }
    registerCleanup(stopAll);

    let lastBlurAt = 0;
    function recordIntegrity(type) {
      if (paper.settings?.captureIntegritySignals === false) return;
      const nowTs = Date.now();
      if (type === 'tab_blur' && nowTs - lastBlurAt < 1500) return; // coalesce blur+visibility
      if (type === 'tab_blur') lastBlurAt = nowTs;
      pendingIntegrityEvents.push({ type, at: new Date().toISOString() });
    }
    function onVisibilityChange() {
      if (document.hidden) recordIntegrity('tab_blur');
    }
    function onWindowBlur() {
      recordIntegrity('tab_blur');
    }
    let wasFullscreen = Boolean(document.fullscreenElement);
    function onFullscreenChange() {
      const isFs = Boolean(document.fullscreenElement);
      if (wasFullscreen && !isFs) recordIntegrity('fullscreen_exit');
      wasFullscreen = isFs;
    }

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('fullscreenchange', onFullscreenChange);

    async function flushAutosave() {
      if (submitting) return;
      const evBatch = pendingIntegrityEvents.splice(0, pendingIntegrityEvents.length);
      autosaveStatus = 'Saving…';
      updateSaveBadge();
      try {
        await Api.saveMyExamAnswers(examId, {
          answers,
          flagged: Array.from(flaggedSet),
          integrityEvents: evBatch,
        });
        autosaveStatus = 'Saved ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        updateSaveBadge();
      } catch (err) {
        if (err.code === 'DEADLINE_EXPIRED') {
          stopAll();
          toast('Time expired! Your exam was automatically submitted.', 'amber');
          openStudentResultView(mount, examId);
          return;
        }
        autosaveStatus = 'Retrying save…';
        updateSaveBadge();
      }
    }

    function scheduleAutosave(immediate = false) {
      if (autosaveTimer) clearTimeout(autosaveTimer);
      if (immediate) {
        flushAutosave();
      } else {
        autosaveTimer = setTimeout(flushAutosave, 600);
      }
    }

    function updateSaveBadge() {
      const el = $('#exrun-save-status');
      if (el) el.textContent = autosaveStatus;
    }

    async function performSubmit(isAuto = false) {
      if (submitting) return;
      submitting = true;
      stopAll();
      mount.innerHTML = `<div class="empty-state">${wave(5)}<div style="margin-top:10px">${isAuto ? 'Time expired — submitting answers…' : 'Submitting exam…'}</div></div>`;
      try {
        const evBatch = pendingIntegrityEvents.splice(0, pendingIntegrityEvents.length);
        const res = await Api.submitMyExam(examId, {
          answers,
          flagged: Array.from(flaggedSet),
          integrityEvents: evBatch,
        });
        if (window.DragonMascot) {
          try {
            if (res.released && res.passed === false) {
              window.DragonMascot.encourage();
            } else {
              window.DragonMascot.celebrate();
            }
          } catch (_) {}
        }
        if (res.xpAwarded && typeof addStudentXP === 'function') {
          addStudentXP(res.xpAwarded);
        }
        openStudentResultView(mount, examId, res);
      } catch (err) {
        if (err.code === 'DEADLINE_EXPIRED' || err.code === 'ALREADY_SUBMITTED') {
          openStudentResultView(mount, examId, err.data?.result);
          return;
        }
        apiError(err);
        renderStudentExamHall(mount);
      }
    }

    function onKeyDown(e) {
      if (!paper.settings?.showOneAtATime) return;
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      if (e.key === 'ArrowRight' && currentIdx < paper.questions.length - 1) {
        currentIdx += 1;
        drawRunner();
      } else if (e.key === 'ArrowLeft' && currentIdx > 0) {
        currentIdx -= 1;
        drawRunner();
      } else if (['1', '2', '3', '4'].includes(e.key)) {
        const optIdx = Number(e.key) - 1;
        answers[currentIdx] = optIdx;
        scheduleAutosave();
        drawRunner();
      } else if (e.key.toLowerCase() === 'f') {
        if (flaggedSet.has(currentIdx)) flaggedSet.delete(currentIdx);
        else flaggedSet.add(currentIdx);
        scheduleAutosave();
        drawRunner();
      }
    }
    window.addEventListener('keydown', onKeyDown);

    function renderQuestionCard(q) {
      const selected = answers[q.index];
      const isFlagged = flaggedSet.has(q.index);
      return `
        <div class="card exam-question-card" id="exrun-q-${q.index}">
          <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;flex-wrap:wrap">
            <div class="row gap-xs">
              <span class="pill">Question ${q.index + 1} of ${paper.questions.length}</span>
              <span class="pill amber">${q.marks} mark${q.marks === 1 ? '' : 's'}</span>
            </div>
            <button type="button" class="btn btn-sm ${isFlagged ? 'btn-secondary' : 'btn-ghost'} exrun-flag-btn" data-qidx="${q.index}" aria-pressed="${isFlagged}">
              ${isFlagged ? '🚩 Flagged' : '🏳️ Flag for Review'}
            </button>
          </div>

          <div class="exam-question-text">${esc(q.text)}</div>

          <div class="col gap-xs" role="radiogroup" aria-label="Question ${q.index + 1} options">
            ${(q.options || [])
              .map((opt, oIdx) => {
                const isSel = selected === oIdx;
                return `
                  <button type="button"
                    class="quiz-option-card exrun-opt-btn ${isSel ? 'selected' : ''}"
                    data-qidx="${q.index}"
                    data-oidx="${oIdx}"
                    role="radio"
                    aria-checked="${isSel}">
                    <span class="exam-opt-letter">${LETTER[oIdx]}</span>
                    <span style="flex:1;text-align:left">${esc(opt)}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>
      `;
    }

    function drawRunner() {
      const answeredCount = Object.values(answers).filter((v) => v !== null && v !== undefined).length;
      const unansweredCount = paper.questions.length - answeredCount;
      const oneMode = paper.settings?.showOneAtATime !== false;
      const serverNowApprox = Date.now() + offsetMs;
      const remSec = Math.max(0, Math.ceil((deadlineMs - serverNowApprox) / 1000));

      const visibleQuestions = oneMode ? [paper.questions[currentIdx]] : paper.questions;

      mount.innerHTML = `
        <div class="col gap-md exam-shell">
          <div class="card exam-runner-topbar row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
            <div>
              <h2 style="margin:0;font-size:18px">${esc(paper.title)}</h2>
              <div class="muted" style="font-size:12px" id="exrun-save-status">${esc(autosaveStatus)}</div>
            </div>
            <div class="row gap-sm" style="align-items:center;flex-wrap:wrap">
              <div class="exam-timer-badge ${remSec <= 120 ? 'is-urgent' : ''}" id="exrun-timer" aria-live="off">
                ${ICONS.timer} <span class="mono">${fmtDuration(remSec)}</span>
              </div>
              <button type="button" class="btn btn-primary btn-sm" id="exrun-submit-btn">Submit Exam</button>
            </div>
          </div>

          <div class="exam-runner-layout">
            <div class="col gap-md">
              ${visibleQuestions.map(renderQuestionCard).join('')}

              ${
                oneMode
                  ? `<div class="row" style="justify-content:space-between">
                      <button type="button" class="btn btn-ghost btn-sm" id="exrun-prev-btn" ${currentIdx === 0 ? 'disabled' : ''}>← Previous</button>
                      <button type="button" class="btn btn-secondary btn-sm" id="exrun-next-btn" ${currentIdx >= paper.questions.length - 1 ? 'disabled' : ''}>Next →</button>
                    </div>`
                  : ''
              }
            </div>

            <aside class="card col gap-sm exam-nav-panel">
              <div class="eyebrow">QUESTION NAVIGATOR</div>
              <div class="muted" style="font-size:12px">${answeredCount} answered &middot; ${unansweredCount} left &middot; ${flaggedSet.size} flagged</div>
              <div class="exam-nav-grid">
                ${paper.questions
                  .map((q) => {
                    const isAns = answers[q.index] !== null && answers[q.index] !== undefined;
                    const isFlag = flaggedSet.has(q.index);
                    const isCur = oneMode && q.index === currentIdx;
                    return `
                      <button type="button"
                        class="exam-nav-pill ${isCur ? 'is-current' : ''} ${isAns ? 'is-answered' : ''} ${isFlag ? 'is-flagged' : ''}"
                        data-jump="${q.index}"
                        aria-label="Question ${q.index + 1}${isAns ? ', answered' : ''}${isFlag ? ', flagged' : ''}">
                        ${q.index + 1}${isFlag ? '🚩' : ''}
                      </button>
                    `;
                  })
                  .join('')}
              </div>
              <div class="exam-nav-legend muted">
                <span><i class="legend-dot answered"></i> Answered</span>
                <span><i class="legend-dot flagged"></i> Flagged</span>
                <span><i class="legend-dot"></i> Unanswered</span>
              </div>
            </aside>
          </div>
        </div>
      `;

      mount.querySelectorAll('.exrun-opt-btn').forEach((btn) => {
        btn.onclick = () => {
          const qIdx = Number(btn.dataset.qidx);
          const oIdx = Number(btn.dataset.oidx);
          answers[qIdx] = oIdx;
          scheduleAutosave();
          drawRunner();
        };
      });

      mount.querySelectorAll('.exrun-flag-btn').forEach((btn) => {
        btn.onclick = () => {
          const qIdx = Number(btn.dataset.qidx);
          if (flaggedSet.has(qIdx)) flaggedSet.delete(qIdx);
          else flaggedSet.add(qIdx);
          scheduleAutosave();
          drawRunner();
        };
      });

      mount.querySelectorAll('[data-jump]').forEach((btn) => {
        btn.onclick = () => {
          const targetIdx = Number(btn.dataset.jump);
          if (oneMode) {
            currentIdx = targetIdx;
            drawRunner();
          } else {
            const targetCard = $(`#exrun-q-${targetIdx}`);
            if (targetCard) targetCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        };
      });

      const prevBtn = $('#exrun-prev-btn');
      if (prevBtn) {
        prevBtn.onclick = () => {
          if (currentIdx > 0) {
            currentIdx -= 1;
            drawRunner();
          }
        };
      }
      const nextBtn = $('#exrun-next-btn');
      if (nextBtn) {
        nextBtn.onclick = () => {
          if (currentIdx < paper.questions.length - 1) {
            currentIdx += 1;
            drawRunner();
          }
        };
      }

      $('#exrun-submit-btn').onclick = async () => {
        const ans = Object.values(answers).filter((v) => v !== null && v !== undefined).length;
        const unans = paper.questions.length - ans;
        const ok = await confirmDialog({
          title: 'Submit Final Exam?',
          message: `
            <div class="col gap-xs">
              <div>You are about to lock in your final answers. You cannot retake this exam.</div>
              <div class="row gap-xs" style="margin-top:8px;flex-wrap:wrap">
                <span class="pill sprout">${ans} Answered</span>
                <span class="pill ${unans > 0 ? 'coral' : ''}">${unans} Unanswered</span>
                <span class="pill ${flaggedSet.size > 0 ? 'amber' : ''}">${flaggedSet.size} Flagged</span>
              </div>
            </div>
          `,
          confirmLabel: 'Confirm & Submit',
        });
        if (ok) performSubmit(false);
      };
    }

    drawRunner();
    periodicTimer = setInterval(flushAutosave, 15000);
    clockTimer = setInterval(() => {
      const serverNow = Date.now() + offsetMs;
      const rem = Math.max(0, Math.ceil((deadlineMs - serverNow) / 1000));
      const timerEl = $('#exrun-timer');
      if (timerEl) {
        timerEl.querySelector('span').textContent = fmtDuration(rem);
        timerEl.classList.toggle('is-urgent', rem <= 120);
      }
      if (rem <= 0) {
        performSubmit(true);
      }
    }, 1000);
  }

  /* ------------------------------------------------------------------------
     STUDENT RESULT VIEW
  ------------------------------------------------------------------------ */

  async function openStudentResultView(mount, examId, preloadedResult = null) {
    cleanupExamHallTimers();
    let resData = preloadedResult;
    if (!resData) {
      mount.innerHTML = `<div class="empty-state">${wave(5)}<div style="margin-top:10px">Loading Result…</div></div>`;
      try {
        resData = await Api.myExamResult(examId);
      } catch (err) {
        apiError(err);
        renderStudentExamHall(mount);
        return;
      }
    }

    if (!resData.released) {
      mount.innerHTML = `
        <div class="col gap-md exam-shell" style="max-width:680px;margin:0 auto">
          <div class="row">
            <button class="btn btn-ghost btn-sm" id="exres-back-btn">⬅️ Back to Exam Hall</button>
          </div>
          <div class="card col gap-sm" style="text-align:center;padding:34px">
            <div style="font-size:42px">🛡️</div>
            <h2 style="margin:6px 0">${esc(resData.message || 'Submitted. Results pending')}</h2>
            <div class="muted" style="font-size:13.5px">
              Your answers are safely recorded${resData.submittedAt ? ` (${esc(fmtDateTime(resData.submittedAt))})` : ''}. Your teacher will release scores and answer explanations according to the exam policy.
            </div>
            <div class="row" style="justify-content:center;margin-top:12px">
              <button class="btn btn-secondary btn-sm" id="exres-refresh-btn">${ICONS.refresh} Refresh Status</button>
            </div>
          </div>
        </div>
      `;
      $('#exres-back-btn').onclick = () => renderStudentExamHall(mount);
      $('#exres-refresh-btn').onclick = () => openStudentResultView(mount, examId);
      return;
    }

    const passPill =
      resData.passed === true
        ? '<span class="pill sprout">PASSED</span>'
        : resData.passed === false
          ? '<span class="pill coral">BELOW PASS MARK</span>'
          : '<span class="pill amber">GRADED</span>';

    mount.innerHTML = `
      <div class="col gap-md exam-shell">
        <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:10px">
          <button class="btn btn-ghost btn-sm" id="exres-back-btn">⬅️ Back to Exam Hall</button>
          ${passPill}
        </div>

        <div class="card exam-result-banner row" style="justify-content:space-between;flex-wrap:wrap;gap:16px">
          <div class="row gap-md" style="align-items:center">
            <div class="exam-dragon-badge" id="exres-dragon-slot"></div>
            <div>
              <div class="eyebrow">EXAM RESULT REVIEW</div>
              <h2 style="margin:2px 0 6px">${esc(resData.examTitle || 'Exam Result')}</h2>
              <div class="row gap-xs" style="flex-wrap:wrap">
                <span class="pill">${resData.score} / ${resData.maxScore} marks</span>
                <span class="pill">Time: ${fmtDuration(resData.timeTakenSeconds)}</span>
                ${resData.xpAwarded ? `<span class="pill sprout">+${resData.xpAwarded} XP</span>` : ''}
                ${resData.classAverage ? `<span class="pill amber">Class Avg: ${resData.classAverage.averagePercentage}%</span>` : ''}
              </div>
            </div>
          </div>
          <div class="exam-big-pct mono" style="color:${resData.passed === false ? 'var(--coral)' : 'var(--emerald)'}">
            ${resData.percentage}%
          </div>
        </div>

        <div class="col gap-sm">
          <div class="eyebrow">QUESTION-BY-QUESTION REVIEW</div>
          ${(resData.review || [])
            .map((item, i) => {
              const badge = item.isCorrect
                ? `<span class="pill sprout">+${item.marksEarned}</span>`
                : `<span class="pill coral">${item.marksEarned}</span>`;
              return `
                <div class="card col gap-xs">
                  <div class="row" style="justify-content:space-between;gap:8px">
                    <strong>Q${i + 1}. ${esc(item.text)}</strong>
                    ${badge}
                  </div>
                  <div class="exam-slot-options">
                    ${(item.options || [])
                      .map((opt, oIdx) => {
                        const isCorrect = oIdx === item.correctIndex;
                        const isPicked = oIdx === item.selectedIndex;
                        let cls = '';
                        if (isCorrect) cls = 'is-correct';
                        else if (isPicked && !isCorrect) cls = 'is-wrong';
                        return `
                          <div class="exam-slot-opt ${cls}">
                            <strong>${LETTER[oIdx]}.</strong> ${esc(opt)}
                            ${isPicked ? '<span class="pill" style="font-size:10px;padding:1px 6px;margin-left:auto">Your Answer</span>' : ''}
                            ${isCorrect ? '<span class="pill sprout" style="font-size:10px;padding:1px 6px;margin-left:4px">Correct</span>' : ''}
                          </div>
                        `;
                      })
                      .join('')}
                  </div>
                  ${item.explanation ? `<div class="muted" style="font-size:12.5px;margin-top:4px">💡 ${esc(item.explanation)}</div>` : ''}
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;

    const dragonSlot = $('#exres-dragon-slot');
    if (dragonSlot && window.DragonMascot && typeof window.DragonMascot.renderArt === 'function') {
      const evo = window.DragonMascot.getEvolutionByXp(S.user?.xp || 0);
      dragonSlot.innerHTML = `<img src="${window.DragonMascot.getImage(evo.stage)}" alt="${esc(evo.name)}" style="width:64px;height:64px;border-radius:14px;object-fit:cover" />`;
    }

    $('#exres-back-btn').onclick = () => renderStudentExamHall(mount);
  }

  /* ========================================================================
     REGISTER ROUTES IN APP VIEW_RENDERERS
  ======================================================================== */
  window.VIEW_RENDERERS = window.VIEW_RENDERERS || {};
  window.VIEW_RENDERERS['t-exams'] = renderTeacherExamHall;
  window.VIEW_RENDERERS['exams'] = renderStudentExamHall;
})(window);
