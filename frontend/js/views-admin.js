window.VIEW_RENDERERS = window.VIEW_RENDERERS || {};
var VIEW_RENDERERS = window.VIEW_RENDERERS;

VIEW_RENDERERS['a-users'] = async (mount) => {
  let users = [];
  try {
    const res = await Api.adminUsers();
    users = Array.isArray(res) ? res : [];
  } catch (err) {
    console.error('Failed to load admin users:', err);
    throw err;
  }
  mount.innerHTML = `
    <div class="card" style="margin-bottom:16px;background:var(--color-surface-2);border-left:4px solid var(--color-success)">
      <div class="row" style="align-items:center;gap:12px">
        <div style="font-size:20px">🔒</div>
        <div>
          <div style="font-weight:700;color:var(--color-text);font-size:14px">Administrator Account Provisioning Active</div>
          <div style="font-size:12.5px;color:var(--color-text-muted)">Only accounts created by the Administrator can access the LinGrow AI platform. Students are enrolled in their respective classes. Teachers have full access across all student classes.</div>
        </div>
      </div>
    </div>

    <div class="row" style="margin-bottom:16px">
      <button class="btn btn-primary btn-sm" id="new-user-btn">${ICONS.userplus} Create User &amp; Assign Class</button>
      <button class="btn btn-ghost btn-sm" id="bulk-user-btn">${ICONS.upload} Bulk CSV Import</button>
      <div class="spacer"></div>
      <input type="search" id="user-search" placeholder="Search users by name or email…" style="width:240px" aria-label="Search users by name or email">
    </div>
    <div class="card">
      <div class="table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Department</th><th>Enrolled Class (Students)</th><th>Access Status</th><th>Actions</th></tr></thead>
          <tbody id="user-rows"></tbody>
        </table>
      </div>
    </div>
    <div id="admin-modal-root"></div>
  `;
  function renderRows(list){
    const tbody = $('#user-rows'); tbody.innerHTML='';
    (list || []).forEach(u=>{
      const status = u.status || 'Active';
      let classDisplay = '—';
      if (u.role === 'student') {
        classDisplay = `<span class="pill sprout" style="font-weight:700">Class ${esc(u.batch || u.section || 'A')}</span>`;
      }
      tbody.insertAdjacentHTML('beforeend', `
        <tr class="tr-hover">
          <td class="row gap-sm">${avatarHTML(u.name,28)}<span>${esc(u.name)}</span></td>
          <td style="font-size:12.5px;color:var(--color-text-muted)">${esc(u.email)}</td>
          <td><span class="pill ${u.role==='admin'?'streak':u.role==='teacher'?'primary':'gem'}">${u.role}</span></td>
          <td>${esc(u.department||'—')}</td>
          <td>${classDisplay}</td>
          <td><span class="pill ${status==='Active'?'success':'error'}">${status}</span></td>
          <td class="row gap-sm">
            <button class="btn btn-ghost btn-sm" data-edit-user="${u._id}">✏️ Edit</button>
            <button class="btn btn-ghost btn-sm" data-toggle="${u._id}" data-status="${status}">${status==='Active'?'Suspend':'Reactivate'}</button>
            <button class="btn btn-danger btn-sm" data-delete="${u._id}">Delete</button>
          </td>
        </tr>`);
    });

    tbody.querySelectorAll('[data-edit-user]').forEach(btn => {
      btn.onclick = () => {
        const u = users.find(x => x._id === btn.dataset.edit-user || x.id === btn.dataset.edit-user);
        if (!u) return;
        openModal(`
          <h3 style="margin-bottom:16px">Edit User Account</h3>
          <div class="col gap-md">
            <div><label class="field-label">Name</label><input type="text" id="me-name" value="${esc(u.name)}" aria-label="Me Name"></div>
            <div><label class="field-label">Email</label><input type="email" id="me-email" value="${esc(u.email)}" aria-label="Me Email"></div>
            <div><label class="field-label">Role</label>
              <select id="me-role" aria-label="Me Role">
                <option value="student" ${u.role==='student'?'selected':''}>Student</option>
                <option value="teacher" ${u.role==='teacher'?'selected':''}>Teacher</option>
                <option value="admin" ${u.role==='admin'?'selected':''}>Admin</option>
              </select>
            </div>
            <div><label class="field-label">Department</label><input type="text" id="me-dept" value="${esc(u.department||'')}" aria-label="Me Dept"></div>
            <div id="me-sec-wrap" style="display:${u.role==='student'?'block':'none'}">
              <label class="field-label">Student Class / Section</label>
              <select id="me-sec" aria-label="Me Sec">
                <option value="A" ${u.section==='A'?'selected':''}>Class A</option>
                <option value="B" ${u.section==='B'?'selected':''}>Class B</option>
                <option value="C" ${u.section==='C'?'selected':''}>Class C</option>
                <option value="D" ${u.section==='D'?'selected':''}>Class D</option>
              </select>
            </div>

            <button class="btn btn-primary" id="me-submit" style="margin-top:10px">Save Changes</button>
          </div>
        `, () => {
          $('#me-role').onchange = (e) => {
            const val = e.target.value;
            $('#me-sec-wrap').style.display = val === 'student' ? 'block' : 'none';
            
          };
          $('#me-submit').onclick = async () => {
            try {
              await Api.adminUpdateUser(u._id || u.id, {
                name: $('#me-name').value,
                email: $('#me-email').value,
                role: $('#me-role').value,
                department: $('#me-dept').value,
                section: $('#me-sec').value,
                assignedClasses: [],
              });
              closeModal();
              toast('User account updated successfully', 'sprout');
              setView('a-users');
            } catch (err) { apiError(err); }
          };
        });
      };
    });

    tbody.querySelectorAll('[data-toggle]').forEach(btn=>{
      btn.onclick = async ()=>{
        try{ await Api.adminSetUserStatus(btn.dataset.toggle, btn.dataset.status==='Active'?'Suspended':'Active'); setView('a-users'); }
        catch(err){ apiError(err); }
      };
    });
    tbody.querySelectorAll('[data-delete]').forEach(btn=>{
      btn.onclick = async ()=>{
        if (!confirm('Delete this user permanently?')) return;
        try{ await Api.adminDeleteUser(btn.dataset.delete); toast('User deleted'); setView('a-users'); }
        catch(err){ apiError(err); }
      };
    });
  }
  renderRows(users);
  $('#user-search').oninput = (e)=>{
    const q = e.target.value.toLowerCase();
    renderRows(users.filter(u=> u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)));
  };

  $('#new-user-btn').onclick = ()=> openModal(`
    <h3 style="margin-bottom:16px">Provision New User Account</h3>
    <div class="col gap-md">
      <div><label class="field-label">Full Name</label><input type="text" id="m-name" placeholder="e.g. Rahul Sharma" required aria-label="e.g. Rahul Sharma"></div>
      <div><label class="field-label">Email Address</label><input type="email" id="m-email" placeholder="student@college.edu" required aria-label="student@college.edu"></div>
      <div><label class="field-label">Password</label><input type="password" id="m-password" placeholder="Minimum 8 characters" required aria-label="Minimum 8 characters"></div>
      <div><label class="field-label">Role</label>
        <select id="m-role" aria-label="M Role">
          <option value="student">Student</option>
          <option value="teacher">Teacher</option>
          <option value="admin">Admin</option>
        </select>
      </div>
      <div><label class="field-label">Department</label><input type="text" id="m-dept" placeholder="e.g. CSE" aria-label="e.g. CSE"></div>
      
      <div id="m-sec-wrap">
        <label class="field-label">Student Assigned Class / Section</label>
        <select id="m-sec" style="width:100%" aria-label="M Sec">
          <option value="" disabled selected>-- Select Student Class --</option>
          <option value="CSE-A">CSE-A (Computer Science)</option>
          <option value="CSE-B">CSE-B (Computer Science)</option>
          <option value="CSE-C">CSE-C (Computer Science)</option>
          <option value="IT-A">IT-A (Information Technology)</option>
          <option value="IT-B">IT-B (Information Technology)</option>
          <option value="MECHANICAL">MECHANICAL (Mechanical Eng)</option>
          <option value="CIVIL">CIVIL (Civil Eng)</option>
          <option value="ECE-A">ECE-A (Electronics &amp; Comm)</option>
          <option value="ECE-B">ECE-B (Electronics &amp; Comm)</option>
          <option value="EEE">EEE (Electrical &amp; Electronics)</option>
          <option value="A">Class A</option>
          <option value="B">Class B</option>
        </select>
      </div>



      <button class="btn btn-primary" id="m-submit" style="margin-top:8px">${ICONS.userplus} Create Account &amp; Grant Access</button>
    </div>`, ()=>{
      $('#m-role').onchange = (e) => {
        const val = e.target.value;
        $('#m-sec-wrap').style.display = val === 'student' ? 'block' : 'none';
        
      };

      $('#m-submit').onclick = async ()=>{
        try{
          await Api.adminCreateUser({
            name: $('#m-name').value,
            email: $('#m-email').value,
            password: $('#m-password').value,
            role: $('#m-role').value,
            department: $('#m-dept').value,
            section: $('#m-sec').value,
            assignedClasses: [],
          });
          closeModal();
          toast('Account provisioned & granted access', 'sprout');
          setView('a-users');
        } catch(err){ apiError(err); }
      };
    });

  $('#bulk-user-btn').onclick = ()=> openModal(`
    <h3 style="margin-bottom:10px">Bulk Import User Accounts</h3>
    <p style="font-size:12.5px;color:var(--color-text-muted);margin-bottom:12px">Paste CSV rows: <span class="mono">name,email,password,role,department,class</span> (class applies to students only).</p>
    <textarea id="m-csv" rows="8" placeholder="Rahul Sharma,rahul@college.edu,pass1234,student,CSE,A\nDr. Priya,priya@college.edu,pass1234,teacher,English,,A;B" aria-label="Rahul Sharma,rahul@college.edu,pass1234,student,CSE,A\nDr. Priya,priya@college.edu,pass1234,teacher,English,,A;B"></textarea>
    <button class="btn btn-primary btn-action" id="m-bulk-submit" style="margin-top:14px">Import &amp; Grant Access</button>
    <div id="bulk-result" style="margin-top:12px;font-size:13px"></div>`, ()=>{
      $('#m-bulk-submit').onclick = async ()=>{
        const lines = $('#m-csv').value.split('\n').map(l=>l.trim()).filter(Boolean);
        const rows = lines
          .filter(l=> !/^name\s*,/i.test(l))
          .map(l=>{
            const [name,email,password,role,department,cls] = l.split(',').map(x=>x?.trim());
            return { name, email, password, role, department, batch: (role === 'student' ? (cls || 'CSE-A') : ''), section: (role === 'student' ? (cls || 'A') : '') };
          });
        try{
          const res = await Api.adminBulkUsers(rows);
          $('#bulk-result').innerHTML = `Created ${res.created}, skipped ${res.skipped}${res.errors.length?`, ${res.errors.length} errors`:''}.`;
          setView('a-users');
        } catch(err){ apiError(err); }
      };
    });
};

VIEW_RENDERERS['a-content'] = async (mount) => {
  let qbStats = {};
  let grammarTopics = [];
  try {
    const [stats, gTopics] = await Promise.all([
      Api.getQuestionBankStats(),
      Api.adminGrammarTopics(),
    ]);
    qbStats = stats;
    grammarTopics = gTopics;
  } catch (err) { console.error('Failed to load admin content data', err); }

  const deptRowsHtml = Object.entries(qbStats).map(([dept, s]) => `
    <tr>
      <td><strong>${dept}</strong></td>
      <td><span class="pill sprout">${s.passages} Passages</span></td>
      <td><span class="pill voice">${s.clips} Listening Clips</span></td>
      <td><strong>${s.totalSets} Sets</strong></td>
      <td><span class="pill ${s.totalSets >= 100 ? 'sprout' : 'amber'}">${s.status}</span></td>
    </tr>
  `).join('');

  const ADMIN_PAGE_SIZE = 25;
  let adminCurrentPage = mount._adminTopicsPage || 1;

  mount.innerHTML = `
    <!-- Beginner Topics & Question Bank Manager -->
    <div class="card" style="margin-bottom:20px;border-left:4px solid var(--color-success)">
      <div class="row" style="margin-bottom:14px;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
        <div style="flex:1;min-width:240px">
          <div class="section-title" style="margin-bottom:2px">${ICONS.book} Beginner &amp; Grammar Topics &amp; Question Bank Manager</div>
          <div style="font-size:12.5px;color:var(--color-text-muted)">Manage topics, video URLs, descriptions, and MCQ Question Banks.</div>
        </div>
        <button class="btn btn-primary btn-sm" id="admin-add-grammar-topic-btn">+ Add New Topic</button>
      </div>
      <div class="table-wrap">
        <table style="min-width:680px">
          <thead>
            <tr>
              <th>Topic Title</th>
              <th>Category</th>
              <th>Level</th>
              <th>Video</th>
              <th>Questions</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody id="admin-grammar-tbody"></tbody>
        </table>
      </div>
      <div id="admin-grammar-pagination"></div>
    </div>

    <div class="card" style="margin-bottom:20px;border-left:4px solid var(--color-primary);background:var(--color-primary-soft)">
      <div class="row" style="margin-bottom:12px;align-items:center">
        <div>
          <div class="section-title" style="margin-bottom:2px">${ICONS.library} Department Question Bank Manager (50+ Sets Engine)</div>
          <div style="font-size:12.5px;color:var(--color-text-muted)">Scrapes and manages technical passages &amp; listening scripts per department for student random sampling.</div>
        </div>
        <div class="spacer"></div>
        <div class="row gap-sm">
          <select id="qb-dept-select" style="width:120px" aria-label="Qb Dept Select">
            <option value="">All Depts</option>
            <option value="CSE">CSE</option>
            <option value="ECE">ECE</option>
            <option value="MECH">MECH</option>
            <option value="CIVIL">CIVIL</option>
            <option value="EEE">EEE</option>
            <option value="IT">IT</option>
            <option value="MBA">MBA</option>
          </select>
          <button class="btn btn-primary btn-sm" id="qb-run-scraper-btn">${ICONS.activity} Run Department Scraper</button>
        </div>
      </div>
      <div id="qb-scraper-log" style="font-size:12.5px;margin-bottom:12px;color:var(--color-success-text);font-weight:600"></div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Department</th><th>Read Aloud Bank</th><th>Listening Bank</th><th>Total Question Sets</th><th>Question Bank Status</th></tr></thead>
          <tbody>${deptRowsHtml || '<tr><td colspan="5">Loading stats…</td></tr>'}</tbody>
        </table>
      </div>
    </div>

    <div id="reading-library-admin-mount" style="margin-bottom:20px"></div>

    <div class="grid grid-2">
      <div class="card">
        <div class="section-title">${ICONS.mic} Add Read Aloud passage</div>
        <div class="col gap-md">
          <input type="text" id="c-title" placeholder="Title" aria-label="Title">
          <select id="c-level" aria-label="C Level"><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select>
          <textarea id="c-text" rows="4" placeholder="Passage text…" aria-label="Passage text"></textarea>
          <button class="btn btn-primary btn-sm" id="c-add-passage">Add passage</button>
        </div>
      </div>
      <div class="card">
        <div class="section-title">${ICONS.book} Add vocabulary word</div>
        <div class="col gap-md">
          <input type="text" id="v-word" placeholder="Word" aria-label="Word">
          <input type="text" id="v-meaning" placeholder="Meaning" aria-label="Meaning">
          <input type="text" id="v-example" placeholder="Example sentence" aria-label="Example sentence">
          <select id="v-level" aria-label="V Level"><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select>
          <button class="btn btn-primary btn-sm" id="c-add-vocab">Add word</button>
        </div>
      </div>
      <div class="card">
        <div class="section-title">${ICONS.podium} Add debate topic</div>
        <div class="col gap-md">
          <input type="text" id="d-topic" placeholder="Debate topic" aria-label="Debate topic">
          <button class="btn btn-primary btn-sm" id="c-add-debate">Add topic</button>
        </div>
      </div>
      <div class="card">
        <div class="section-title">${ICONS.feather} Add story prompt</div>
        <div class="col gap-md">
          <textarea id="s-prompt" rows="3" placeholder="Story opening…" aria-label="Story opening"></textarea>
          <button class="btn btn-primary btn-sm" id="c-add-story">Add prompt</button>
        </div>
      </div>
    </div>
    <div id="admin-modal-root"></div>
  `;

  // Render paginated Admin Grammar Topics (25 per page)
  function getAdminPaginationPages(active, total) {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    if (active <= 4) return [1, 2, 3, 4, 5, '...', total];
    if (active >= total - 3) return [1, '...', total - 4, total - 3, total - 2, total - 1, total];
    return [1, '...', active - 1, active, active + 1, '...', total];
  }

  function renderAdminTopicsPage() {
    const tbody = mount.querySelector('#admin-grammar-tbody');
    const pagWrap = mount.querySelector('#admin-grammar-pagination');
    if (!tbody || !pagWrap) return;

    const totalTopics = grammarTopics.length;
    const totalPages = Math.max(1, Math.ceil(totalTopics / ADMIN_PAGE_SIZE));
    if (adminCurrentPage > totalPages) adminCurrentPage = totalPages;
    if (adminCurrentPage < 1) adminCurrentPage = 1;
    mount._adminTopicsPage = adminCurrentPage;

    const startIdx = (adminCurrentPage - 1) * ADMIN_PAGE_SIZE;
    const visibleTopics = grammarTopics.slice(startIdx, startIdx + ADMIN_PAGE_SIZE);

    tbody.innerHTML = visibleTopics.length
      ? visibleTopics.map(t => {
          const lStatus = t.lesson && t.lesson.status;
          const lessonBadge = lStatus === 'published'
            ? `<span class="pill emerald" style="font-size:10px;margin-left:6px">Lesson Live</span>`
            : lStatus === 'draft'
              ? `<span class="pill amber" style="font-size:10px;margin-left:6px">Draft</span>`
              : '';
          return `
          <tr class="tr-hover">
            <td style="padding:10px 12px"><strong>${esc(t.title)}</strong>${lessonBadge}</td>
            <td style="padding:10px 12px"><span class="pill sprout" style="font-size:10.5px">${esc(t.category)}</span></td>
            <td style="padding:10px 12px"><span class="pill voice" style="font-size:10.5px">${t.level}</span></td>
            <td style="padding:10px 12px">${t.videoUrl ? `<span class="pill emerald" style="font-size:10.5px">📹 Video</span>` : `<span style="color:var(--color-text-muted);font-size:12px">No video</span>`}</td>
            <td style="padding:10px 12px;white-space:nowrap"><strong>${t.questions ? t.questions.length : (t.questionCount || 0)} MCQs</strong></td>
            <td style="padding:10px 12px">
              <div class="row gap-xs" style="flex-wrap:nowrap">
                ${lStatus ? `<button class="btn btn-secondary btn-xs" data-preview-lesson="${t._id}">Preview</button>` : ''}
                <button class="btn btn-primary btn-xs" data-manage-qb="${t._id}">Questions</button>
                <button class="btn btn-ghost btn-xs" data-edit-topic="${t._id}">Edit</button>
                <button class="btn btn-danger btn-xs" data-delete-topic="${t._id}">Delete</button>
              </div>
            </td>
          </tr>
        `;
        }).join('')
      : '<tr><td colspan="6">No topics found. Click "+ Add New Topic" to create one.</td></tr>';

    const pageBtnsHtml = getAdminPaginationPages(adminCurrentPage, totalPages).map(item => {
      if (item === '...') {
        return `<span style="padding:0 4px;font-size:13px;color:var(--color-text-muted);user-select:none">&hellip;</span>`;
      }
      const isActive = item === adminCurrentPage;
      return `
        <button
          type="button"
          class="btn btn-xs ${isActive ? 'btn-primary' : 'btn-ghost'} admin-topic-page-btn"
          data-page="${item}"
          style="min-width:32px;height:30px;padding:0 8px;${isActive ? '' : 'border:1px solid var(--color-border);'}"
        >${item}</button>
      `;
    }).join('');

    pagWrap.innerHTML = totalTopics > 0 ? `
      <div class="row" style="margin-top:14px;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
        <span style="font-size:12.5px;color:var(--color-text-muted)">
          Showing <strong>${startIdx + 1}&ndash;${startIdx + visibleTopics.length}</strong> of <strong>${totalTopics}</strong> topics (Page ${adminCurrentPage} of ${totalPages})
        </span>
        ${totalPages > 1 ? `
          <div class="row gap-xs" style="align-items:center;flex-wrap:wrap">
            <button type="button" class="btn btn-xs btn-ghost" id="admin-topics-prev" ${adminCurrentPage === 1 ? 'disabled' : ''} style="border:1px solid var(--color-border)">&larr; Prev</button>
            ${pageBtnsHtml}
            <button type="button" class="btn btn-xs btn-ghost" id="admin-topics-next" ${adminCurrentPage === totalPages ? 'disabled' : ''} style="border:1px solid var(--color-border)">Next &rarr;</button>
          </div>
        ` : ''}
      </div>
    ` : '';

    const goToAdminPage = (pageNum) => {
      const target = Math.min(totalPages, Math.max(1, pageNum));
      if (target === adminCurrentPage) return;
      adminCurrentPage = target;
      renderAdminTopicsPage();
      mount.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    pagWrap.querySelectorAll('.admin-topic-page-btn').forEach(btn => {
      btn.onclick = () => goToAdminPage(parseInt(btn.dataset.page, 10));
    });
    const prevBtn = pagWrap.querySelector('#admin-topics-prev');
    if (prevBtn) prevBtn.onclick = () => goToAdminPage(adminCurrentPage - 1);
    const nextBtn = pagWrap.querySelector('#admin-topics-next');
    if (nextBtn) nextBtn.onclick = () => goToAdminPage(adminCurrentPage + 1);

    tbody.querySelectorAll('[data-edit-topic]').forEach(btn => {
      btn.onclick = () => {
        const t = grammarTopics.find(x => x._id === btn.dataset.editTopic);
        if (t) openTopicEditModal(t, () => setView('a-content'));
      };
    });

    tbody.querySelectorAll('[data-delete-topic]').forEach(btn => {
      btn.onclick = async () => {
        if (!confirm('Are you sure you want to delete this topic and its question bank?')) return;
        try {
          await Api.adminDeleteGrammarTopic(btn.dataset.deleteTopic);
          toast('Topic deleted successfully');
          setView('a-content');
        } catch (err) { apiError(err); }
      };
    });

    tbody.querySelectorAll('[data-manage-qb]').forEach(btn => {
      btn.onclick = () => {
        const t = grammarTopics.find(x => x._id === btn.dataset.manageQb);
        if (t) openQuestionBankModal(t, () => setView('a-content'));
      };
    });

    tbody.querySelectorAll('[data-preview-lesson]').forEach(btn => {
      btn.onclick = async () => {
        try {
          const data = await Api.adminGetGrammarLesson(btn.dataset.previewLesson);
          if (!data || !data.lesson) {
            toast('No lesson found for this topic.', 'amber');
            return;
          }
          if (typeof window.renderGrammarLessonPage === 'function') {
            window.renderGrammarLessonPage(mount, data, {
              isAdminPreview: true,
              onBack: () => setView('a-content'),
              onNavigateTopic: async (targetId) => {
                try {
                  const nextData = await Api.adminGetGrammarLesson(targetId);
                  if (nextData && nextData.lesson) {
                    window.renderGrammarLessonPage(mount, nextData, {
                      isAdminPreview: true,
                      onBack: () => setView('a-content'),
                      onNavigateTopic: async (id2) => {
                        const d2 = await Api.adminGetGrammarLesson(id2);
                        if (d2 && d2.lesson) window.renderGrammarLessonPage(mount, d2, { isAdminPreview: true, onBack: () => setView('a-content') });
                      },
                    });
                  } else {
                    toast('That neighbor topic does not have a lesson yet.', 'amber');
                  }
                } catch (e) { apiError(e); }
              },
            });
            if (window.scrollTo) window.scrollTo({ top: 0, behavior: 'auto' });
          }
        } catch (err) { apiError(err); }
      };
    });
  }

  renderAdminTopicsPage();

  // Attach Topic Management Handler (single button)
  $('#admin-add-grammar-topic-btn').onclick = () => openTopicEditModal(null, () => {
    mount._adminTopicsPage = 1;
    setView('a-content');
  });

  const readingAdminMount = mount.querySelector('#reading-library-admin-mount');
  if (readingAdminMount && typeof renderReadingLibraryManager === 'function') {
    renderReadingLibraryManager(readingAdminMount);
  }

  $('#qb-run-scraper-btn').onclick = async () => {
    const dept = $('#qb-dept-select').value;
    const btn = $('#qb-run-scraper-btn');
    btn.disabled = true;
    $('#qb-scraper-log').textContent = 'Scraper running… fetching technical & department articles…';
    try {
      const res = await Api.triggerScraper(dept || null);
      toast('Department Scraper executed successfully!');
      $('#qb-scraper-log').textContent = res.message || 'Scrape completed successfully!';
      setTimeout(() => setView('a-content'), 1500);
    } catch (err) {
      apiError(err);
      btn.disabled = false;
      $('#qb-scraper-log').textContent = 'Error running scraper.';
    }
  };
  $('#c-add-passage').onclick = async ()=>{
    try{ await Api.adminAddPassage({ title:$('#c-title').value, level:$('#c-level').value, text:$('#c-text').value }); toast('Passage added'); $('#c-title').value=''; $('#c-text').value=''; }
    catch(err){ apiError(err); }
  };
  $('#c-add-vocab').onclick = async ()=>{
    try{ await Api.adminAddVocab({ word:$('#v-word').value, meaning:$('#v-meaning').value, example:$('#v-example').value, level:$('#v-level').value, partOfSpeech:'adjective' }); toast('Word added'); $('#v-word').value=''; $('#v-meaning').value=''; $('#v-example').value=''; }
    catch(err){ apiError(err); }
  };
  $('#c-add-debate').onclick = async ()=>{
    try{ await Api.adminAddDebateTopic({ topic:$('#d-topic').value }); toast('Topic added'); $('#d-topic').value=''; }
    catch(err){ apiError(err); }
  };
  $('#c-add-story').onclick = async ()=>{
    try{ await Api.adminAddStoryPrompt({ prompt:$('#s-prompt').value }); toast('Prompt added'); $('#s-prompt').value=''; }
    catch(err){ apiError(err); }
  };
};

function normalizeClientQuestion(raw) {
  if (!raw || typeof raw !== 'object') {
    return { question: '', options: ['', '', '', ''], correctAnswer: 0, explanation: '' };
  }
  const question = String(raw.question ?? raw.questionText ?? raw.prompt ?? raw.text ?? '').trim();
  const options = Array.isArray(raw.options)
    ? [0, 1, 2, 3].map((i) => String(raw.options[i] ?? '').trim())
    : [
        raw.optionA ?? raw.option1 ?? raw.a ?? raw.A,
        raw.optionB ?? raw.option2 ?? raw.b ?? raw.B,
        raw.optionC ?? raw.option3 ?? raw.c ?? raw.C,
        raw.optionD ?? raw.option4 ?? raw.d ?? raw.D,
      ].map((o) => String(o ?? '').trim());

  let correctAnswer = 0;
  const rawAns = raw.correctAnswer ?? raw.correct_answer ?? raw.correctOption ?? raw.answer ?? raw.correct;
  if (typeof rawAns === 'number' && Number.isInteger(rawAns) && rawAns >= 0 && rawAns <= 3) {
    correctAnswer = rawAns;
  } else if (rawAns !== undefined && rawAns !== null) {
    const s = String(rawAns).trim();
    if (/^[0-3]$/.test(s)) {
      correctAnswer = Number(s);
    } else {
      const m = s.match(/^(?:option\s+)?([a-d])$/i);
      if (m) {
        correctAnswer = ['A', 'B', 'C', 'D'].indexOf(m[1].toUpperCase());
      } else {
        const idx = options.findIndex((o) => o.toLowerCase() === s.toLowerCase());
        if (idx >= 0) correctAnswer = idx;
      }
    }
  }

  return {
    ...(raw.questionId ? { questionId: String(raw.questionId).trim() } : {}),
    question,
    options,
    correctAnswer,
    explanation: String(raw.explanation ?? raw.rationale ?? raw.reason ?? '').trim(),
    ...(raw.source ? { source: raw.source } : {}),
  };
}

/* Modal helper for creating/editing grammar topics (with JSON upload & editable preview) */
function openTopicEditModal(topic, onSave) {
  const isEdit = !!topic;
  const categories = [
    'Sentence Foundations', 'Parts of Speech', 'Nouns', 'Pronouns', 'Articles',
    'Determiners & Quantifiers', 'Adjectives', 'Verbs & Verb Forms', 'Be, Have & Do',
    'Tenses', 'Tense Sentence Forms', 'Subject-Verb Agreement', 'Questions', 'Negatives',
    'Prepositions', 'Adverbs', 'Conjunctions', 'Sentence Construction', 'Modal Verbs',
    'Gerunds & Infinitives', 'Phrases & Clauses', 'Active & Passive Voice',
    'Basic Conditionals', 'Basic Reported Speech', 'Punctuation & Capitalization',
    'Common Beginner Errors'
  ];

  // State for create mode (single or multi-topic) + editable preview phase
  let previewTopics = null;     // Array of { title, category, level, description, ruleSummary, videoUrl, unit, topicId, questions: [...] } when multi-topic
  let activePreviewTopicIdx = 0;
  let queuedQuestions = [];     // Normalized editable questions for single topic
  let fileTopicMeta = {};       // Optional unit/topicId preserved from uploaded file
  let activePhase = 'details';  // 'details' | 'preview'

  openModal(`
    <div style="display:flex;flex-direction:column;max-height:82vh;margin:-24px;">
      <!-- Sticky Header -->
      <div style="padding:18px 56px 14px 24px;border-bottom:1px solid var(--color-border);background:var(--color-surface);flex-shrink:0">
        <h3 style="margin:0 0 6px 0">${isEdit ? 'Edit Grammar Topic' : 'Add New Topic &amp; Questions'}</h3>
        ${!isEdit ? `
          <div class="row gap-xs" style="align-items:center;flex-wrap:wrap">
            <button type="button" class="btn btn-xs btn-primary" id="mt-tab-details">1. Topic &amp; File Upload</button>
            <button type="button" class="btn btn-xs btn-ghost" id="mt-tab-preview" style="border:1px solid var(--color-border)">2. Preview &amp; Edit Questions (<span id="mt-tab-q-count">0</span>)</button>
          </div>
        ` : ''}
      </div>

      <!-- Scrollable Middle Body -->
      <div style="padding:18px 24px;overflow-y:auto;flex:1;min-height:0" id="mt-modal-scroll-body">
        <!-- PHASE 1: TOPIC DETAILS & FILE UPLOAD -->
        <div id="mt-phase-details" class="col gap-md">
          ${!isEdit ? `
            <div class="card col gap-xs" style="padding:14px;background:var(--color-gem-soft);border:1px dashed var(--color-gem)">
              <div style="font-size:13.5px;font-weight:700;color:var(--color-gem-text)">Upload Topic &amp; Questions File (.json / .csv / .txt)</div>
              <div style="font-size:12px;color:var(--color-text-muted);line-height:1.45">
                Select a <strong>.json</strong> file (or CSV/TXT). All questions in the file will be parsed so you can preview and edit every question before saving.
              </div>
              <input type="file" id="mt-upload-file" accept=".json,application/json,.csv,text/csv,.tsv,.txt,.md" aria-label="Mt Upload File">
              <div id="mt-upload-status" style="font-size:12.5px;font-weight:600;color:var(--color-text-muted)"></div>
              <div id="mt-upload-cta" style="display:none;margin-top:4px">
                <button type="button" class="btn btn-primary btn-xs" id="mt-upload-preview-btn">Preview &amp; Edit Questions &rarr;</button>
              </div>
            </div>
          ` : ''}

          <div id="mt-single-topic-fields" class="col gap-md">
            <div>
              <label class="field-label">Topic Title</label>
              <input type="text" id="mt-title" value="${esc(topic?.title || '')}" placeholder="e.g. Mastering Tenses: Present, Past & Future" aria-label="e.g. Mastering Tenses: Present, Past & Future">
            </div>
            <div class="row gap-md">
              <div style="flex:1">
                <label class="field-label">Category</label>
                <select id="mt-category" aria-label="Mt Category">
                  ${categories.map(c => `<option value="${c}" ${topic?.category === c ? 'selected' : ''}>${c}</option>`).join('')}
                  ${topic?.category && !categories.includes(topic.category) ? `<option value="${esc(topic.category)}" selected>${esc(topic.category)}</option>` : ''}
                </select>
              </div>
              <div style="flex:1">
                <label class="field-label">Level</label>
                <select id="mt-level" aria-label="Mt Level">
                  <option value="Beginner" ${topic?.level === 'Beginner' ? 'selected' : ''}>Beginner</option>
                  <option value="Intermediate" ${topic?.level === 'Intermediate' ? 'selected' : ''}>Intermediate</option>
                  <option value="Advanced" ${topic?.level === 'Advanced' ? 'selected' : ''}>Advanced</option>
                </select>
              </div>
            </div>
            <div>
              <label class="field-label">Video URL (YouTube embed or watch link)</label>
              <input type="text" id="mt-video" value="${esc(topic?.videoUrl || '')}" placeholder="https://www.youtube.com/embed/84jVz0D-KkY" aria-label="https://www.youtube.com/embed/84jVz0D-KkY">
            </div>
            <div>
              <label class="field-label">Topic Description</label>
              <textarea id="mt-description" rows="2" placeholder="Overview of topic, learning objectives, and scope…" aria-label="Overview of topic, learning objectives, and scope">${esc(topic?.description || '')}</textarea>
            </div>
            <div>
              <label class="field-label">Rule Summary &amp; Grammar Tips</label>
              <textarea id="mt-rules" rows="2" placeholder="Key rules, examples, and bullet points…" aria-label="Key rules, examples, and bullet points">${esc(topic?.ruleSummary || '')}</textarea>
            </div>
          </div>
        </div>

        <!-- PHASE 2: EDITABLE PREVIEW OF ALL PARSED / MANUAL QUESTIONS -->
        <div id="mt-phase-preview" class="col gap-sm" style="display:none">
          <div class="row" style="align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-bottom:8px;border-bottom:1px solid var(--color-border)">
            <div id="mt-preview-summary" style="font-size:13px;font-weight:700;color:var(--color-text)"></div>
            <div class="row gap-xs" style="align-items:center">
              <select id="mt-preview-topic-select" style="display:none;max-width:220px;font-size:12.5px" aria-label="Mt Preview Topic Select"></select>
              <button type="button" class="btn btn-secondary btn-xs" id="mt-preview-add-q-btn">+ Add Question</button>
            </div>
          </div>
          <div id="mt-preview-list" class="col gap-sm"></div>
        </div>
      </div>

      <!-- Sticky Footer -->
      <div style="padding:14px 24px;border-top:1px solid var(--color-border);background:var(--color-surface);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;flex-shrink:0">
        <div>
          ${!isEdit ? `
            <button type="button" class="btn btn-outline btn-sm" id="mt-toggle-phase-btn">Preview &amp; Edit Questions (0)</button>
          ` : ''}
        </div>
        <div class="row gap-sm" style="align-items:center">
          <button type="button" class="btn btn-ghost btn-sm" id="mt-cancel-btn">Cancel</button>
          <button type="button" class="btn btn-primary btn-sm" id="mt-save-btn">${isEdit ? 'Save Changes' : 'Create Topic &amp; Save'}</button>
        </div>
      </div>
    </div>
  `, () => {
    const getTotalQuestionsCount = () => {
      if (previewTopics && previewTopics.length > 1) {
        return previewTopics.reduce((sum, t) => sum + (t.questions ? t.questions.length : 0), 0);
      }
      return queuedQuestions.length;
    };

    const getActiveQuestionsList = () => {
      if (previewTopics && previewTopics.length > 1) {
        const t = previewTopics[activePreviewTopicIdx];
        return t ? t.questions : [];
      }
      return queuedQuestions;
    };

    const updateCounts = () => {
      const total = getTotalQuestionsCount();
      const tabCnt = $('#mt-tab-q-count');
      if (tabCnt) tabCnt.textContent = String(total);
      const toggleBtn = $('#mt-toggle-phase-btn');
      if (toggleBtn) {
        toggleBtn.textContent = activePhase === 'details'
          ? `Preview & Edit Questions (${total})`
          : '← Back to Topic Details';
      }
    };

    const renderEditablePreview = () => {
      const listEl = $('#mt-preview-list');
      const summaryEl = $('#mt-preview-summary');
      const topicSelectEl = $('#mt-preview-topic-select');
      if (!listEl || !summaryEl) return;

      if (previewTopics && previewTopics.length > 1 && topicSelectEl) {
        topicSelectEl.style.display = 'inline-block';
        topicSelectEl.innerHTML = previewTopics.map((t, i) =>
          `<option value="${i}" ${i === activePreviewTopicIdx ? 'selected' : ''}>${i + 1}. ${esc(t.title)} (${t.questions.length} Qs)</option>`
        ).join('');
        topicSelectEl.onchange = () => {
          activePreviewTopicIdx = parseInt(topicSelectEl.value, 10) || 0;
          renderEditablePreview();
        };
      } else if (topicSelectEl) {
        topicSelectEl.style.display = 'none';
      }

      const activeList = getActiveQuestionsList();
      const activeTitle = previewTopics && previewTopics.length > 1
        ? previewTopics[activePreviewTopicIdx]?.title
        : ($('#mt-title')?.value.trim() || 'New Topic');

      summaryEl.innerHTML = `Editable Preview: <strong>${esc(activeTitle)}</strong> — ${activeList.length} Question${activeList.length === 1 ? '' : 's'}`;

      if (!activeList.length) {
        listEl.innerHTML = `
          <div class="card" style="padding:20px;text-align:center;color:var(--color-text-muted);font-size:13px">
            No questions parsed or added yet. Upload a JSON/CSV/TXT file on Step 1 or click <strong>+ Add Question</strong> above.
          </div>
        `;
        return;
      }

      listEl.innerHTML = activeList.map((q, idx) => `
        <div class="card col gap-xs" data-pq-idx="${idx}" style="padding:12px 14px;background:var(--color-surface-2);border-left:3px solid var(--color-primary)">
          <div class="row gap-xs" style="align-items:center;justify-content:space-between">
            <span class="pill voice" style="font-size:10.5px">Question ${idx + 1} of ${activeList.length}</span>
            <button type="button" class="btn btn-danger btn-xs" data-pq-del="${idx}">Remove</button>
          </div>
          <input type="text" class="pq-question" data-pq-idx="${idx}" value="${esc(q.question || '')}" placeholder="Question text" style="font-weight:600;font-size:13.5px" aria-label="Question text">
          <div class="grid grid-2" style="gap:6px">
            ${[0, 1, 2, 3].map(oIdx => `
              <div class="row gap-xs" style="align-items:center">
                <span style="font-size:12px;font-weight:700;width:18px;color:var(--color-text-muted)">${['A', 'B', 'C', 'D'][oIdx]}</span>
                <input type="text" class="pq-opt" data-pq-idx="${idx}" data-opt-idx="${oIdx}" value="${esc((q.options && q.options[oIdx]) || '')}" placeholder="Option ${['A', 'B', 'C', 'D'][oIdx]}" style="flex:1;font-size:13px" aria-label="Option ${['A', 'B', 'C', 'D'][oIdx]}">
              </div>
            `).join('')}
          </div>
          <div class="row gap-xs" style="align-items:center;flex-wrap:wrap">
            <label style="font-size:12px;font-weight:600;color:var(--color-text-muted)">Correct:</label>
            <select class="pq-correct" data-pq-idx="${idx}" style="width:120px;font-size:12.5px" aria-label="Input field">
              ${[0, 1, 2, 3].map(oIdx => `<option value="${oIdx}" ${Number(q.correctAnswer) === oIdx ? 'selected' : ''}>Option ${['A', 'B', 'C', 'D'][oIdx]}</option>`).join('')}
            </select>
            <input type="text" class="pq-exp" data-pq-idx="${idx}" value="${esc(q.explanation || '')}" placeholder="Explanation (optional)" style="flex:1;min-width:180px;font-size:12.5px" aria-label="Explanation (optional)">
          </div>
        </div>
      `).join('');

      listEl.querySelectorAll('.pq-question').forEach(inp => {
        inp.oninput = () => {
          const i = parseInt(inp.dataset.pqIdx, 10);
          if (activeList[i]) activeList[i].question = inp.value;
        };
      });
      listEl.querySelectorAll('.pq-opt').forEach(inp => {
        inp.oninput = () => {
          const i = parseInt(inp.dataset.pqIdx, 10);
          const o = parseInt(inp.dataset.optIdx, 10);
          if (activeList[i]) {
            if (!Array.isArray(activeList[i].options)) activeList[i].options = ['', '', '', ''];
            activeList[i].options[o] = inp.value;
          }
        };
      });
      listEl.querySelectorAll('.pq-correct').forEach(sel => {
        sel.onchange = () => {
          const i = parseInt(sel.dataset.pqIdx, 10);
          if (activeList[i]) activeList[i].correctAnswer = parseInt(sel.value, 10);
        };
      });
      listEl.querySelectorAll('.pq-exp').forEach(inp => {
        inp.oninput = () => {
          const i = parseInt(inp.dataset.pqIdx, 10);
          if (activeList[i]) activeList[i].explanation = inp.value;
        };
      });
      listEl.querySelectorAll('[data-pq-del]').forEach(btn => {
        btn.onclick = () => {
          const i = parseInt(btn.dataset.pqDel, 10);
          activeList.splice(i, 1);
          updateCounts();
          renderEditablePreview();
        };
      });
    };

    const setPhase = (phase) => {
      activePhase = phase;
      const detailsPane = $('#mt-phase-details');
      const previewPane = $('#mt-phase-preview');
      const tabDetails = $('#mt-tab-details');
      const tabPreview = $('#mt-tab-preview');
      const scrollBody = $('#mt-modal-scroll-body');

      if (phase === 'preview') {
        if (detailsPane) detailsPane.style.display = 'none';
        if (previewPane) previewPane.style.display = 'flex';
        if (tabDetails) { tabDetails.classList.remove('btn-primary'); tabDetails.classList.add('btn-ghost'); tabDetails.style.border = '1px solid var(--color-border)'; }
        if (tabPreview) { tabPreview.classList.remove('btn-ghost'); tabPreview.classList.add('btn-primary'); tabPreview.style.border = 'none'; }
        renderEditablePreview();
      } else {
        if (detailsPane) detailsPane.style.display = 'flex';
        if (previewPane) previewPane.style.display = 'none';
        if (tabDetails) { tabDetails.classList.remove('btn-ghost'); tabDetails.classList.add('btn-primary'); tabDetails.style.border = 'none'; }
        if (tabPreview) { tabPreview.classList.remove('btn-primary'); tabPreview.classList.add('btn-ghost'); tabPreview.style.border = '1px solid var(--color-border)'; }
      }
      if (scrollBody) scrollBody.scrollTop = 0;
      updateCounts();
    };

    $('#mt-cancel-btn').onclick = closeModal;

    if (!isEdit) {
      const tabDetails = $('#mt-tab-details');
      const tabPreview = $('#mt-tab-preview');
      const toggleBtn = $('#mt-toggle-phase-btn');
      if (tabDetails) tabDetails.onclick = () => setPhase('details');
      if (tabPreview) tabPreview.onclick = () => setPhase('preview');
      if (toggleBtn) toggleBtn.onclick = () => setPhase(activePhase === 'details' ? 'preview' : 'details');

      const addPreviewQBtn = $('#mt-preview-add-q-btn');
      if (addPreviewQBtn) {
        addPreviewQBtn.onclick = () => {
          const activeList = getActiveQuestionsList();
          activeList.push({ question: '', options: ['', '', '', ''], correctAnswer: 0, explanation: '' });
          updateCounts();
          renderEditablePreview();
          const scrollBody = $('#mt-modal-scroll-body');
          if (scrollBody) scrollBody.scrollTop = scrollBody.scrollHeight;
        };
      }

      const fileInput = $('#mt-upload-file');
      if (fileInput) {
        fileInput.onchange = async () => {
          const file = fileInput.files[0];
          const statusEl = $('#mt-upload-status');
          if (!file) return;
          try {
            statusEl.style.color = 'var(--color-text-muted)';
            statusEl.textContent = 'Parsing entire file…';
            const parsed = await parseTopicUploadFile(file);
            if (!parsed.topics || !parsed.topics.length) {
              throw new Error('Could not find topic or question entries in this file');
            }

            if (parsed.topics.length > 1) {
              previewTopics = parsed.topics.map(t => ({
                ...t,
                questions: (t.questions || []).map(normalizeClientQuestion),
              }));
              activePreviewTopicIdx = 0;
              queuedQuestions = [];
              fileTopicMeta = {};
              const totalQs = previewTopics.reduce((acc, t) => acc + t.questions.length, 0);
              statusEl.style.color = 'var(--color-success-text)';
              statusEl.textContent = `Parsed ${previewTopics.length} topics and all ${totalQs} questions. Click "Preview & Edit Questions (${totalQs})" to review or edit before saving.`;
              const singleFields = $('#mt-single-topic-fields');
              if (singleFields) singleFields.style.display = 'none';
            } else {
              previewTopics = null;
              const singleFields = $('#mt-single-topic-fields');
              if (singleFields) singleFields.style.display = 'flex';
              const tData = parsed.topics[0];
              queuedQuestions = (Array.isArray(tData.questions) ? tData.questions : []).map(normalizeClientQuestion);
              fileTopicMeta = {
                ...(tData.unit ? { unit: tData.unit } : {}),
                ...(tData.topicId ? { topicId: tData.topicId } : {}),
              };

              if (tData.title) $('#mt-title').value = tData.title;
              if (tData.category) {
                const catSelect = $('#mt-category');
                const matchedOpt = Array.from(catSelect.options).find(o => o.value.toLowerCase() === tData.category.toLowerCase());
                if (matchedOpt) {
                  catSelect.value = matchedOpt.value;
                } else {
                  const opt = document.createElement('option');
                  opt.value = tData.category;
                  opt.textContent = tData.category;
                  catSelect.appendChild(opt);
                  catSelect.value = tData.category;
                }
              }
              if (tData.level && ['Beginner', 'Intermediate', 'Advanced'].includes(tData.level)) {
                $('#mt-level').value = tData.level;
              }
              if (tData.videoUrl) $('#mt-video').value = tData.videoUrl;
              if (tData.description) $('#mt-description').value = tData.description;
              if (tData.ruleSummary) $('#mt-rules').value = tData.ruleSummary;

              statusEl.style.color = 'var(--color-success-text)';
              statusEl.textContent = `Parsed topic "${tData.title || $('#mt-title').value}" with all ${queuedQuestions.length} questions.`;
            }
            const ctaWrap = $('#mt-upload-cta');
            const ctaBtn = $('#mt-upload-preview-btn');
            if (ctaWrap && ctaBtn) {
              ctaWrap.style.display = 'block';
              ctaBtn.textContent = `Preview & Edit All ${getTotalQuestionsCount()} Questions →`;
              ctaBtn.onclick = () => setPhase('preview');
            }
            updateCounts();
          } catch (err) {
            previewTopics = null;
            const ctaWrap = $('#mt-upload-cta');
            if (ctaWrap) ctaWrap.style.display = 'none';
            statusEl.style.color = 'var(--color-error-text)';
            statusEl.textContent = err.message || 'Failed to parse uploaded file.';
            updateCounts();
          }
        };
      }
    }

    $('#mt-save-btn').onclick = async () => {
      const saveBtn = $('#mt-save-btn');
      try {
        if (!isEdit && previewTopics && previewTopics.length > 1) {
          saveBtn.disabled = true;
          saveBtn.textContent = 'Importing topics…';
          const res = await Api.adminImportGrammarTopics({ topics: previewTopics });
          toast(`Imported ${res.createdTopicsCount} topics and ${res.createdQuestionsCount} questions!`, 'sprout');
          closeModal();
          if (onSave) onSave();
          return;
        }

        const title = $('#mt-title').value.trim();
        const category = $('#mt-category').value;
        const payload = {
          title,
          category,
          level: $('#mt-level').value,
          videoUrl: $('#mt-video').value.trim(),
          description: $('#mt-description').value.trim() || (title ? `Practice questions and exercises on ${title} (${category}).` : ''),
          ruleSummary: $('#mt-rules').value.trim() || (title ? `Core principles and usage guidelines for ${title}.` : ''),
          ...fileTopicMeta,
          ...(!isEdit && queuedQuestions.length ? { questions: queuedQuestions } : {}),
        };
        if (!payload.title) {
          toast('Topic Title is required', 'amber');
          setPhase('details');
          return;
        }
        saveBtn.disabled = true;
        saveBtn.textContent = isEdit ? 'Saving…' : 'Creating…';

        if (isEdit) {
          await Api.adminUpdateGrammarTopic(topic._id, payload);
          toast('Topic updated successfully');
        } else {
          const created = await Api.adminCreateGrammarTopic(payload);
          const qCreated = created.questions ? created.questions.length : 0;
          toast(`Topic "${created.title}" created${qCreated ? ` with ${qCreated} questions` : ''}!`, 'sprout');
        }
        closeModal();
        if (onSave) onSave();
      } catch (err) {
        saveBtn.disabled = false;
        saveBtn.textContent = isEdit ? 'Save Changes' : 'Create Topic & Save';
        apiError(err);
      }
    };
  }, { maxWidth: '820px', width: '92vw', overflow: 'hidden' });
}

/* Modal helper for managing Question Bank for a topic */
function openQuestionBankModal(topic, onChange) {
  function renderContent() {
    const qListHtml = topic.questions.map((q, idx) => `
      <div class="card" style="padding:14px;margin-bottom:10px;border-left:3px solid var(--color-success);background:var(--color-surface-2)">
        <div class="row gap-xs" style="align-items:flex-start;margin-bottom:6px">
          <span class="pill sprout" style="font-size:10.5px">Q${idx + 1}</span>
          <strong style="font-size:14px;flex:1">${esc(q.question)}</strong>
          <button class="btn btn-danger btn-sm" style="padding:2px 8px;font-size:11px" data-del-q="${q._id}">Delete</button>
        </div>
        <div style="font-size:12.5px;color:var(--color-text-muted);margin-bottom:6px">
          Options: ${q.options.map((opt, oIdx) => `<span style="${oIdx === q.correctAnswer ? 'color:var(--color-success-text);font-weight:700' : ''}">${['A','B','C','D'][oIdx]}: ${esc(opt)}</span>`).join(' · ')}
        </div>
        <div style="font-size:12px;color:var(--color-text-muted)">💡 Explanation: ${esc(q.explanation)}</div>
      </div>
    `).join('');

    openModal(`
      <h3 style="margin-bottom:6px">Question Bank: ${esc(topic.title)}</h3>
      <p style="font-size:12.5px;color:var(--color-text-muted);margin-bottom:14px">Total Questions in Bank: <strong>${topic.questions.length}</strong> (Students take 10 randomized MCQs per test attempt).</p>

      <div class="card col gap-sm" style="padding:16px;margin-bottom:16px;background:var(--color-gem-soft);border:1px solid var(--color-gem)">
        <div style="font-size:14px;font-weight:700;color:var(--color-gem-text)">Append Questions to "${esc(topic.title)}"</div>
        <div style="font-size:12.5px;color:var(--color-text-muted);line-height:1.5">Questions uploaded here are added to this existing topic. To create a separate new topic from a JSON file, use <strong>+ Add New Topic</strong> on the Content Library page.</div>
        <input type="file" id="mq-import-file" accept=".csv,application/json,.json,text/csv" aria-label="Mq Import File">
        <div class="row gap-sm" style="align-items:center;flex-wrap:wrap">
          <button class="btn btn-primary btn-action btn-sm" id="mq-import-btn">Import Questions</button>
          <span id="mq-import-status" style="font-size:12px;color:var(--color-text-muted)"></span>
        </div>
      </div>

      <!-- Add New Question Form -->
      <div class="card col gap-sm" style="padding:16px;margin-bottom:16px;background:var(--color-primary-soft);border:1px solid var(--color-primary)">
        <div style="font-size:14px;font-weight:700;color:var(--color-primary)">+ Add New MCQ Question</div>
        <div>
          <label class="field-label">Question Text</label>
          <input type="text" id="mq-question" placeholder="e.g. She ___ to class every morning." aria-label="e.g. She ___ to class every morning.">
        </div>
        <div class="grid grid-2" style="gap:8px">
          <div><label class="field-label">Option A</label><input type="text" id="mq-opt-0" placeholder="Option A text" aria-label="Option A text"></div>
          <div><label class="field-label">Option B</label><input type="text" id="mq-opt-1" placeholder="Option B text" aria-label="Option B text"></div>
          <div><label class="field-label">Option C</label><input type="text" id="mq-opt-2" placeholder="Option C text" aria-label="Option C text"></div>
          <div><label class="field-label">Option D</label><input type="text" id="mq-opt-3" placeholder="Option D text" aria-label="Option D text"></div>
        </div>
        <div class="row gap-md">
          <div style="flex:1">
            <label class="field-label">Correct Option</label>
            <select id="mq-correct" aria-label="Mq Correct">
              <option value="0">Option A</option>
              <option value="1">Option B</option>
              <option value="2">Option C</option>
              <option value="3">Option D</option>
            </select>
          </div>
        </div>
        <div>
          <label class="field-label">Explanation</label>
          <input type="text" id="mq-explanation" placeholder="Explanation for correct choice…" aria-label="Explanation for correct choice">
        </div>
        <button class="btn btn-primary btn-action btn-sm" id="mq-add-btn" style="margin-top:6px">+ Add Question to Bank</button>
      </div>

      <div style="max-height:280px;overflow-y:auto;padding-right:4px">
        ${qListHtml || '<div style="font-size:13px;color:var(--color-text-muted)">No questions in this question bank yet. Add one above!</div>'}
      </div>
    `, () => {
      $('#mq-import-btn').onclick = async () => {
        const file = $('#mq-import-file').files[0];
        const status = $('#mq-import-status');
        if (!file) {
          toast('Choose a CSV or JSON question file first', 'amber');
          return;
        }

        try {
          const questions = await parseQuestionImportFile(file);
          if (!questions.length) throw new Error('No question rows found in this file');
          status.textContent = `Importing ${questions.length} questions…`;
          const res = await Api.adminImportGrammarQuestions(topic._id, questions);
          status.textContent = `Added ${res.created}; skipped ${res.skipped}.`;
          toast(`${res.created} questions added to the bank`, 'sprout');
          closeModal();
          openQuestionBankModal(res.topic, onChange);
          if (onChange) onChange();
        } catch (err) {
          status.textContent = err.message || 'Import failed.';
          apiError(err);
        }
      };

      $('#mq-add-btn').onclick = async () => {
        const question = $('#mq-question').value.trim();
        const options = [
          $('#mq-opt-0').value.trim(),
          $('#mq-opt-1').value.trim(),
          $('#mq-opt-2').value.trim(),
          $('#mq-opt-3').value.trim(),
        ];
        const correctAnswer = parseInt($('#mq-correct').value, 10);
        const explanation = $('#mq-explanation').value.trim();

        if (!question || options.some(o => !o) || !explanation) {
          toast('Question text, all 4 options, and explanation are required', 'amber');
          return;
        }

        try {
          const updatedTopic = await Api.adminAddGrammarQuestion(topic._id, { question, options, correctAnswer, explanation });
          toast('Question added to Question Bank!');
          closeModal();
          openQuestionBankModal(updatedTopic, onChange);
          if (onChange) onChange();
        } catch (err) { apiError(err); }
      };

      document.querySelectorAll('[data-del-q]').forEach(btn => {
        btn.onclick = async () => {
          if (!confirm('Delete this question from question bank?')) return;
          try {
            const updatedTopic = await Api.adminDeleteGrammarQuestion(topic._id, btn.dataset.delQ);
            toast('Question deleted');
            closeModal();
            openQuestionBankModal(updatedTopic, onChange);
            if (onChange) onChange();
          } catch (err) { apiError(err); }
        };
      });
    });
  }

  renderContent();
}

function deriveTitleFromFileName(fileName) {
  let base = String(fileName || 'New Topic').replace(/\.[^.]+$/, '');
  base = base.replace(/(?:[_-]\d+)?(?:[_-](?:mcq|mcqs|questions|qbank|quiz|test))+$/gi, '');
  base = base.replace(/[_-]+/g, ' ').trim();
  if (!base) return 'New Topic';
  return base.replace(/\b\w/g, (c) => c.toUpperCase());
}

function deriveCategoryFromUnit(unitStr) {
  if (!unitStr || typeof unitStr !== 'string') return '';
  const parts = unitStr.split(/—|--|-/).map((s) => s.trim()).filter(Boolean);
  if (parts.length > 1) {
    return parts[parts.length - 1]
      .toLowerCase()
      .split(/\s+/)
      .map((w) => (['&', 'and', 'of', 'in', 'for'].includes(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
      .join(' ');
  }
  return '';
}

function normalizeParsedTopicObject(raw, fallbackTitle) {
  const title = String(raw.title || raw.topicName || raw.name || fallbackTitle || '').trim();
  const unit = raw.unit ? String(raw.unit).trim() : '';
  const category = String(raw.category || deriveCategoryFromUnit(unit) || '').trim();
  const level = raw.level ? String(raw.level).trim() : '';
  const description = String(raw.description || '').trim();
  const ruleSummary = String(raw.ruleSummary || raw.rules || '').trim();
  const videoUrl = String(raw.videoUrl || '').trim();
  const questions = Array.isArray(raw.questions) ? raw.questions : [];
  return {
    ...(raw.topicId !== undefined ? { topicId: raw.topicId } : {}),
    ...(unit ? { unit } : {}),
    title,
    category,
    level,
    description,
    ruleSummary,
    videoUrl,
    questions,
  };
}

function parseTxtMcqFile(text, fallbackTitle) {
  const lines = text.split(/\r?\n/);
  const meta = { title: '', category: '', level: '', description: '', ruleSummary: '' };
  const questions = [];
  let current = null;

  const flushCurrent = () => {
    if (current && current.question && current.options.filter(Boolean).length === 4) {
      questions.push({
        question: current.question,
        options: current.options,
        correctAnswer: current.correctAnswer !== undefined ? current.correctAnswer : 0,
        explanation: current.explanation || '',
      });
    }
    current = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (!current) {
      const metaMatch = line.match(/^(topic|title|category|level|description|rules?|ruleSummary)\s*:\s*(.+)$/i);
      if (metaMatch) {
        const key = metaMatch[1].toLowerCase();
        const val = metaMatch[2].trim();
        if (key === 'topic' || key === 'title') meta.title = val;
        else if (key === 'category') meta.category = val;
        else if (key === 'level') meta.level = val;
        else if (key === 'description') meta.description = val;
        else if (key.startsWith('rule')) meta.ruleSummary = val;
        continue;
      }
    }

    const optMatch = line.match(/^([A-Da-d])[\)\.\:]\s+(.+)$/);
    if (optMatch && current) {
      const idx = ['A', 'B', 'C', 'D'].indexOf(optMatch[1].toUpperCase());
      current.options[idx] = optMatch[2].trim();
      continue;
    }

    const ansMatch = line.match(/^(?:correct\s*answer|correct\s*option|answer|ans|correct)\s*:\s*(.+)$/i);
    if (ansMatch && current) {
      current.correctAnswer = ansMatch[1].trim();
      continue;
    }

    const expMatch = line.match(/^(?:explanation|reason|rationale)\s*:\s*(.+)$/i);
    if (expMatch && current) {
      current.explanation = expMatch[1].trim();
      continue;
    }

    const qMatch = line.match(/^(?:Q?\d+[\.\)\:]|Question\s*\d*\s*:)\s*(.+)$/i);
    if (qMatch) {
      flushCurrent();
      current = { question: qMatch[1].trim(), options: ['', '', '', ''], correctAnswer: undefined, explanation: '' };
      continue;
    }

    if (!current) {
      current = { question: line, options: ['', '', '', ''], correctAnswer: undefined, explanation: '' };
    }
  }
  flushCurrent();

  return {
    topics: [{
      title: meta.title || fallbackTitle,
      category: meta.category,
      level: meta.level,
      description: meta.description,
      ruleSummary: meta.ruleSummary,
      questions,
    }],
  };
}

async function parseTopicUploadFile(file) {
  const text = (await file.text()).replace(/^\uFEFF/, '');
  const lowerName = file.name.toLowerCase();
  const fallbackTitle = deriveTitleFromFileName(file.name);

  if (lowerName.endsWith('.json') || text.trim().startsWith('{') || text.trim().startsWith('[')) {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) {
      if (!parsed.length) return { topics: [] };
      const looksLikeTopics = parsed.every((item) => item && typeof item === 'object' && Array.isArray(item.questions));
      if (looksLikeTopics) {
        return { topics: parsed.map((t, idx) => normalizeParsedTopicObject(t, `${fallbackTitle} ${idx + 1}`)) };
      }
      return { topics: [normalizeParsedTopicObject({ title: fallbackTitle, questions: parsed }, fallbackTitle)] };
    }
    if (parsed && typeof parsed === 'object') {
      if (Array.isArray(parsed.topics)) {
        return { topics: parsed.topics.map((t, idx) => normalizeParsedTopicObject(t, `${fallbackTitle} ${idx + 1}`)) };
      }
      return { topics: [normalizeParsedTopicObject(parsed, fallbackTitle)] };
    }
    throw new Error('Unsupported JSON structure');
  }

  if (lowerName.endsWith('.txt') || lowerName.endsWith('.md')) {
    return parseTxtMcqFile(text, fallbackTitle);
  }

  // CSV / TSV
  const delimiter = lowerName.endsWith('.tsv') ? '\t' : ',';
  const rows = parseCsvRows(text, delimiter);
  if (rows.length < 2) return { topics: [] };
  const headers = rows[0].map((h) => h.trim());
  const objects = rows.slice(1)
    .filter((row) => row.some((cell) => cell.trim()))
    .map((row) => Object.fromEntries(headers.map((header, index) => [header, (row[index] || '').trim()])));

  // Group by topic title if the CSV specifies topic/title columns; otherwise single topic
  const groups = new Map();
  for (const row of objects) {
    const tName = row.title || row.topicName || row.topic || fallbackTitle;
    if (!groups.has(tName)) {
      groups.set(tName, {
        title: tName,
        category: row.category || '',
        level: row.level || '',
        description: row.description || '',
        ruleSummary: row.ruleSummary || row.rules || '',
        videoUrl: row.videoUrl || '',
        questions: [],
      });
    }
    groups.get(tName).questions.push(row);
  }
  return { topics: Array.from(groups.values()) };
}

async function parseQuestionImportFile(file) {
  const parsed = await parseTopicUploadFile(file);
  if (!parsed.topics || !parsed.topics.length) return [];
  return parsed.topics.flatMap((t) => t.questions || []);
}

function parseCsvRows(text, delimiter = ',') {
  const rows = [];
  let row = [];
  let value = '';
  let quoted = false;

  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (char === '"') {
      if (quoted && text[index + 1] === '"') {
        value += '"';
        index++;
      } else quoted = !quoted;
    } else if (char === delimiter && !quoted) {
      row.push(value);
      value = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[index + 1] === '\n') index++;
      row.push(value);
      rows.push(row);
      row = [];
      value = '';
    } else value += char;
  }
  if (value || row.length) {
    row.push(value);
    rows.push(row);
  }
  return rows;
}

VIEW_RENDERERS['a-health'] = async (mount) => {
  let stats = { students: 0, teachers: 0, attemptsLast30Days: 0, totalPassages: 0, totalVocab: 0, services: [] };
  let tutorLogs = [];
  let liveTasks = { readAloud: [], situational: [] };

  try {
    const [st, logs, tasks] = await Promise.all([
      Api.adminStats(),
      Api.adminTutorLogs(),
      Api.adminLiveTasks(),
    ]);
    stats = st;
    tutorLogs = logs;
    liveTasks = tasks;
  } catch (err) { console.error('Failed to load admin monitoring data', err); }

  const chatLogsHtml = tutorLogs.length
    ? tutorLogs.map((l) => `
        <div style="padding:10px 12px;border-bottom:1px solid var(--color-border);background:${l.role==='assistant'?'var(--color-primary-soft)':'transparent'}">
          <div class="row gap-sm" style="margin-bottom:4px;align-items:center">
            <span class="pill ${l.role==='user'?'voice':'sprout'}" style="font-size:10px;font-weight:700">${l.role==='user'?'STUDENT QUESTION':'AI TUTOR RESPONSE'}</span>
            ${l.verification?.verdict ? `<span class="pill ${l.verification.wasCorrected?'amber':l.verification.isCorrect!==false?'sprout':'coral'}" style="font-size:9.5px;font-weight:700">${l.verification.wasCorrected?'🔄 AUTO-CORRECTED':l.verification.isCorrect!==false?'🛡️ VERIFIED':'⚠️ REVISED'}</span>` : ''}
            <strong>${esc(l.userName || 'Student')}</strong>
            <span style="font-size:11.5px;color:var(--color-text-muted)">(${esc(l.userEmail || '')})</span>
            <span class="pill amber" style="font-size:10px">${l.department || 'CSE'}</span>
            <div class="spacer"></div>
            <span style="font-size:11px;color:var(--color-text-muted)">${timeAgo(l.createdAt)}</span>
          </div>
          <div style="font-size:13px;color:var(--color-text);margin-bottom:4px">${esc(l.text)}</div>
          ${l.correction ? `<div style="font-size:12px;color:var(--color-error-text);font-weight:600">💡 Auto-Correction: ${esc(l.correction)}</div>` : ''}
          ${l.sources && l.sources.length > 0 ? `<div style="font-size:11px;color:var(--color-gem-text)">🌐 Cited Sources: ${l.sources.map(s => esc(s.title)).join(' · ')}</div>` : ''}
          ${l.liveTaskSnapshot ? `<div style="font-size:11px;color:var(--color-text-muted);margin-top:2px">Live Task Snapshot: ${l.liveTaskSnapshot.xp || 0} XP · ${l.liveTaskSnapshot.level || 'Beginner'} · ${l.liveTaskSnapshot.vocabMastered || 0} Vocab Mastered</div>` : ''}
        </div>
      `).join('')
    : '<div style="padding:16px;color:var(--color-text-muted);font-size:13px">No student chatbot interactions logged yet.</div>';

  mount.innerHTML = `
    <div class="grid grid-4" style="margin-bottom:20px">
      <div class="card"><div class="eyebrow">Students</div><h2 style="font-size:22px">${stats.students}</h2></div>
      <div class="card"><div class="eyebrow">Teachers</div><h2 style="font-size:22px">${stats.teachers}</h2></div>
      <div class="card"><div class="eyebrow">Attempts (30d)</div><h2 style="font-size:22px">${stats.attemptsLast30Days}</h2></div>
      <div class="card"><div class="eyebrow">Content items</div><h2 style="font-size:22px">${stats.totalPassages + stats.totalVocab}</h2></div>
    </div>

    <div class="card" style="margin-bottom:20px;border-left:4px solid var(--color-success)">
      <div class="row" style="margin-bottom:12px;align-items:center">
        <div>
          <div class="section-title" style="margin:0">${ICONS.message} Live AI Chatbot &amp; Student Task Monitor</div>
          <div style="font-size:12.5px;color:var(--color-text-muted)">Real-time feed of all student questions, live task snapshots, and AI responses.</div>
        </div>
        <div class="spacer"></div>
        <button class="btn btn-ghost btn-sm" id="refresh-admin-logs-btn">${ICONS.activity} Refresh Live Logs</button>
      </div>
      <div style="max-height:420px;overflow-y:auto;border:1px solid var(--color-border);border-radius:8px">
        ${chatLogsHtml}
      </div>
    </div>

    <div class="card">
      <div class="section-title">${ICONS.activity} Service &amp; Private Engine Status</div>
      ${stats.services.map(s=>`
        <div class="row gap-sm" style="padding:10px 0;border-bottom:1px solid var(--color-border)">
          <span class="status-dot ${s.status.includes('operational')?'ok':s.status.includes('not')?'off':'warn'}"></span>
          <div style="flex:1;font-size:13.5px">${esc(s.name)}</div>
          <div style="font-size:12px;color:var(--color-text-muted)">${esc(s.status)}</div>
        </div>`).join('')}
    </div>
  `;

  $('#refresh-admin-logs-btn').onclick = () => setView('a-health');

  const discoverAdminMount = document.createElement('div');
  mount.appendChild(discoverAdminMount);
  if (window.LinGrowDiscover && window.LinGrowDiscover.admin) {
    window.LinGrowDiscover.admin.renderAdminDiscoverPanel(discoverAdminMount);
  }
};

/* modal helper shared across admin views */
function openModal(html, after, modalStyles = {}){
  const existing = document.querySelector('.modal-overlay');
  if (existing) existing.remove();
  const overlay = el(`<div class="modal-overlay"><div class="modal">${html}<button class="icon-btn" id="modal-close" style="position:absolute;top:16px;right:16px;z-index:2">${ICONS.x}</button></div></div>`);
  const modalBox = overlay.querySelector('.modal');
  modalBox.style.position = 'relative';
  Object.assign(modalBox.style, modalStyles);
  document.body.appendChild(overlay);
  $('#modal-close').onclick = closeModal;
  overlay.onclick = (e)=>{ if (e.target===overlay) closeModal(); };
  if (after) after();
}
function closeModal(){ const o = document.querySelector('.modal-overlay'); if (o) o.remove(); }

/* =========================================================================
   Scholar's Citadel: Passage Library, Review Queue & Interest Taxonomy Manager
   ========================================================================= */
async function renderReadingLibraryManager(container) {
  if (!container) return;
  const state = container._readingState || {
    filter: 'all', // 'all' | 'review' | 'flagged' | 'approved' | 'retired' | 'ai'
    tier: '',
    interest: '',
    q: '',
  };
  container._readingState = state;

  container.innerHTML = `<div class="card"><div style="font-size:13px;color:var(--color-text-muted)">Loading Scholar's Citadel Library…</div></div>`;

  try {
    const query = { limit: 60 };
    if (state.filter === 'review') query.needsReview = 'true';
    else if (state.filter === 'flagged') query.flagged = 'true';
    else if (state.filter === 'approved') query.status = 'approved';
    else if (state.filter === 'retired') query.status = 'retired';
    else if (state.filter === 'ai') query.source = 'ai_generated';
    if (state.tier) query.tier = state.tier;
    if (state.interest) query.interest = state.interest;
    if (state.q) query.q = state.q;

    const [passagesRes, taxRes] = await Promise.all([
      Api.readingAdminPassages(query),
      Api.getInterestTaxonomy().catch(() => ({ categories: [] })),
    ]);

    const passages = passagesRes?.passages || [];
    const categories = taxRes?.categories || [];
    const taxMap = Object.fromEntries(categories.map((c) => [c.key, c]));

    container.innerHTML = `
      <div class="card" style="border-left:4px solid #0EA5E9">
        <div class="row" style="margin-bottom:14px;align-items:center;flex-wrap:wrap;gap:10px">
          <div style="flex:1;min-width:240px">
            <div class="section-title" style="margin-bottom:2px">${ICONS.library} Scholar's Citadel · Reading Passages &amp; Interest Taxonomy</div>
            <div style="font-size:12.5px;color:var(--color-text-muted)">Create, edit, approve/retire passages, inspect flagged/AI-generated items &amp; extend reading interests.</div>
          </div>
          <div class="row gap-sm" style="flex-wrap:wrap">
            <button type="button" class="btn btn-ghost btn-sm" id="rc-add-interest-btn">+ Add Interest Realm</button>
            <button type="button" class="btn btn-primary btn-sm" id="rc-new-passage-btn">+ New Passage</button>
          </div>
        </div>

        <div class="row gap-sm" style="margin-bottom:12px;flex-wrap:wrap">
          <select id="rc-filter-status" style="width:165px;padding:6px 8px;font-size:12.5px" aria-label="Filter status">
            <option value="all" ${state.filter === 'all' ? 'selected' : ''}>All Passages</option>
            <option value="review" ${state.filter === 'review' ? 'selected' : ''}>Needs Review / Flagged</option>
            <option value="flagged" ${state.filter === 'flagged' ? 'selected' : ''}>Student Flagged</option>
            <option value="ai" ${state.filter === 'ai' ? 'selected' : ''}>AI Generated</option>
            <option value="approved" ${state.filter === 'approved' ? 'selected' : ''}>Approved</option>
            <option value="retired" ${state.filter === 'retired' ? 'selected' : ''}>Retired</option>
          </select>
          <select id="rc-filter-tier" style="width:130px;padding:6px 8px;font-size:12.5px" aria-label="Filter tier">
            <option value="">All Tiers</option>
            ${[1, 2, 3, 4, 5].map((t) => `<option value="${t}" ${String(state.tier) === String(t) ? 'selected' : ''}>Tier ${t}</option>`).join('')}
          </select>
          <select id="rc-filter-interest" style="width:190px;padding:6px 8px;font-size:12.5px" aria-label="Filter interest">
            <option value="">All Interest Realms (${categories.length})</option>
            ${categories.map((c) => `<option value="${esc(c.key)}" ${state.interest === c.key ? 'selected' : ''}>${esc(c.icon)} ${esc(c.label)}</option>`).join('')}
          </select>
          <input type="search" id="rc-search-q" value="${esc(state.q)}" placeholder="Search passages…" style="flex:1;min-width:160px;padding:6px 10px;font-size:12.5px" aria-label="Search q">
        </div>

        <div class="table-wrap" style="max-height:400px;overflow-y:auto">
          <table>
            <thead>
              <tr>
                <th>Passage Title</th>
                <th>Interest &amp; Tier</th>
                <th>Source / Stats</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${passages.length === 0 ? '<tr><td colspan="5" style="text-align:center;color:var(--color-text-muted)">No matching passages found.</td></tr>' : passages.map((p) => {
                const firstKey = (p.interestKeys && p.interestKeys[0]) || '';
                const cat = taxMap[firstKey] || { label: firstKey, icon: '📘' };
                const flags = p.qualityStats?.flagCount || 0;
                return `
                  <tr>
                    <td>
                      <div style="font-weight:700;font-size:13.5px">${esc(p.title)}</div>
                      <div style="font-size:11.5px;color:var(--color-text-muted)">${esc(p.subtopic || '')} · ${p.wordCount}w · ${p.questions?.length || 0} Qs</div>
                    </td>
                    <td style="font-size:12px">
                      <div>${esc(cat.icon)} ${esc(cat.label)}</div>
                      <span class="pill amber" style="font-size:10.5px">Tier ${p.tier} (${esc(p.cefr)})</span>
                    </td>
                    <td style="font-size:12px">
                      <span class="pill ${p.source === 'ai_generated' ? 'voice' : 'sprout'}" style="font-size:10.5px">${p.source === 'ai_generated' ? 'AI Verified' : 'Curated'}</span>
                      <div style="margin-top:4px;color:var(--color-text-muted)">Reads: ${p.qualityStats?.timesRead || 0} · Avg: ${p.qualityStats?.averageScore || 0}%${flags ? ` · 🚩 ${flags}` : ''}</div>
                    </td>
                    <td>
                      <span class="pill ${p.status === 'approved' ? 'sprout' : p.status === 'retired' ? 'coral' : 'amber'}" style="font-size:11px">${esc(p.status)}</span>
                      ${p.needsReview ? '<div style="font-size:10.5px;color:var(--color-warning-text);font-weight:700;margin-top:3px">Needs Review</div>' : ''}
                    </td>
                    <td>
                      <div class="row gap-xs" style="flex-wrap:wrap">
                        <button type="button" class="btn btn-ghost btn-sm" data-rc-edit="${esc(p._id)}">Edit</button>
                        ${p.status !== 'approved' || p.needsReview ? `<button type="button" class="btn btn-primary btn-sm" data-rc-approve="${esc(p._id)}">Approve</button>` : ''}
                        ${p.status !== 'retired' ? `<button type="button" class="btn btn-danger btn-sm" data-rc-retire="${esc(p._id)}">Retire</button>` : ''}
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.querySelector('#rc-filter-status')?.addEventListener('change', (e) => {
      state.filter = e.target.value;
      renderReadingLibraryManager(container);
    });
    container.querySelector('#rc-filter-tier')?.addEventListener('change', (e) => {
      state.tier = e.target.value;
      renderReadingLibraryManager(container);
    });
    container.querySelector('#rc-filter-interest')?.addEventListener('change', (e) => {
      state.interest = e.target.value;
      renderReadingLibraryManager(container);
    });
    container.querySelector('#rc-search-q')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        state.q = e.target.value.trim();
        renderReadingLibraryManager(container);
      }
    });
    container.querySelector('#rc-new-passage-btn')?.addEventListener('click', () => {
      openReadingPassageModal(null, categories, () => renderReadingLibraryManager(container));
    });
    container.querySelector('#rc-add-interest-btn')?.addEventListener('click', () => {
      openAddInterestRealmModal(() => renderReadingLibraryManager(container));
    });
    container.querySelectorAll('[data-rc-edit]').forEach((btn) => {
      btn.onclick = () => {
        const p = passages.find((x) => String(x._id) === btn.dataset.rcEdit);
        if (p) openReadingPassageModal(p, categories, () => renderReadingLibraryManager(container));
      };
    });
    container.querySelectorAll('[data-rc-approve]').forEach((btn) => {
      btn.onclick = async () => {
        try {
          await Api.readingAdminSetStatus(btn.dataset.rcApprove, { status: 'approved', needsReview: false, verified: true });
          toast('Passage approved!');
          renderReadingLibraryManager(container);
        } catch (err) { apiError(err); }
      };
    });
    container.querySelectorAll('[data-rc-retire]').forEach((btn) => {
      btn.onclick = async () => {
        try {
          await Api.readingAdminSetStatus(btn.dataset.rcRetire, { status: 'retired', needsReview: false });
          toast('Passage retired.');
          renderReadingLibraryManager(container);
        } catch (err) { apiError(err); }
      };
    });
  } catch (err) {
    container.innerHTML = `<div class="card"><p style="color:#EF4444">${esc(err.message)}</p></div>`;
  }
}

function openReadingPassageModal(existing, categories, onSave) {
  const isEdit = Boolean(existing);
  const defaultQuestions = (existing && Array.isArray(existing.questions) && existing.questions.length >= 4)
    ? existing.questions
    : [0, 1, 2, 3].map((i) => ({
        type: ['main_idea', 'detail', 'inference', 'vocab_in_context'][i],
        prompt: '',
        options: ['', '', '', ''],
        correctIndex: 0,
        explanation: '',
      }));

  openModal(`
    <h3 style="margin-bottom:10px">${isEdit ? 'Edit Reading Passage' : 'Create Curated Reading Passage'}</h3>
    <div style="max-height:72vh;overflow-y:auto;padding-right:6px" class="col gap-sm">
      <div><label class="field-label">Title</label><input type="text" id="rp-title" value="${esc(existing?.title || '')}" placeholder="Passage title" aria-label="Title"></div>
      <div class="grid grid-2" style="gap:8px">
        <div>
          <label class="field-label">Interest Realm</label>
          <select id="rp-interest" aria-label="Interest">
            ${(categories || []).map((c) => `<option value="${esc(c.key)}" ${existing?.interestKeys?.[0] === c.key ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="field-label">Tier (1–5 / A1–C1)</label>
          <select id="rp-tier" aria-label="Tier">
            <option value="1" ${existing?.tier === 1 ? 'selected' : ''}>Tier 1 (A1 · 75–130w)</option>
            <option value="2" ${!existing || existing?.tier === 2 ? 'selected' : ''}>Tier 2 (A2 · 95–155w)</option>
            <option value="3" ${existing?.tier === 3 ? 'selected' : ''}>Tier 3 (B1 · 160–290w)</option>
            <option value="4" ${existing?.tier === 4 ? 'selected' : ''}>Tier 4 (B2 · 160–390w)</option>
            <option value="5" ${existing?.tier === 5 ? 'selected' : ''}>Tier 5 (C1 · 170–540w)</option>
          </select>
        </div>
      </div>
      <div><label class="field-label">Subtopic</label><input type="text" id="rp-subtopic" value="${esc(existing?.subtopic || '')}" placeholder="e.g. Cloud Architecture" aria-label="Subtopic"></div>
      <div><label class="field-label">Passage Body</label><textarea id="rp-body" rows="6" placeholder="Write original passage prose matching the selected tier band…" aria-label="Body">${esc(existing?.body || '')}</textarea></div>
      <div style="font-size:13px;font-weight:700;margin-top:6px">Questions (4 required)</div>
      ${defaultQuestions.slice(0, 4).map((q, idx) => `
        <div class="card card-2" style="padding:10px;background:var(--color-surface-2)">
          <div class="grid grid-2" style="gap:6px;margin-bottom:6px">
            <select data-rp-qtype="${idx}" aria-label="Question type">
              ${['main_idea', 'detail', 'inference', 'vocab_in_context', 'tf_ng', 'tone_purpose'].map((t) => `<option value="${t}" ${q.type === t ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
            <select data-rp-qans="${idx}" aria-label="Correct answer">
              ${[0, 1, 2, 3].map((ai) => `<option value="${ai}" ${q.correctIndex === ai ? 'selected' : ''}>Correct: Option ${['A', 'B', 'C', 'D'][ai]}</option>`).join('')}
            </select>
          </div>
          <input type="text" data-rp-qprompt="${idx}" value="${esc(q.prompt || '')}" placeholder="Question ${idx + 1} prompt" style="margin-bottom:6px" aria-label="Question prompt">
          <div class="grid grid-2" style="gap:6px;margin-bottom:6px">
            ${[0, 1, 2, 3].map((oi) => `<input type="text" data-rp-qopt="${idx}-${oi}" value="${esc(q.options?.[oi] || '')}" placeholder="Option ${['A', 'B', 'C', 'D'][oi]}" aria-label="Option text">`).join('')}
          </div>
          <input type="text" data-rp-qexp="${idx}" value="${esc(q.explanation || '')}" placeholder="Explanation" aria-label="Explanation">
        </div>
      `).join('')}
      <button type="button" class="btn btn-primary" id="rp-save-btn">${isEdit ? 'Save Passage Changes' : 'Create & Approve Passage'}</button>
    </div>
  `, () => {
    $('#rp-save-btn').onclick = async () => {
      try {
        const questions = [0, 1, 2, 3].map((idx) => ({
          type: document.querySelector(`[data-rp-qtype="${idx}"]`).value,
          prompt: document.querySelector(`[data-rp-qprompt="${idx}"]`).value,
          options: [0, 1, 2, 3].map((oi) => document.querySelector(`[data-rp-qopt="${idx}-${oi}"]`).value),
          correctIndex: Number(document.querySelector(`[data-rp-qans="${idx}"]`).value),
          explanation: document.querySelector(`[data-rp-qexp="${idx}"]`).value,
        }));
        const payload = {
          title: $('#rp-title').value,
          subtopic: $('#rp-subtopic').value,
          interestKeys: [$('#rp-interest').value],
          tier: Number($('#rp-tier').value),
          body: $('#rp-body').value,
          questions,
          status: 'approved',
          needsReview: false,
        };
        if (isEdit) {
          await Api.readingAdminUpdatePassage(existing._id, payload);
          toast('Passage updated!');
        } else {
          await Api.readingAdminCreatePassage(payload);
          toast('Passage created & approved!');
        }
        closeModal();
        if (onSave) onSave();
      } catch (err) {
        apiError(err);
      }
    };
  }, { maxWidth: '820px', width: '92vw' });
}

function openAddInterestRealmModal(onAdded) {
  openModal(`
    <h3 style="margin-bottom:10px">Extend Interest Taxonomy</h3>
    <div class="col gap-sm">
      <div><label class="field-label">Unique Key (slug)</label><input type="text" id="tax-key" placeholder="e.g. robotics-drones" aria-label="Key"></div>
      <div><label class="field-label">Display Label</label><input type="text" id="tax-label" placeholder="e.g. Robotics &amp; Drones" aria-label="Label"></div>
      <div><label class="field-label">Emoji Icon</label><input type="text" id="tax-icon" value="🤖" maxlength="8" aria-label="Icon"></div>
      <div><label class="field-label">Description</label><textarea id="tax-desc" rows="2" placeholder="Autonomous systems, sensors, and mechatronics…" aria-label="Desc"></textarea></div>
      <div><label class="field-label">Keywords (comma-separated, for free-text matching)</label><input type="text" id="tax-keywords" placeholder="robot, drone, sensor, automation" aria-label="Keywords"></div>
      <button type="button" class="btn btn-primary" id="tax-save-btn">Save Interest Realm</button>
    </div>
  `, () => {
    $('#tax-save-btn').onclick = async () => {
      try {
        await Api.addTaxonomyInterest({
          key: $('#tax-key').value,
          label: $('#tax-label').value,
          icon: $('#tax-icon').value,
          description: $('#tax-desc').value,
          keywords: $('#tax-keywords').value.split(',').map((s) => s.trim()).filter(Boolean),
        });
        toast('New interest realm added!');
        closeModal();
        if (onAdded) onAdded();
      } catch (err) { apiError(err); }
    };
  }, { maxWidth: '520px', width: '92vw' });
}

window.openReadingLibraryModal = function (onDone) {
  openModal(`<div id="modal-reading-lib-host"></div>`, () => {
    const host = document.getElementById('modal-reading-lib-host');
    renderReadingLibraryManager(host);
  }, { maxWidth: '980px', width: '95vw' });
};

