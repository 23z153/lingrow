/* ==========================================================================
   LinGrow AI redesign shell
   - Five primary destinations (Map, Practise, Speak, Together, Me)
   - Region hubs listing every module with its plain function
   - Locked modules stay visible under mist with unlock guidance
   - Maps fantasy module names onto the existing VIEW_RENDERERS routes
   Nothing here changes backend access rules; canAccessLevel is display-only.
   ========================================================================== */

window.VIEW_RENDERERS = window.VIEW_RENDERERS || {};

const REGIONS = [
  {
    key: 'build',
    name: 'Build',
    accent: 'build',
    icon: '🌲',
    plain: 'Grammar, words and expressions',
    modules: ['grammar', 'vocabulary', 'idioms', 'weakwords', 'lessons'],
  },
  {
    key: 'listen',
    name: 'Listen and read',
    accent: 'listen',
    icon: '🌊',
    plain: 'Understand English you hear and read',
    modules: ['listening', 'reading', 'discover', 'story'],
  },
  {
    key: 'speak',
    name: 'Speak',
    accent: 'speak',
    icon: '🌋',
    plain: 'Say it out loud, in public and under pressure',
    modules: ['read-aloud', 'situational', 'simulator', 'world-stage'],
  },
  {
    key: 'together',
    name: 'Together',
    accent: 'together',
    icon: '⚔️',
    plain: 'Practise with classmates',
    modules: ['peer-gd', 'peer-1on1', 'debate'],
  },
  {
    key: 'prove',
    name: 'Prove',
    accent: 'prove',
    icon: '🏛️',
    plain: 'Show what you know',
    modules: ['exams', 'adventures'],
  },
];

const SPECIAL_MODULES = {
  'peer-gd': {
    route: 'peer',
    tab: 'gd',
    label: 'Group Discussion',
    plain: 'Join teacher-led group discussion rooms',
    icon: 'users',
  },
  'peer-1on1': {
    route: 'peer',
    tab: '1-on-1',
    label: 'Peer Practice',
    plain: '1-on-1 anonymized voice practice',
    icon: 'users',
  },
};

const MODULE_PLAIN = {
  grammar: '243 grammar topics with practice tests',
  vocabulary: 'Build and revise your word bank',
  idioms: 'Idioms and phrasal verbs, 4-stage learning',
  weakwords: 'Drill the words you get wrong',
  lessons: 'Structured lessons from your syllabus',
  listening: 'Listening comprehension practice',
  reading: 'Reading passages matched to your interests',
  discover: 'Short videos with English booster practice',
  story: 'Read and continue stories',
  'read-aloud': 'Read aloud with pronunciation scoring',
  situational: 'Everyday conversations for real situations',
  simulator: 'Interviews, pitches and roleplays',
  'world-stage': 'Public speaking in front of an AI audience',
  debate: 'Debate against an AI opponent',
  exams: 'Scheduled MCQ exams and results',
  adventures: 'Detective cases, escape rooms and quests',
  tutor: 'Your AI English mentor',
  progress: 'XP, badges and dragon evolution',
  profile: 'Your account, class and learning status',
};

const NAV_DESTINATIONS = [
  { id: 'map', label: 'Map', icon: '🗺️' },
  { id: 'practise', label: 'Practise', icon: '🌿' },
  { id: 'speak', label: 'Speak', icon: '🎙️' },
  { id: 'together', label: 'Together', icon: '⚔️' },
  { id: 'me', label: 'Me', icon: '👤' },
];

const DESTINATION_OF_VIEW = {
  map: 'map', dashboard: 'map', kingdoms: 'map',
  practise: 'practise', grammar: 'practise', vocabulary: 'practise', idioms: 'practise',
  weakwords: 'practise', lessons: 'practise', listening: 'practise', reading: 'practise',
  discover: 'practise', story: 'practise', exams: 'practise', adventures: 'practise',
  speak: 'speak', 'read-aloud': 'speak', situational: 'speak', simulator: 'speak', 'world-stage': 'speak',
  together: 'together', peer: 'together', debate: 'together',
  me: 'me', profile: 'me', progress: 'me', tutor: 'me',
};

function shellSafe(value) {
  return typeof esc === 'function' ? esc(value) : String(value == null ? '' : value);
}

function findNavItem(id) {
  const role = (typeof S !== 'undefined' && S.user && S.user.role) || 'student';
  const groups = (typeof NAV !== 'undefined' && NAV[role]) || [];
  for (const group of groups) {
    const item = group.items.find((it) => it.id === id);
    if (item) return item;
  }
  return null;
}

function moduleMeta(id) {
  if (SPECIAL_MODULES[id]) return { id, route: SPECIAL_MODULES[id].route, tab: SPECIAL_MODULES[id].tab, label: SPECIAL_MODULES[id].label, plain: SPECIAL_MODULES[id].plain, icon: SPECIAL_MODULES[id].icon };
  const nav = findNavItem(id);
  return {
    id,
    route: id,
    tab: null,
    label: nav ? nav.label : id,
    plain: MODULE_PLAIN[id] || '',
    icon: nav ? nav.icon : 'book',
  };
}

function moduleMinLevel(id, navItem) {
  const cfgModules = (typeof S !== 'undefined' && S.levelConfig && S.levelConfig.modules) || {};
  const routeId = SPECIAL_MODULES[id] ? SPECIAL_MODULES[id].route : id;
  return cfgModules[routeId] || cfgModules[id] || (navItem && navItem.minLevel) || 'Beginner';
}

function moduleIconHtml(iconId) {
  if (typeof ICONS !== 'undefined' && ICONS[iconId]) return ICONS[iconId];
  return '📘';
}

function tierTitleFor(level) {
  if (typeof S !== 'undefined' && S.levelConfig && S.levelConfig.tiers && S.levelConfig.tiers[level]) {
    return S.levelConfig.tiers[level].title;
  }
  return level === 'Advanced' ? 'Sky Guardian' : level === 'Intermediate' ? 'Flame Keeper' : 'Hatchling';
}

function unlockText(requiredLevel) {
  return `Reach ${requiredLevel} (${tierTitleFor(requiredLevel)}) to unlock. Take the placement trial from Me, or ask your teacher for a review.`;
}

async function openModule(route, tab) {
  if (!route) return;
  if (route === 'peer' && tab) {
    await setView('peer');
    clickPeerTab(tab);
    return;
  }
  await setView(route);
}

function clickPeerTab(tab) {
  const selector = tab === 'gd' ? '#peer-tab-gd' : '#peer-tab-1on1';
  let tries = 0;
  const attempt = () => {
    const el = document.querySelector(selector);
    if (el) {
      el.click();
      return;
    }
    if (tries++ < 20) setTimeout(attempt, 150);
  };
  attempt();
}

function moduleCardHtml(id, userLevel) {
  const meta = moduleMeta(id);
  const nav = findNavItem(meta.route);
  const minLevel = moduleMinLevel(id, nav);
  const locked = typeof canAccessLevel === 'function' ? !canAccessLevel(userLevel, minLevel) : false;
  return `
    <button type="button" class="region-module ${locked ? 'is-locked' : ''}" data-module="${shellSafe(id)}" aria-label="${shellSafe(meta.label)}${locked ? ' (locked)' : ''}">
      <span class="region-module__icon" aria-hidden="true">${moduleIconHtml(meta.icon)}</span>
      <span class="region-module__body">
        <span class="region-module__name">${shellSafe(meta.label)}</span>
        <span class="region-module__plain">${shellSafe(meta.plain)}</span>
        ${locked ? `<span class="region-module__lock">🌫 Locked · ${shellSafe(unlockText(minLevel))}</span>` : ''}
      </span>
      <span class="region-module__state ${locked ? 'is-locked' : ''}">
        ${locked ? '🔒' : '<span aria-hidden="true">→</span>'}
      </span>
    </button>`;
}

function regionSectionHtml(regionKey, userLevel) {
  const region = REGIONS.find((r) => r.key === regionKey);
  if (!region) return '';
  return `
    <section class="region-block region-accent-${region.accent}" aria-labelledby="region-title-${region.key}">
      <div class="region-block__head">
        <span class="region-block__icon" aria-hidden="true">${region.icon}</span>
        <div class="region-block__titles">
          <h2 class="region-block__title" id="region-title-${region.key}">${shellSafe(region.name)}</h2>
          <p class="region-block__plain">${shellSafe(region.plain)}</p>
        </div>
      </div>
      <div class="region-modules">
        ${region.modules.map((id) => moduleCardHtml(id, userLevel)).join('')}
      </div>
    </section>`;
}

function bindRegionModuleClicks(mount) {
  mount.querySelectorAll('[data-module]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const meta = moduleMeta(btn.getAttribute('data-module'));
      const userLevel = getStudentLevel(S.user);
      const nav = findNavItem(meta.route);
      const minLevel = moduleMinLevel(meta.id, nav);
      if (typeof canAccessLevel === 'function' && !canAccessLevel(userLevel, minLevel)) {
        if (typeof window.showLevelLockedModal === 'function') {
          window.showLevelLockedModal({ requiredLevel: minLevel, currentLevel: userLevel, moduleName: meta.label });
        } else {
          toast(`🔒 ${meta.label} requires ${minLevel} rank to unlock.`, 'coral');
        }
        return;
      }
      openModule(meta.route, meta.tab);
    });
  });
}

function renderRegionHub(mount, regionKeys, title, subtitle) {
  const userLevel = getStudentLevel(S.user);
  mount.innerHTML = `
    <div class="view-page-head">
      <h1 class="view-page-head__title">${shellSafe(title)}</h1>
      <p class="view-page-head__sub">${shellSafe(subtitle || '')}</p>
    </div>
    <div class="region-list">
      ${regionKeys.map((key) => regionSectionHtml(key, userLevel)).join('')}
    </div>`;
  bindRegionModuleClicks(mount);
}

/* ------------------------------ destinations ------------------------------ */

VIEW_RENDERERS['map'] = async (mount) => {
  // Phase 2: the existing kingdom map until the living map lands in Phase 3.
  if (typeof VIEW_RENDERERS['kingdoms'] === 'function') return VIEW_RENDERERS['kingdoms'](mount);
  mount.innerHTML = '<div class="view-page-head"><h1 class="view-page-head__title">Map</h1><p class="view-page-head__sub">The kingdom map is loading.</p></div>';
};

VIEW_RENDERERS['practise'] = async (mount) => {
  renderRegionHub(mount, ['build', 'listen', 'prove'], 'Practise', 'Build skills, listen and read, and prove what you know.');
};

VIEW_RENDERERS['speak'] = async (mount) => {
  renderRegionHub(mount, ['speak'], 'Speak', 'Say it out loud, in public and under pressure.');
};

VIEW_RENDERERS['together'] = async (mount) => {
  renderRegionHub(mount, ['together'], 'Together', 'Practise with classmates.');
};

VIEW_RENDERERS['me'] = async (mount) => {
  const user = (typeof S !== 'undefined' && S.user) || {};
  const level = typeof getStudentLevel === 'function' ? getStudentLevel(user) : 'Beginner';
  const links = [
    { route: 'profile', icon: 'user', label: 'Dragon Rider Profile', plain: 'Your account, class and learning status' },
    { route: 'progress', icon: 'trophy', label: 'Dragon Progression & Badges', plain: 'XP, badges and dragon evolution' },
    { route: 'tutor', icon: 'message', label: 'Ignis: Dragon Mentor', plain: 'Ask your AI mentor anything' },
  ];
  mount.innerHTML = `
    <div class="view-page-head">
      <h1 class="view-page-head__title">Me</h1>
      <p class="view-page-head__sub">${shellSafe(tierTitleFor(level))} · ${shellSafe(level)}</p>
    </div>
    <div class="region-block region-accent-prove">
      <div class="region-modules">
        ${links
          .map(
            (l) => `
          <button type="button" class="region-module" data-route="${l.route}">
            <span class="region-module__icon" aria-hidden="true">${moduleIconHtml(l.icon)}</span>
            <span class="region-module__body">
              <span class="region-module__name">${shellSafe(l.label)}</span>
              <span class="region-module__plain">${shellSafe(l.plain)}</span>
            </span>
            <span class="region-module__state" aria-hidden="true">→</span>
          </button>`
          )
          .join('')}
      </div>
      <div class="me-actions">
        <button type="button" class="me-action" id="me-theme">🎨 Theme: light / dark</button>
        <button type="button" class="me-action" id="me-sound">🔔 Sound on / off</button>
        <button type="button" class="me-action me-action--danger" id="me-signout">Sign out</button>
      </div>
    </div>`;

  mount.querySelectorAll('[data-route]').forEach((btn) => {
    btn.addEventListener('click', () => setView(btn.getAttribute('data-route')));
  });
  const themeBtn = mount.querySelector('#me-theme');
  if (themeBtn) themeBtn.addEventListener('click', () => { toggleTheme(); renderTopbar(); });
  const soundBtn = mount.querySelector('#me-sound');
  if (soundBtn) {
    soundBtn.addEventListener('click', () => {
      if (window.DragonMascot && window.DragonMascot.toggleSound) {
        const active = window.DragonMascot.toggleSound();
        toast(active ? 'Dragon Chimes & Audio: Active 🔔' : 'Sound Muted 🔕', 'voice');
        renderTopbar();
      }
    });
  }
  const signoutBtn = mount.querySelector('#me-signout');
  if (signoutBtn) signoutBtn.addEventListener('click', () => logout());
};

window.LinGrowShell = {
  REGIONS,
  NAV_DESTINATIONS,
  DESTINATION_OF_VIEW,
  moduleMeta,
  openModule,
};
