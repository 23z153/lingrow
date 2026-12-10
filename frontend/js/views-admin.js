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
      <input type="search" id="user-search" placeholder="Search users by name or email…" style="width:240px">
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
            <div><label class="field-label">Name</label><input type="text" id="me-name" value="${esc(u.name)}"></div>
            <div><label class="field-label">Email</label><input type="email" id="me-email" value="${esc(u.email)}"></div>
            <div><label class="field-label">Role</label>
              <select id="me-role">
                <option value="student" ${u.role==='student'?'selected':''}>Student</option>
                <option value="teacher" ${u.role==='teacher'?'selected':''}>Teacher</option>
                <option value="admin" ${u.role==='admin'?'selected':''}>Admin</option>
              </select>
            </div>
            <div><label class="field-label">Department</label><input type="text" id="me-dept" value="${esc(u.department||'')}"></div>
            <div id="me-sec-wrap" style="display:${u.role==='student'?'block':'none'}">
              <label class="field-label">Student Class / Section</label>
              <select id="me-sec">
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
      <div><label class="field-label">Full Name</label><input type="text" id="m-name" placeholder="e.g. Rahul Sharma" required></div>
      <div><label class="field-label">Email Address</label><input type="email" id="m-email" placeholder="student@college.edu" required></div>
      <div><label class="field-label">Password</label><input type="password" id="m-password" placeholder="Minimum 8 characters" required></div>
      <div><label class="field-label">Role</label>
        <select id="m-role">
          <option value="student">Student</option>
          <option value="teacher">Teacher</option>
          <option value="admin">Admin</option>
        </select>
      </div>
      <div><label class="field-label">Department</label><input type="text" id="m-dept" placeholder="e.g. CSE"></div>
      
      <div id="m-sec-wrap">
        <label class="field-label">Student Assigned Class / Section</label>
        <select id="m-sec" style="width:100%">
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
    <textarea id="m-csv" rows="8" placeholder="Rahul Sharma,rahul@college.edu,pass1234,student,CSE,A\nDr. Priya,priya@college.edu,pass1234,teacher,English,,A;B"></textarea>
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
          <select id="qb-dept-select" style="width:120px">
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

    <div class="grid grid-2">
      <div class="card">
        <div class="section-title">${ICONS.mic} Add Read Aloud passage</div>
        <div class="col gap-md">
          <input type="text" id="c-title" placeholder="Title">
          <select id="c-level"><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select>
          <textarea id="c-text" rows="4" placeholder="Passage text…"></textarea>
          <button class="btn btn-primary btn-sm" id="c-add-passage">Add passage</button>
        </div>
      </div>
      <div class="card">
        <div class="section-title">${ICONS.book} Add vocabulary word</div>
        <div class="col gap-md">
          <input type="text" id="v-word" placeholder="Word">
          <input type="text" id="v-meaning" placeholder="Meaning">
          <input type="text" id="v-example" placeholder="Example sentence">
          <select id="v-level"><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select>
          <button class="btn btn-primary btn-sm" id="c-add-vocab">Add word</button>
        </div>
      </div>
      <div class="card">
        <div class="section-title">${ICONS.podium} Add debate topic</div>
        <div class="col gap-md">
          <input type="text" id="d-topic" placeholder="Debate topic">
          <button class="btn btn-primary btn-sm" id="c-add-debate">Add topic</button>
        </div>
      </div>
      <div class="card">
        <div class="section-title">${ICONS.feather} Add story prompt</div>
        <div class="col gap-md">
          <textarea id="s-prompt" rows="3" placeholder="Story opening…"></textarea>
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
      ? visibleTopics.map(t => `
          <tr class="tr-hover">
            <td style="padding:10px 12px"><strong>${esc(t.title)}</strong></td>
            <td style="padding:10px 12px"><span class="pill sprout" style="font-size:10.5px">${esc(t.category)}</span></td>
            <td style="padding:10px 12px"><span class="pill voice" style="font-size:10.5px">${t.level}</span></td>
            <td style="padding:10px 12px">${t.videoUrl ? `<span class="pill emerald" style="font-size:10.5px">📹 Video</span>` : `<span style="color:var(--color-text-muted);font-size:12px">No video</span>`}</td>
            <td style="padding:10px 12px;white-space:nowrap"><strong>${t.questions ? t.questions.length : (t.questionCount || 0)} MCQs</strong></td>
            <td style="padding:10px 12px">
              <div class="row gap-xs" style="flex-wrap:nowrap">
                <button class="btn btn-primary btn-xs" data-manage-qb="${t._id}">Questions</button>
                <button class="btn btn-ghost btn-xs" data-edit-topic="${t._id}">Edit</button>
                <button class="btn btn-danger btn-xs" data-delete-topic="${t._id}">Delete</button>
              </div>
            </td>
          </tr>
        `).join('')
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
  }

  renderAdminTopicsPage();

  // Attach Topic Management Handler (single button)
  $('#admin-add-grammar-topic-btn').onclick = () => openTopicEditModal(null, () => {
    mount._adminTopicsPage = 1;
    setView('a-content');
  });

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
              <input type="file" id="mt-upload-file" accept=".json,application/json,.csv,text/csv,.tsv,.txt,.md">
              <div id="mt-upload-status" style="font-size:12.5px;font-weight:600;color:var(--color-text-muted)"></div>
              <div id="mt-upload-cta" style="display:none;margin-top:4px">
                <button type="button" class="btn btn-primary btn-xs" id="mt-upload-preview-btn">Preview &amp; Edit Questions &rarr;</button>
              </div>
            </div>
          ` : ''}

          <div id="mt-single-topic-fields" class="col gap-md">
            <div>
              <label class="field-label">Topic Title</label>
              <input type="text" id="mt-title" value="${esc(topic?.title || '')}" placeholder="e.g. Mastering Tenses: Present, Past & Future">
            </div>
            <div class="row gap-md">
              <div style="flex:1">
                <label class="field-label">Category</label>
                <select id="mt-category">
                  ${categories.map(c => `<option value="${c}" ${topic?.category === c ? 'selected' : ''}>${c}</option>`).join('')}
                  ${topic?.category && !categories.includes(topic.category) ? `<option value="${esc(topic.category)}" selected>${esc(topic.category)}</option>` : ''}
                </select>
              </div>
              <div style="flex:1">
                <label class="field-label">Level</label>
                <select id="mt-level">
                  <option value="Beginner" ${topic?.level === 'Beginner' ? 'selected' : ''}>Beginner</option>
                  <option value="Intermediate" ${topic?.level === 'Intermediate' ? 'selected' : ''}>Intermediate</option>
                  <option value="Advanced" ${topic?.level === 'Advanced' ? 'selected' : ''}>Advanced</option>
                </select>
              </div>
            </div>
            <div>
              <label class="field-label">Video URL (YouTube embed or watch link)</label>
              <input type="text" id="mt-video" value="${esc(topic?.videoUrl || '')}" placeholder="https://www.youtube.com/embed/84jVz0D-KkY">
            </div>
            <div>
              <label class="field-label">Topic Description</label>
              <textarea id="mt-description" rows="2" placeholder="Overview of topic, learning objectives, and scope…">${esc(topic?.description || '')}</textarea>
            </div>
            <div>
              <label class="field-label">Rule Summary &amp; Grammar Tips</label>
              <textarea id="mt-rules" rows="2" placeholder="Key rules, examples, and bullet points…">${esc(topic?.ruleSummary || '')}</textarea>
            </div>
          </div>
        </div>

        <!-- PHASE 2: EDITABLE PREVIEW OF ALL PARSED / MANUAL QUESTIONS -->
        <div id="mt-phase-preview" class="col gap-sm" style="display:none">
          <div class="row" style="align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-bottom:8px;border-bottom:1px solid var(--color-border)">
            <div id="mt-preview-summary" style="font-size:13px;font-weight:700;color:var(--color-text)"></div>
            <div class="row gap-xs" style="align-items:center">
              <select id="mt-preview-topic-select" style="display:none;max-width:220px;font-size:12.5px"></select>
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
          <input type="text" class="pq-question" data-pq-idx="${idx}" value="${esc(q.question || '')}" placeholder="Question text" style="font-weight:600;font-size:13.5px">
          <div class="grid grid-2" style="gap:6px">
            ${[0, 1, 2, 3].map(oIdx => `
              <div class="row gap-xs" style="align-items:center">
                <span style="font-size:12px;font-weight:700;width:18px;color:var(--color-text-muted)">${['A', 'B', 'C', 'D'][oIdx]}</span>
                <input type="text" class="pq-opt" data-pq-idx="${idx}" data-opt-idx="${oIdx}" value="${esc((q.options && q.options[oIdx]) || '')}" placeholder="Option ${['A', 'B', 'C', 'D'][oIdx]}" style="flex:1;font-size:13px">
              </div>
            `).join('')}
          </div>
          <div class="row gap-xs" style="align-items:center;flex-wrap:wrap">
            <label style="font-size:12px;font-weight:600;color:var(--color-text-muted)">Correct:</label>
            <select class="pq-correct" data-pq-idx="${idx}" style="width:120px;font-size:12.5px">
              ${[0, 1, 2, 3].map(oIdx => `<option value="${oIdx}" ${Number(q.correctAnswer) === oIdx ? 'selected' : ''}>Option ${['A', 'B', 'C', 'D'][oIdx]}</option>`).join('')}
            </select>
            <input type="text" class="pq-exp" data-pq-idx="${idx}" value="${esc(q.explanation || '')}" placeholder="Explanation (optional)" style="flex:1;min-width:180px;font-size:12.5px">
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
        <input type="file" id="mq-import-file" accept=".csv,application/json,.json,text/csv">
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
          <input type="text" id="mq-question" placeholder="e.g. She ___ to class every morning.">
        </div>
        <div class="grid grid-2" style="gap:8px">
          <div><label class="field-label">Option A</label><input type="text" id="mq-opt-0" placeholder="Option A text"></div>
          <div><label class="field-label">Option B</label><input type="text" id="mq-opt-1" placeholder="Option B text"></div>
          <div><label class="field-label">Option C</label><input type="text" id="mq-opt-2" placeholder="Option C text"></div>
          <div><label class="field-label">Option D</label><input type="text" id="mq-opt-3" placeholder="Option D text"></div>
        </div>
        <div class="row gap-md">
          <div style="flex:1">
            <label class="field-label">Correct Option</label>
            <select id="mq-correct">
              <option value="0">Option A</option>
              <option value="1">Option B</option>
              <option value="2">Option C</option>
              <option value="3">Option D</option>
            </select>
          </div>
        </div>
        <div>
          <label class="field-label">Explanation</label>
          <input type="text" id="mq-explanation" placeholder="Explanation for correct choice…">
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
