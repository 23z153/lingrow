/* Thin fetch wrapper around the LinGrow AI backend REST API.
   Automatically uses the current host IP/domain so mobile devices on the same Wi-Fi
   can access the backend seamlessly without hardcoding localhost. */
function getDefaultApiBase() {
  if (typeof window === 'undefined') return 'http://localhost:5000';
  if (window.LINGROW_API_BASE !== undefined) return window.LINGROW_API_BASE;
  
  // If served directly by backend on same origin (e.g. port 5000 or production domain)
  if (window.location.port === '5000' || (!window.location.port && window.location.protocol.startsWith('http'))) {
    return window.location.origin;
  }
  
  // If served via a separate dev server (e.g. Live Server port 5500, Vite port 5173, etc.)
  // use the same hostname/IP (e.g. 192.168.x.x or localhost) with backend port 5000
  if (window.location.hostname) {
    const protocol = window.location.protocol || 'http:';
    return `${protocol}//${window.location.hostname}:5000`;
  }
  
  return 'http://localhost:5000';
}

const API_BASE = getDefaultApiBase();

const Api = {
  token: localStorage.getItem('lingrow_token') || null,
  // Access tokens are short-lived (~15 min). This tracks an in-flight
  // refresh so concurrent requests that all 401 at once share one
  // refresh call instead of racing each other.
  _refreshPromise: null,

  setToken(t) {
    this.token = t;
    if (t) localStorage.setItem('lingrow_token', t);
    else localStorage.removeItem('lingrow_token');
  },

  async _rawRequest(method, path, body, options) {
    if (!this.token && typeof localStorage !== 'undefined') {
      this.token = localStorage.getItem('lingrow_token') || null;
    }
    const res = await fetch(`${API_BASE}/api${path}`, {
      method,
      credentials: 'include', // send/receive the httpOnly refresh cookie
      signal: options && options.signal ? options.signal : undefined,
      headers: {
        'Content-Type': 'application/json',
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    let data = null;
    try { data = await res.json(); } catch (e) { /* no body */ }
    return { res, data };
  },

  /** Exchanges the refresh cookie for a new access token. Resolves to
   * true on success, false if the session is genuinely over (cookie
   * missing/expired) — caller should send the user back to login. */
  async _refreshAccessToken() {
    if (!this._refreshPromise) {
      this._refreshPromise = this._rawRequest('POST', '/auth/refresh')
        .then(({ res, data }) => {
          if (res.ok && data && data.token) {
            this.setToken(data.token);
            return true;
          }
          this.setToken(null);
          return false;
        })
        .catch(() => { this.setToken(null); return false; })
        .finally(() => { this._refreshPromise = null; });
    }
    return this._refreshPromise;
  },

  async request(method, path, body, options) {
    let { res, data } = await this._rawRequest(method, path, body, options);

    // Access token expired mid-session: try one silent refresh+retry
    // before surfacing an error. Skip this for the auth endpoints
    // themselves to avoid refresh-of-a-refresh loops.
    if (res.status === 401 && !path.startsWith('/auth/')) {
      const refreshed = await this._refreshAccessToken();
      if (refreshed) {
        ({ res, data } = await this._rawRequest(method, path, body, options));
      } else if (typeof window !== 'undefined' && typeof window.onAuthSessionExpired === 'function') {
        window.onAuthSessionExpired();
      }
    }

    if (!res.ok) {
      const err = new Error((data && (data.error || data.message)) || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      err.code = data?.code;
      err.requiredLevel = data?.requiredLevel;
      err.currentLevel = data?.currentLevel;

      if (res.status === 403 && typeof window !== 'undefined') {
        if (data && data.code === 'ONBOARDING_REQUIRED') {
          if (typeof window.handleOnboardingRequired === 'function') {
            window.handleOnboardingRequired(data);
          }
        } else if (data && data.code === 'LEVEL_LOCKED') {
          if (typeof window.showLevelLockedModal === 'function') {
            window.showLevelLockedModal(data);
          }
        }
      }

      throw err;
    }
    return data;
  },

  _cache: new Map(),

  async getCached(path, ttlMs = 120000) {
    const now = Date.now();
    const entry = this._cache.get(path);
    if (entry && (now - entry.timestamp < entry.ttl)) {
      return entry.data;
    }
    const data = await this.get(path);
    this._cache.set(path, { data, timestamp: now, ttl: ttlMs });
    return data;
  },

  invalidateCache(pattern = null) {
    if (!pattern) {
      this._cache.clear();
      return;
    }
    for (const key of this._cache.keys()) {
      if (key.includes(pattern)) {
        this._cache.delete(key);
      }
    }
  },

  get(path, options) { return this.request('GET', path, undefined, options); },
  post(path, body, options) { return this.request('POST', path, body, options); },
  put(path, body) { return this.request('PUT', path, body); },
  patch(path, body) { return this.request('PATCH', path, body); },
  del(path) { return this.request('DELETE', path); },

  // levels & onboarding
  getLevelConfig() { return this.get('/levels/config'); },
  getMyLevel() { return this.get('/levels/me'); },
  overrideUserLevel(userId, level, reason) { return this.patch(`/levels/${userId}`, { level, reason }); },
  startPlacement() { return this.post('/onboarding/placement/start'); },
  submitPlacement(payload) { return this.post('/onboarding/placement/submit', payload); },
  selectOnboardingLevel(payload) { return this.post('/onboarding/select-level', payload); },

  // auth
  register(payload) { return this.post('/auth/register', payload); },
  login(payload) { return this.post('/auth/login', payload); },
  me() { return this.get('/auth/me'); },
  async logout() {
    try { await this.post('/auth/logout'); } catch (e) { /* best-effort — clear local state regardless */ }
    this.setToken(null);
  },
  verifyEmail(token) { return this.get(`/auth/verify-email?token=${encodeURIComponent(token)}`); },
  updateClass(batch) { return this.patch('/auth/class', { batch }); },
  resendVerification() { return this.post('/auth/resend-verification'); },

  // practice
  passages(level, refresh = false) {
    const params = new URLSearchParams();
    if (level) params.set('level', level);
    if (refresh) {
      this.invalidateCache('practice');
      params.set('refresh', '1');
    }
    const qs = params.toString();
    return this.getCached('/practice/passages' + (qs ? `?${qs}` : ''), 180000);
  },
  submitReadAloud(payload) { this.invalidateCache('practice'); this.invalidateCache('progress'); return this.post('/practice/attempts', payload); },
  myReadAloudAttempts() { return this.getCached('/practice/attempts/me', 30000); },
  async transcribeAudio(pcm16Buffer, opts = {}) {
    if (!this.token && typeof localStorage !== 'undefined') {
      this.token = localStorage.getItem('lingrow_token') || null;
    }
    if (!this.token) {
      await this._refreshAccessToken();
    }
    const qs = opts && opts.preview ? '?mode=preview' : '';
    const send = async () => {
      const headers = { 'Content-Type': 'application/octet-stream' };
      if (this.token) headers.Authorization = `Bearer ${this.token}`;
      return fetch(`${API_BASE}/api/practice/transcribe${qs}`, {
        method: 'POST',
        headers,
        credentials: 'include',
        body: pcm16Buffer,
      });
    };
    let res = await send();
    if (res.status === 401) {
      const refreshed = await this._refreshAccessToken();
      if (refreshed) {
        res = await send();
      } else {
        if (typeof window !== 'undefined' && typeof window.onAuthSessionExpired === 'function') {
          window.onAuthSessionExpired();
        }
        throw new Error('Session expired — please log in again.');
      }
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Transcription HTTP ${res.status}`);
    return data;
  },

  // vocabulary
  vocab(level) { return this.getCached('/vocabulary' + (level ? `?level=${level}` : ''), 180000); },
  dailyVocab() { return this.getCached('/vocabulary/daily', 60000); },
  generateVocabQuiz(wordIds) { return this.post('/vocabulary/quiz', { wordIds }); },
  submitVocabAssessment(payload) { this.invalidateCache('vocabulary'); return this.post('/vocabulary/assessment', payload); },
  reviewVocab(id, known) { this.invalidateCache('vocabulary'); return this.post(`/vocabulary/${id}/review`, { known }); },

  // grammar
  grammarProgress() { return this.getCached('/grammar/progress', 60000); },
  grammarTopics(category, level) {
    const params = new URLSearchParams();
    if (category) params.append('category', category);
    if (level) params.append('level', level);
    const q = params.toString();
    return this.getCached('/grammar' + (q ? `?${q}` : ''), 180000);
  },
  getGrammarTopic(id) { return this.get(`/grammar/${id}`); },
  saveGrammarLessonProgress(id, payload) { this.invalidateCache('grammar'); return this.post(`/grammar/${id}/lesson-progress`, payload); },
  getGrammarTest(id) { return this.get(`/grammar/${id}/test`); },
  checkGrammarAnswer(id, payload) { return this.post(`/grammar/${id}/check`, payload); },
  submitGrammar(id, answers, questionIds, attemptId) { this.invalidateCache('grammar'); return this.post(`/grammar/${id}/submit`, { answers, questionIds, ...(attemptId ? { attemptId } : {}) }); },
  myGrammarAttempts() { return this.get('/grammar/attempts/me'); },

  // situational
  situationalScenarios(category) { return this.get('/situational/scenarios' + (category ? `?category=${encodeURIComponent(category)}` : '')); },
  getSituationalScenario(id) { return this.get(`/situational/scenarios/${id}`); },
  submitSituational(id, answers, options) { return this.post(`/situational/scenarios/${id}/submit`, { answers }, options); },
  mySituationalAttempts() { return this.get('/situational/attempts/me'); },

  // idioms & phrasal verbs grove
  getIdioms(params = {}) {
    const q = new URLSearchParams();
    if (params.type) q.set('type', params.type);
    if (params.level) q.set('level', params.level);
    if (params.baseVerb) q.set('baseVerb', params.baseVerb);
    if (params.category) q.set('category', params.category);
    if (params.search) q.set('search', params.search);
    if (params.mastery) q.set('mastery', params.mastery);
    if (params.fields) q.set('fields', params.fields);
    const qs = q.toString();
    return this.getCached('/idioms' + (qs ? `?${qs}` : ''), 120000);
  },
  getIdiomsSummary(params = {}) { return this.getIdioms({ ...params, fields: 'summary' }); },
  getIdiomsStats() { return this.getCached('/idioms/stats', 60000); },
  getGroupedBaseVerbs() { return this.getCached('/idioms/grouped-verbs', 300000); },
  getIdiomDetails(id, options) { return this.get(`/idioms/${id}`, options); },
  submitIdiomStage2(id, selectedOption) { this.invalidateCache('idioms'); return this.post(`/idioms/${id}/stage2-understand`, { selectedOption }); },
  submitIdiomStage3(id, payload) { this.invalidateCache('idioms'); return this.post(`/idioms/${id}/stage3-use`, payload); },
  getIdiomReview(id, options) { return this.get(`/idioms/${id}/review`, options); },
  submitIdiomReview(id, selectedIndex) { this.invalidateCache('idioms'); return this.post(`/idioms/${id}/review`, { selectedIndex }); },
  getIdiomConversationScenarios(id, options) { return this.get(`/idioms/${id}/conversation/scenarios`, options); },
  submitIdiomConversationReply(id, payload, options) { return this.post(`/idioms/${id}/conversation/reply`, payload, options); },

  // debate
  debateTopics() { return this.get('/debate/topics'); },
  nextDebateTopic(params = {}) {
    const q = new URLSearchParams();
    if (params && params.assignStance) q.set('assignStance', 'true');
    if (params && params.department) q.set('department', params.department);
    const qs = q.toString();
    return this.get('/debate/topics/next' + (qs ? `?${qs}` : ''));
  },
  saveDebatePreferences(data) { return this.put('/debate/preferences', data); },
  submitDebate(payload) { return this.post('/debate/attempts', payload); },
  myDebateAttempts() { return this.get('/debate/attempts/me'); },
  debateHistory() { return this.get('/debate/history'); },
  startDebateRebuttal(openingAttemptId) { return this.post('/debate/rebuttal/start', { openingAttemptId }); },
  submitDebateRebuttal(payload) { return this.post('/debate/rebuttal/submit', payload); },
  submitDebateClosing(payload) { this.invalidateCache('progress'); return this.post('/debate/rebuttal/closing', payload); },
  joinLiveDebateQueue(payload) { return this.post('/debate/live/queue', payload); },
  liveDebateQueueStatus() { return this.get('/debate/live/queue/status'); },
  leaveLiveDebateQueue() { return this.post('/debate/live/queue/leave', {}); },
  myLiveDebateMatches() { return this.get('/debate/live/matches/me'); },
  getLiveDebateMatch(id, sinceSignalId = 0) {
    const q = sinceSignalId ? `?sinceSignalId=${encodeURIComponent(sinceSignalId)}` : '';
    return this.get(`/debate/live/matches/${id}${q}`);
  },
  sendLiveDebateSignal(id, type, payload) {
    return this.post(`/debate/live/matches/${id}/signal`, { type, payload });
  },
  submitLiveDebateTurn(id, payload) {
    return this.post(`/debate/live/matches/${id}/turn`, payload);
  },
  endLiveDebateMatch(id) {
    this.invalidateCache('progress');
    return this.post(`/debate/live/matches/${id}/end`, {});
  },

  // story
  storyPrompts() { return this.get('/story/prompts'); },
  submitStory(payload) { return this.post('/story/attempts', payload); },
  myStoryAttempts() { return this.get('/story/attempts/me'); },

  // listening
  listeningClips() { return this.get('/listening/clips'); },
  submitListening(payload) { return this.post('/listening/attempts', payload); },

  // lessons
  lessons() { return this.get('/lessons'); },
  completeLessonSection(lessonId, index) { return this.post(`/lessons/${lessonId}/sections/${index}/complete`); },

  // peer
  joinPeerQueue(topic, mode = 'human') { return this.post('/peer/queue', { topic, mode }); },
  peerQueueStatus() { return this.get('/peer/queue/status'); },
  leavePeerQueue() { return this.post('/peer/queue/leave'); },
  switchPeerQueueToAi(topic) { return this.post('/peer/queue/switch-ai', { topic }); },
  getPeerSession(id, sinceSignalId = null) {
    const qs = sinceSignalId ? `?sinceSignalId=${encodeURIComponent(sinceSignalId)}` : '';
    return this.get(`/peer/sessions/${encodeURIComponent(id)}${qs}`);
  },
  sendPeerSignal(id, type, payload = null) {
    return this.post(`/peer/sessions/${encodeURIComponent(id)}/signal`, { type, payload });
  },
  submitPeerTurn(id, payload) { return this.post(`/peer/sessions/${encodeURIComponent(id)}/turn`, payload); },
  endPeerSession(id) { this.invalidateCache('progress'); return this.post(`/peer/sessions/${encodeURIComponent(id)}/end`); },
  ratePeerSession(id, score, comment) { return this.post(`/peer/sessions/${encodeURIComponent(id)}/rate`, { score, comment }); },
  myPeerSessions() { return this.get('/peer/sessions/me'); },

  // tutor
  tutorLLMStatus() { return this.get('/tutor/llm-status'); },
  tutorModels() { return this.get('/tutor/models'); },
  tutorLiveWebData() { return this.get('/tutor/live-web-data'); },
  tutorHistory() { return this.get('/tutor/history'); },
  tutorMessage(message) { return this.post('/tutor/message', { message }); },
  async tutorMessageStream(message, { onToken, onDone, onError } = {}) {
    try {
      const res = await fetch(`${API_BASE}/api/tutor/message`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
          ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
        },
        body: JSON.stringify({ message, stream: true }),
      });

      if (!res.ok) {
        let errData = {};
        try { errData = await res.json(); } catch (e) {}
        throw new Error(errData.error || `Server error: ${res.status}`);
      }

      if (!res.body) {
        throw new Error('ReadableStream not supported by browser or empty response');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop();

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith('data:')) continue;
          const jsonStr = trimmed.slice(5).trim();
          try {
            const event = JSON.parse(jsonStr);
            if (event.type === 'token' && typeof onToken === 'function') {
              onToken(event.token);
            } else if (event.type === 'done' && typeof onDone === 'function') {
              onDone(event);
            } else if (event.type === 'error' && typeof onError === 'function') {
              onError(new Error(event.error));
            }
          } catch (e) {}
        }
      }

      if (buffer.trim().startsWith('data:')) {
        try {
          const event = JSON.parse(buffer.trim().slice(5).trim());
          if (event.type === 'done' && typeof onDone === 'function') {
            onDone(event);
          }
        } catch (e) {}
      }
    } catch (err) {
      if (typeof onError === 'function') onError(err);
      else throw err;
    }
  },
  tutorDocuments() { return this.get('/tutor/documents'); },
  tutorUploadDocument(payload) { return this.post('/tutor/documents/upload', payload); },
  tutorDeleteDocument(id) { return this.del(`/tutor/documents/${id}`); },
  tutorSearch(query) { return this.post('/tutor/search', { query }); },
  tutorClearHistory() { return this.del('/tutor/history'); },
  tutorMemories() { return this.get('/tutor/memories'); },
  tutorAddMemory(payload) { return this.post('/tutor/memories', payload); },
  tutorDeleteMemory(id) { return this.del(`/tutor/memories/${id}`); },
  tutorClearMemories() { return this.del('/tutor/memories'); },

  // notifications
  notifications() { return this.getCached('/notifications', 30000); },
  markNotificationRead(id) { this.invalidateCache('notifications'); return this.post(`/notifications/${id}/read`); },
  markAllNotificationsRead() { this.invalidateCache('notifications'); return this.post('/notifications/read-all'); },
  getDailyWord() { return this.getCached('/notifications/daily-word', 60000); },
  answerDailyWord(selectedOption) { this.invalidateCache('notifications'); this.invalidateCache('progress'); return this.post('/notifications/daily-word/answer', { selectedOption }); },

  // progress & dragon academy
  myProgress() { return this.getCached('/progress/me', 30000); },
  myDragonProgress() { return this.getCached('/progress/dragon', 30000); },
  claimDailyMissions() { this.invalidateCache('progress'); return this.post('/progress/missions/claim'); },
  leaderboard() { return this.getCached('/progress/leaderboard', 60000); },
  getChallenges() { return this.getCached('/challenges', 60000); },
  getProgression() { return this.getCached('/progress/progression', 60000); },
  completeChallenge(id, payload = {}) { this.invalidateCache('challenges'); this.invalidateCache('progress'); return this.post(`/challenges/${id}/complete`, payload); },

  // Teacher-Led Group Discussion (GD) Rooms
  createGdRoom(payload) { return this.post('/gd/rooms', payload); },
  getGdRooms() { return this.get('/gd/rooms'); },
  getGdRoom(id, sinceCount = null) {
    const qs = sinceCount !== null && sinceCount !== undefined ? `?sinceCount=${encodeURIComponent(sinceCount)}` : '';
    return this.get(`/gd/rooms/${id}${qs}`);
  },
  joinGdRoom(id) { return this.post(`/gd/rooms/${id}/join`); },
  leaveGdRoom(id) { return this.post(`/gd/rooms/${id}/leave`); },
  startGdRoom(id) { return this.post(`/gd/rooms/${id}/start`); },
  setGdFloor(id, active) { return this.post(`/gd/rooms/${id}/floor`, { active: Boolean(active) }); },
  submitGdSpeech(id, text) { return this.post(`/gd/rooms/${id}/speech`, { text }); },
  endGdRoom(id) { return this.post(`/gd/rooms/${id}/end`); },
  getGdReport(id) { return this.get(`/gd/rooms/${id}/report`); },

  // teacher
  teacherStudents(params) {
    let q = '';
    if (typeof params === 'string') q = `?batch=${params}`;
    else if (params && typeof params === 'object') {
      const sp = new URLSearchParams(params);
      q = `?${sp.toString()}`;
    }
    return this.get(`/teacher/students${q}`);
  },
  teacherStudentDetail(id) { return this.get(`/teacher/students/${id}`); },
  teacherComment(type, id, comment) { return this.post(`/teacher/attempts/${type}/${id}/comment`, { comment }); },
  teacherClasses() { return this.get('/teacher/classes'); },
  teacherTopics() { return this.get('/tests/topics'); },

  // tests (teacher & admin create by topic, pulls from the question bank; students take them)
  testCategories() { return this.get('/tests/categories'); },
  createTest(payload) { return this.post('/tests', payload); },
  teacherTests() { return this.get('/tests'); },
  teacherTestDetail(id) { return this.get(`/tests/${id}`); },
  teacherTestResults(id) { return this.get(`/tests/${id}/results`); },
  updateTest(id, payload) { return this.patch(`/tests/${id}`, payload); },
  deleteTest(id) { return this.del(`/tests/${id}`); },
  availableTests() { return this.get('/tests/available'); },
  takeTest(id) { return this.get(`/tests/${id}/take`); },
  submitTest(id, answers, timeTakenSeconds) { return this.post(`/tests/${id}/attempts`, { answers, timeTakenSeconds }); },
  myTestAttempts() { return this.get('/tests/attempts/me'); },

  // admin
  adminUsers(params) {
    let q = '';
    if (typeof params === 'string') q = `?${params}`;
    else if (params && typeof params === 'object') q = `?${new URLSearchParams(params).toString()}`;
    return this.get(`/admin/users${q}`);
  },
  adminCreateUser(payload) { return this.post('/admin/users', payload); },
  adminUpdateUser(id, payload) { return this.patch(`/admin/users/${id}`, payload); },
  adminBulkUsers(rows) { return this.post('/admin/users/bulk', { rows }); },
  adminSetUserStatus(id, status) { return this.patch(`/admin/users/${id}/status`, { status }); },
  adminDeleteUser(id) { return this.del(`/admin/users/${id}`); },
  adminAddPassage(payload) { return this.post('/admin/content/passages', payload); },
  adminAddVocab(payload) { return this.post('/admin/content/vocab', payload); },
  adminAddDebateTopic(payload) { return this.post('/admin/content/debate-topics', payload); },
  adminAddStoryPrompt(payload) { return this.post('/admin/content/story-prompts', payload); },
  adminStats() { return this.get('/admin/stats'); },

  // Question Bank Manager
  getQuestionBankStats() { return this.get('/admin/question-bank/stats'); },
  triggerScraper(department) { return this.post('/admin/question-bank/scrape', { department }); },

  // AI Chatbot & Live Task Monitor
  adminTutorLogs() { return this.get('/admin/tutor-logs'); },
  adminLiveTasks() { return this.get('/admin/live-student-tasks'); },

  // Admin Grammar & Beginner Topics + Question Bank Manager
  adminGrammarTopics() { return this.get('/admin/grammar-topics'); },
  adminCreateGrammarTopic(payload) { this.invalidateCache('grammar'); return this.post('/admin/grammar-topics', payload); },
  adminImportGrammarTopics(payload) { this.invalidateCache('grammar'); return this.post('/admin/grammar-topics/import', payload); },
  adminUpdateGrammarTopic(id, payload) { this.invalidateCache('grammar'); return this.put(`/admin/grammar-topics/${id}`, payload); },
  adminDeleteGrammarTopic(id) { this.invalidateCache('grammar'); return this.del(`/admin/grammar-topics/${id}`); },
  adminAddGrammarQuestion(topicId, payload) { this.invalidateCache('grammar'); return this.post(`/admin/grammar-topics/${topicId}/questions`, payload); },
  adminImportGrammarQuestions(topicId, questions) { this.invalidateCache('grammar'); return this.post(`/admin/grammar-topics/${topicId}/questions/import`, { questions }); },
  adminUpdateGrammarQuestion(topicId, qId, payload) { this.invalidateCache('grammar'); return this.put(`/admin/grammar-topics/${topicId}/questions/${qId}`, payload); },
  adminDeleteGrammarQuestion(topicId, qId) { this.invalidateCache('grammar'); return this.del(`/admin/grammar-topics/${topicId}/questions/${qId}`); },
  adminGetGrammarLesson(topicId) { return this.get(`/admin/grammar-topics/${topicId}/lesson`); },
  adminSaveGrammarLesson(topicId, lesson) { this.invalidateCache('grammar'); return this.put(`/admin/grammar-topics/${topicId}/lesson`, { lesson }); },
  adminPublishGrammarLesson(topicId) { this.invalidateCache('grammar'); return this.post(`/admin/grammar-topics/${topicId}/lesson/publish`, {}); },
  adminUnpublishGrammarLesson(topicId) { this.invalidateCache('grammar'); return this.post(`/admin/grammar-topics/${topicId}/lesson/unpublish`, {}); },
  adminImportGrammarLessons(lessons) { this.invalidateCache('grammar'); return this.post('/admin/grammar-topics/lessons/import', { lessons }); },

  // AI Real-World Communication Simulator
  simulationEnvironments() { return this.get('/simulation/environments'); },
  simulationScenarios(params) {
    let q = '';
    if (typeof params === 'string') q = `?${params}`;
    else if (params && typeof params === 'object') q = `?${new URLSearchParams(params).toString()}`;
    return this.get(`/simulation/scenarios${q}`);
  },
  simulationScenarioDetail(id) { return this.get(`/simulation/scenarios/${id}`); },
  createSimulationSession(payload) { return this.post('/simulation/sessions', payload); },
  sendSimulationTurn(sessionId, payload, options) { return this.post(`/simulation/sessions/${sessionId}/turn`, payload, options); },
  getSimulationHint(sessionId) { return this.post(`/simulation/sessions/${sessionId}/hint`, {}); },
  endSimulationSession(sessionId) { return this.post(`/simulation/sessions/${sessionId}/end`, {}); },
  getSimulationSession(sessionId) { return this.get(`/simulation/sessions/${sessionId}`); },
  simulationHistory() { return this.get('/simulation/history'); },
  simulationStats() { return this.get('/simulation/stats'); },

  // World Stage Public Speaking Module
  worldStageStages() { return this.get('/world-stage/stages'); },
  worldStageTopics(params) {
    let q = '';
    if (typeof params === 'string') q = `?${params}`;
    else if (params && typeof params === 'object') q = `?${new URLSearchParams(params).toString()}`;
    return this.get(`/world-stage/topics${q}`);
  },
  createWorldStageSession(payload) { return this.post('/world-stage/sessions', payload); },
  submitWorldStageSpeech(sessionId, payload) { return this.post(`/world-stage/sessions/${sessionId}/speech`, payload); },
  triggerWorldStageQuestion(sessionId) { return this.post(`/world-stage/sessions/${sessionId}/question`, {}); },
  submitWorldStageAnswer(sessionId, payload) { return this.post(`/world-stage/sessions/${sessionId}/answer`, payload); },
  endWorldStageSession(sessionId) { return this.post(`/world-stage/sessions/${sessionId}/end`, {}); },
  getWorldStageReport(sessionId) { return this.get(`/world-stage/sessions/${sessionId}/report`); },
  worldStageHistory() { return this.get('/world-stage/history'); },
  worldStageStats() { return this.get('/world-stage/stats'); },

  // Weak Words Lab Module
  getWeakWords() { return this.getCached('/weakwords', 60000); },
  getWeakWordsDue(limit = 5) { return this.getCached(`/weakwords/due?limit=${limit}`, 30000); },
  getWeakWordsDaily() { return this.get('/weakwords/daily'); },
  completeDailyWeakWord(payload) { this.invalidateCache('weakwords'); this.invalidateCache('progress'); return this.post('/weakwords/daily/complete', payload); },
  submitWeakWordsDailyAssessment(answers) { this.invalidateCache('weakwords'); this.invalidateCache('progress'); return this.post('/weakwords/daily/assessment', { answers }); },
  postWeakWordsBulk(payload) { this.invalidateCache('weakwords'); return this.post('/weakwords/bulk', payload); },
  submitWeakWordResult(id, payload) { this.invalidateCache('weakwords'); return this.post(`/weakwords/${id}/result`, payload); },
  deleteWeakWord(id) { this.invalidateCache('weakwords'); return this.del(`/weakwords/${id}`); },
  weakWordsClassSummary() { return this.get('/weakwords/class-summary'); },

  // Exam Hall Module
  examTopics() { return this.getCached('/exams/topics', 180000); },
  examDrawPreview(payload) { return this.post('/exams/draw-preview', payload); },
  teacherExams(status) { return this.get('/exams' + (status ? `?status=${encodeURIComponent(status)}` : '')); },
  teacherExamDetail(id) { return this.get(`/exams/${id}`); },
  createExam(payload) { return this.post('/exams', payload); },
  updateExam(id, payload) { return this.patch(`/exams/${id}`, payload); },
  deleteExam(id) { return this.del(`/exams/${id}`); },
  duplicateExam(id) { return this.post(`/exams/${id}/duplicate`, {}); },
  rerollExamSlot(id, slotId) { return this.post(`/exams/${id}/reroll`, { slotId }); },
  scheduleExam(id, scheduledStartAt) { return this.post(`/exams/${id}/schedule`, { scheduledStartAt }); },
  cancelExamSchedule(id) { return this.post(`/exams/${id}/cancel-schedule`, {}); },
  startExamNow(id) { return this.post(`/exams/${id}/start-now`, {}); },
  extendExam(id, extraMinutes) { return this.post(`/exams/${id}/extend`, { extraMinutes }); },
  closeExam(id) { return this.post(`/exams/${id}/close`, {}); },
  releaseExamResults(id) { return this.post(`/exams/${id}/release-results`, {}); },
  unreleaseExamResults(id) { return this.post(`/exams/${id}/unrelease-results`, {}); },
  examLiveMonitor(id) { return this.get(`/exams/${id}/live`); },
  examResults(id) { return this.get(`/exams/${id}/results`); },
  async downloadExamCsv(id, filename) {
    const res = await fetch(`${API_BASE}/api/exams/${id}/results/csv`, {
      credentials: 'include',
      headers: {
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      },
    });
    if (!res.ok) throw new Error(`Export failed (${res.status})`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'exam-results.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
  myExams() { return this.get('/exams/my'); },
  examLobby(id) { return this.get(`/exams/${id}/lobby`); },
  startMyExam(id) { return this.post(`/exams/${id}/start`, {}); },
  myExamQuestions(id) { return this.get(`/exams/${id}/questions`); },
  saveMyExamAnswers(id, payload) { return this.put(`/exams/${id}/answers`, payload); },
  submitMyExam(id, payload) { this.invalidateCache('progress'); return this.post(`/exams/${id}/submit`, payload || {}); },
  myExamResult(id) { return this.get(`/exams/${id}/my-result`); },

  // Personalized Student Dashboard & Daily Vocabulary Challenge
  dashboardOverview() { return this.get('/dashboard/overview'); },
  dashboardActivity(year, month) {
    const params = new URLSearchParams();
    if (year) params.append('year', year);
    if (month) params.append('month', month);
    const q = params.toString();
    return this.get('/dashboard/activity' + (q ? `?${q}` : ''));
  },
  dashboardStreaks() { return this.get('/dashboard/streaks'); },
  dailyChallengeToday() { return this.get('/daily-challenge/today'); },
  dailyChallengeHistory() { return this.get('/daily-challenge/history'); },
  dailyChallengeDetail(id) { return this.get(`/daily-challenge/${id}`); },
  completeDailyChallengeWord(id, wordId, action = 'complete') {
    return this.post(`/daily-challenge/${id}/complete-word`, { wordId, action });
  },
  submitDailyChallenge(id, answers) {
    this.invalidateCache('progress');
    return this.post(`/daily-challenge/${id}/submit`, { answers });
  },

  // Interest Onboarding & Profile Taxonomy
  getInterestTaxonomy() { return this.get('/profile/interests/taxonomy'); },
  saveInterests(payload) { this.invalidateCache('progress'); this.invalidateCache('practice'); this.invalidateCache('reading'); return this.put('/profile/interests', payload); },
  mapInterestFreeText(freeText) { return this.post('/profile/interests/map-freetext', { freeText }); },
  addTaxonomyInterest(payload) { this.invalidateCache('profile'); this.invalidateCache('reading'); return this.post('/profile/interests/taxonomy', payload); },

  // Scholar's Citadel — Personalized Reading Comprehension
  readingFeed(params = {}) {
    const qs = new URLSearchParams();
    if (params.limit) qs.set('limit', params.limit);
    if (params.interest) qs.set('interest', params.interest);
    if (params.mode) qs.set('mode', params.mode);
    if (params.lastInterestKey) qs.set('lastInterestKey', params.lastInterestKey);
    if (params.tier) qs.set('tier', params.tier);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    if (params.refresh) {
      this.invalidateCache('reading/feed');
      return this.get(`/reading/feed${query}`);
    }
    return this.getCached(`/reading/feed${query}`, 120000);
  },
  readingPassage(id) { return this.getCached(`/reading/passages/${encodeURIComponent(id)}`, 300000); },
  readingStart(id) { return this.post(`/reading/passages/${encodeURIComponent(id)}/start`, {}); },
  readingAbandon(id, attemptId) {
    return this.post(`/reading/passages/${encodeURIComponent(id)}/abandon`, { attemptId: attemptId || null });
  },
  readingSubmit(id, payload) {
    this.invalidateCache('progress');
    this.invalidateCache('reading/feed');
    this.invalidateCache('reading/history');
    this.invalidateCache('reading/progress');
    return this.post(`/reading/passages/${encodeURIComponent(id)}/submit`, payload);
  },
  readingFlag(id, reason) { return this.post(`/reading/passages/${encodeURIComponent(id)}/flag`, { reason }); },
  readingFeedback(attemptId, thumb) { return this.post(`/reading/attempts/${encodeURIComponent(attemptId)}/feedback`, { thumb }); },
  readingHistory(limit = 20) { return this.getCached(`/reading/history?limit=${limit}`, 60000); },
  readingProgress() { return this.getCached('/reading/progress', 60000); },
  readingWordLookup(word, passageId, attemptId) {
    const qs = new URLSearchParams();
    if (passageId) qs.set('passageId', passageId);
    if (attemptId) qs.set('attemptId', attemptId);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return this.get(`/reading/words/${encodeURIComponent(word)}${query}`);
  },
  readingAddWordToForge(word, payload = {}) {
    return this.post(`/reading/words/${encodeURIComponent(word)}/forge`, payload);
  },
  readingAnalytics(section) {
    const qs = section ? `?section=${encodeURIComponent(section)}` : '';
    return this.get(`/reading/analytics${qs}`);
  },
  readingAdminPassages(params = {}) {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return this.get(`/reading/admin/passages${query}`);
  },
  readingAdminCreatePassage(payload) { return this.post('/reading/admin/passages', payload); },
  readingAdminUpdatePassage(id, payload) { return this.put(`/reading/admin/passages/${encodeURIComponent(id)}`, payload); },
  readingAdminSetStatus(id, payload) { return this.patch(`/reading/admin/passages/${encodeURIComponent(id)}/status`, payload); },
  readingAdminGeneratePassage(payload) { return this.post('/reading/admin/generate', payload); },
};
