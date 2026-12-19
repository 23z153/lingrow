(function () {
  'use strict';
  window.LinGrowDiscover = window.LinGrowDiscover || {};

  async function renderPreferences(container, { onSaved } = {}) {
    container.innerHTML = `<div class="empty-state">Loading your Discover interests…</div>`;
    try {
      const { catalog, preferences } = await window.LinGrowDiscover.api.getInterests();
      const selected = new Set(preferences.interests || []);
      const goals = new Set(preferences.learningGoals || ['vocabulary', 'listening']);
      let englishLevel = preferences.englishLevel || 'B1';
      let preferredLanguage = preferences.preferredLanguage || 'en';
      let interestRatio = preferences.interestRatio ?? 0.7;

      const groups = {};
      for (const item of catalog || []) {
        if (!groups[item.group]) groups[item.group] = [];
        groups[item.group].push(item);
      }

      container.innerHTML = '';
      const card = document.createElement('div');
      card.className = 'card';

      const heading = document.createElement('h3');
      heading.textContent = 'Personalize Your Discover Realm';
      heading.style.marginBottom = '6px';
      card.appendChild(heading);

      const sub = document.createElement('p');
      sub.style.cssText = 'font-size:13px;color:var(--color-text-muted);margin-bottom:16px';
      sub.textContent = 'Select topics you love and tune your English-learning balance.';
      card.appendChild(sub);

      for (const [groupName, items] of Object.entries(groups)) {
        const grp = document.createElement('div');
        grp.className = 'discover-interest-group';
        const title = document.createElement('div');
        title.className = 'discover-interest-group-title';
        title.textContent = groupName;
        grp.appendChild(title);

        const grid = document.createElement('div');
        grid.className = 'discover-chip-grid';
        for (const item of items) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `discover-chip ${selected.has(item.slug) ? 'selected' : ''}`;
          btn.setAttribute('aria-pressed', String(selected.has(item.slug)));
          const ic = document.createElement('i');
          ic.className = `bi ${item.icon || 'bi-stars'}`;
          btn.appendChild(ic);
          btn.appendChild(document.createTextNode(' ' + item.name));
          btn.onclick = () => {
            if (selected.has(item.slug)) selected.delete(item.slug);
            else selected.add(item.slug);
            const active = selected.has(item.slug);
            btn.classList.toggle('selected', active);
            btn.setAttribute('aria-pressed', String(active));
          };
          grid.appendChild(btn);
        }
        grp.appendChild(grid);
        card.appendChild(grp);
      }

      const controls = document.createElement('div');
      controls.className = 'grid grid-2';
      controls.style.cssText = 'gap:14px;margin-top:14px';

      // Level selector
      const lvlWrap = document.createElement('div');
      lvlWrap.innerHTML = `<label class="field-label">English Proficiency Level</label>`;
      const lvlSelect = document.createElement('select');
      ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].forEach((lvl) => {
        const opt = document.createElement('option');
        opt.value = lvl;
        opt.textContent = lvl;
        if (lvl === englishLevel) opt.selected = true;
        lvlSelect.appendChild(opt);
      });
      lvlSelect.onchange = () => { englishLevel = lvlSelect.value; };
      lvlWrap.appendChild(lvlSelect);
      controls.appendChild(lvlWrap);

      // Language selector
      const langWrap = document.createElement('div');
      langWrap.innerHTML = `<label class="field-label">Preferred Content Language</label>`;
      const langSelect = document.createElement('select');
      [
        { code: 'en', label: 'English (en)' },
        { code: 'en-in', label: 'English - India (en-in)' },
        { code: 'en-gb', label: 'English - UK (en-gb)' },
      ].forEach((l) => {
        const opt = document.createElement('option');
        opt.value = l.code;
        opt.textContent = l.label;
        if (l.code === preferredLanguage) opt.selected = true;
        langSelect.appendChild(opt);
      });
      langSelect.onchange = () => { preferredLanguage = langSelect.value; };
      langWrap.appendChild(langSelect);
      controls.appendChild(langWrap);
      card.appendChild(controls);

      // Ratio slider
      const ratioWrap = document.createElement('div');
      ratioWrap.style.marginTop = '14px';
      const ratioLabel = document.createElement('label');
      ratioLabel.className = 'field-label';
      const updateRatioLabel = () => {
        const pct = Math.round(interestRatio * 100);
        ratioLabel.textContent = `Feed Balance: ${pct}% Personal Interests / ${100 - pct}% English-Learning Videos`;
      };
      updateRatioLabel();
      const ratioInput = document.createElement('input');
      ratioInput.type = 'range';
      ratioInput.min = '0';
      ratioInput.max = '100';
      ratioInput.step = '10';
      ratioInput.value = String(Math.round(interestRatio * 100));
      ratioInput.style.width = '100%';
      ratioInput.oninput = () => {
        interestRatio = Number(ratioInput.value) / 100;
        updateRatioLabel();
      };
      ratioWrap.appendChild(ratioLabel);
      ratioWrap.appendChild(ratioInput);
      card.appendChild(ratioWrap);

      // Goals
      const goalsWrap = document.createElement('div');
      goalsWrap.style.marginTop = '14px';
      const goalsTitle = document.createElement('div');
      goalsTitle.className = 'field-label';
      goalsTitle.textContent = 'Learning Goals';
      goalsWrap.appendChild(goalsTitle);
      const goalsGrid = document.createElement('div');
      goalsGrid.className = 'discover-chip-grid';
      ['vocabulary', 'listening', 'pronunciation', 'speaking', 'grammar', 'interview_prep'].forEach((g) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `discover-chip ${goals.has(g) ? 'selected' : ''}`;
        btn.textContent = g.replace(/_/g, ' ');
        btn.onclick = () => {
          if (goals.has(g)) goals.delete(g);
          else goals.add(g);
          btn.classList.toggle('selected', goals.has(g));
        };
        goalsGrid.appendChild(btn);
      });
      goalsWrap.appendChild(goalsGrid);
      card.appendChild(goalsWrap);

      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'btn btn-primary';
      saveBtn.style.marginTop = '18px';
      saveBtn.textContent = 'Save Preferences & Refresh Feed';
      saveBtn.onclick = async () => {
        saveBtn.disabled = true;
        try {
          await window.LinGrowDiscover.api.updateInterests({
            interests: Array.from(selected),
            englishLevel,
            learningGoals: Array.from(goals),
            preferredLanguage,
            interestRatio,
          });
          toast('Discover preferences saved!', 'sprout');
          if (typeof onSaved === 'function') onSaved();
        } catch (err) {
          apiError(err);
        } finally {
          saveBtn.disabled = false;
        }
      };
      card.appendChild(saveBtn);
      container.appendChild(card);
    } catch (err) {
      container.innerHTML = `<div class="error-box">Could not load interests: ${esc(err.message)}</div>`;
    }
  }

  window.LinGrowDiscover.preferences = { renderPreferences };
})();
