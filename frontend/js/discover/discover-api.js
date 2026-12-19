(function () {
  'use strict';
  window.LinGrowDiscover = window.LinGrowDiscover || {};

  window.LinGrowDiscover.api = {
    getInterests: () => Api.request('GET', '/v1/discover/interests'),
    updateInterests: (payload) => Api.request('PUT', '/v1/discover/interests', payload),
    getFeed: ({ limit = 8, cursor = null, topic = null, signal = null } = {}) => {
      const params = new URLSearchParams({ limit: String(limit) });
      if (cursor) params.set('cursor', cursor);
      if (topic) params.set('topic', topic);
      return Api.request('GET', `/v1/discover/feed?${params.toString()}`, undefined, signal ? { signal } : undefined);
    },
    getVideo: (id) => Api.request('GET', `/v1/discover/videos/${encodeURIComponent(id)}`),
    interact: (id, type, watchSeconds = 0) =>
      Api.request('POST', `/v1/discover/videos/${encodeURIComponent(id)}/interact`, { type, watchSeconds }),
    saveVideo: (id) => Api.request('POST', `/v1/discover/videos/${encodeURIComponent(id)}/save`),
    unsaveVideo: (id) => Api.request('DELETE', `/v1/discover/videos/${encodeURIComponent(id)}/save`),
    getSaved: (page = 1) => Api.request('GET', `/v1/discover/saved?page=${page}`),
    reportVideo: (id, reason, details) =>
      Api.request('POST', `/v1/discover/videos/${encodeURIComponent(id)}/report`, { reason, details }),
    getBooster: (id) => Api.request('GET', `/v1/discover/videos/${encodeURIComponent(id)}/booster`),
    submitQuiz: (id, answers) =>
      Api.request('POST', `/v1/discover/videos/${encodeURIComponent(id)}/booster/quiz`, { answers }),
    submitSpeaking: (id, transcript, mode = 'speaking') =>
      Api.request('POST', `/v1/discover/videos/${encodeURIComponent(id)}/booster/speaking`, { transcript, mode }),
    saveBoosterWord: (id, word) =>
      Api.request('POST', `/v1/discover/videos/${encodeURIComponent(id)}/booster/vocab-save`, { word }),
    getProgress: () => Api.request('GET', '/v1/discover/progress'),

    // Admin
    adminModeration: () => Api.request('GET', '/v1/discover/admin/moderation'),
    adminCreateVideo: (payload) => Api.request('POST', '/v1/discover/admin/videos/create', payload),
    adminApprove: (id) => Api.request('POST', `/v1/discover/admin/videos/${encodeURIComponent(id)}/approve`),
    adminReject: (id, reason) =>
      Api.request('POST', `/v1/discover/admin/videos/${encodeURIComponent(id)}/reject`, { reason }),
    adminSources: () => Api.request('GET', '/v1/discover/admin/sources'),
    adminRunJob: (payload = {}) => Api.request('POST', '/v1/discover/admin/jobs/run', payload),
    adminDailyIngestionReport: (date = null) =>
      Api.request('GET', `/v1/discover/admin/ingestion/daily-report${date ? `?date=${encodeURIComponent(date)}` : ''}`),
    adminReports: () => Api.request('GET', '/v1/discover/admin/reports'),
    adminResolveReport: (id, action, rejectVideo = false) =>
      Api.request('POST', `/v1/discover/admin/reports/${encodeURIComponent(id)}/resolve`, { action, rejectVideo }),
    adminAnalytics: () => Api.request('GET', '/v1/discover/admin/analytics'),
    adminAddInterest: (payload) => Api.request('POST', '/v1/discover/admin/interests', payload),
    adminToggleInterest: (slug, isActive) =>
      Api.request('PATCH', `/v1/discover/admin/interests/${encodeURIComponent(slug)}`, { isActive }),
    adminSearchChannels: (q, maxResults = 5) =>
      Api.request('GET', `/v1/discover/admin/channels/search?q=${encodeURIComponent(q)}&maxResults=${encodeURIComponent(String(maxResults))}`),
    adminListChannels: () => Api.request('GET', '/v1/discover/admin/channels'),
    adminCreateChannel: (payload) => Api.request('POST', '/v1/discover/admin/channels', payload),
    adminUpdateChannel: (id, payload) => Api.request('PATCH', `/v1/discover/admin/channels/${encodeURIComponent(id)}`, payload),
    adminChannelHistory: (id) => Api.request('GET', `/v1/discover/admin/channels/${encodeURIComponent(id)}/history`),
    adminPollChannel: (id) => Api.request('POST', `/v1/discover/admin/channels/${encodeURIComponent(id)}/poll`, {}),
    adminDiscoverTrustedChannels: (perChannel = 50, maxPages = 4) =>
      Api.request('POST', '/v1/discover/admin/channels/discover', { perChannel, maxPages }),

    // Teacher
    teacherCollections: () => Api.request('GET', '/v1/discover/teacher/collections'),
    teacherCreateCollection: (payload) => Api.request('POST', '/v1/discover/teacher/collections', payload),
    teacherStudentsProgress: () => Api.request('GET', '/v1/discover/teacher/students-progress'),
  };
})();
