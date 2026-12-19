(function () {
  'use strict';
  window.LinGrowDiscover = window.LinGrowDiscover || {};

  async function renderBoosterPanel(panel, video) {
    if (!panel || !video) return;
    panel.innerHTML = `<div class="empty-state">Loading English Booster…</div>`;

    try {
      const { booster } = await window.LinGrowDiscover.api.getBooster(video._id);
      panel.textContent = '';

      const header = document.createElement('div');
      header.className = 'row';
      header.style.justifyContent = 'space-between';
      header.innerHTML = `
        <div>
          <h3 style="margin:0;font-size:16px">⚡ English Booster</h3>
          <div style="font-size:12px;color:var(--color-text-muted)">
            ${booster.sourceBasis === 'authorized_transcript' ? 'Based on authorized transcript' : 'Topic-based English practice'}
          </div>
        </div>
        <span class="pill voice">${esc(video.mainCategory)}</span>
      `;
      panel.appendChild(header);

      // 1. Vocabulary
      const vocabCard = document.createElement('div');
      vocabCard.className = 'discover-booster-card';
      const vTitle = document.createElement('div');
      vTitle.style.cssText = 'font-weight:700;font-size:13.5px;margin-bottom:8px';
      vTitle.textContent = '1. Key Vocabulary';
      vocabCard.appendChild(vTitle);

      for (const v of booster.vocabulary || []) {
        const row = document.createElement('div');
        row.style.cssText = 'padding:8px 0;border-top:1px solid var(--color-border)';
        const top = document.createElement('div');
        top.className = 'row gap-xs';
        top.style.alignItems = 'center';

        const wordEl = document.createElement('strong');
        wordEl.textContent = `${v.word} `;
        const posEl = document.createElement('span');
        posEl.style.cssText = 'font-size:11.5px;color:var(--color-text-muted)';
        posEl.textContent = `(${v.partOfSpeech}) ${v.phonetic || ''}`;

        const speakBtn = document.createElement('button');
        speakBtn.type = 'button';
        speakBtn.className = 'btn btn-ghost btn-sm';
        speakBtn.textContent = '🔊';
        speakBtn.setAttribute('aria-label', `Pronounce ${v.word}`);
        speakBtn.onclick = () => {
          if (window.SpeechOutput && window.SpeechOutput.speak) {
            window.SpeechOutput.speak(v.word);
          }
        };

        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'btn btn-secondary btn-sm';
        saveBtn.textContent = '+ Save Word';
        saveBtn.onclick = async () => {
          saveBtn.disabled = true;
          try {
            const res = await window.LinGrowDiscover.api.saveBoosterWord(video._id, v.word);
            saveBtn.textContent = 'Saved ✓';
            if (res.xpAwarded > 0 && typeof syncUserXp === 'function') syncUserXp(res.xpAwarded);
          } catch (err) {
            apiError(err);
            saveBtn.disabled = false;
          }
        };

        top.append(wordEl, posEl, speakBtn, saveBtn);
        row.appendChild(top);

        const meaning = document.createElement('div');
        meaning.style.cssText = 'font-size:12.5px;margin-top:4px';
        meaning.textContent = v.meaning;
        row.appendChild(meaning);

        if (v.example) {
          const ex = document.createElement('div');
          ex.style.cssText = 'font-size:12px;color:var(--color-text-muted);font-style:italic;margin-top:2px';
          ex.textContent = `"${v.example}"`;
          row.appendChild(ex);
        }
        vocabCard.appendChild(row);
      }
      panel.appendChild(vocabCard);

      // 2. Sentence Patterns
      const patCard = document.createElement('div');
      patCard.className = 'discover-booster-card';
      patCard.innerHTML = `<div style="font-weight:700;font-size:13.5px;margin-bottom:6px">2. Useful Sentence Patterns</div>`;
      for (const p of booster.sentencePatterns || []) {
        const item = document.createElement('div');
        item.style.cssText = 'margin-top:6px;font-size:12.5px';
        item.innerHTML = `<b>${esc(p.pattern)}</b> — ${esc(p.explanation)}<div style="color:var(--color-text-muted);font-style:italic">"${esc(p.example)}"</div>`;
        patCard.appendChild(item);
      }
      panel.appendChild(patCard);

      // 3. Speaking / Pronunciation Challenge
      const speakCard = document.createElement('div');
      speakCard.className = 'discover-booster-card';
      const spTitle = document.createElement('div');
      spTitle.style.cssText = 'font-weight:700;font-size:13.5px;margin-bottom:6px';
      spTitle.textContent = '3. Speaking & Pronunciation Practice';
      speakCard.appendChild(spTitle);

      const spPrompt = document.createElement('p');
      spPrompt.style.cssText = 'font-size:12.5px;color:var(--color-text-muted);margin-bottom:8px';
      spPrompt.textContent = booster.speakingPrompt || 'Speak 2-3 sentences summarizing this topic.';
      speakCard.appendChild(spPrompt);

      const spInput = document.createElement('textarea');
      spInput.rows = 2;
      spInput.style.width = '100%';
      spInput.placeholder = 'Speak using the mic or type your response…';
      speakCard.appendChild(spInput);

      const spRow = document.createElement('div');
      spRow.className = 'row gap-xs';
      spRow.style.marginTop = '8px';

      const micBtn = document.createElement('button');
      micBtn.type = 'button';
      micBtn.className = 'btn btn-secondary btn-sm';
      micBtn.textContent = '🎤 Record';
      micBtn.onclick = () => {
        if (window.SpeechInput && window.SpeechInput.supported && window.SpeechInput.supported()) {
          micBtn.textContent = 'Listening…';
          window.SpeechInput.listen({
            onResult: (txt) => {
              spInput.value = txt;
              micBtn.textContent = '🎤 Record';
            },
            onError: () => {
              micBtn.textContent = '🎤 Record';
              toast('Microphone unavailable — you can type your response.', 'amber');
            },
          });
        } else {
          toast('Speech recognition not supported in this browser; type your response below.', 'info');
        }
      };

      const spSubmit = document.createElement('button');
      spSubmit.type = 'button';
      spSubmit.className = 'btn btn-primary btn-sm';
      spSubmit.textContent = 'Check Speaking';
      const spResult = document.createElement('div');
      spResult.style.cssText = 'font-size:12.5px;margin-top:8px';

      spSubmit.onclick = async () => {
        if (!spInput.value.trim()) return toast('Enter or record a response first.', 'amber');
        spSubmit.disabled = true;
        try {
          const res = await window.LinGrowDiscover.api.submitSpeaking(video._id, spInput.value.trim(), 'speaking');
          spResult.textContent = `Score: ${res.score}% — ${res.feedback}${res.xpAwarded ? ` (+${res.xpAwarded} XP)` : ''}`;
        } catch (err) {
          apiError(err);
        } finally {
          spSubmit.disabled = false;
        }
      };

      spRow.append(micBtn, spSubmit);
      speakCard.append(spRow, spResult);
      panel.appendChild(speakCard);

      // 4. Quick Quiz
      const quizCard = document.createElement('div');
      quizCard.className = 'discover-booster-card';
      const qTitle = document.createElement('div');
      qTitle.style.cssText = 'font-weight:700;font-size:13.5px;margin-bottom:8px';
      qTitle.textContent = '4. Quick Comprehension & Vocabulary Quiz';
      quizCard.appendChild(qTitle);

      const answers = new Array((booster.quizQuestions || []).length).fill(-1);
      (booster.quizQuestions || []).forEach((q, qIdx) => {
        const qWrap = document.createElement('div');
        qWrap.style.marginBottom = '10px';
        const qPrompt = document.createElement('div');
        qPrompt.style.cssText = 'font-size:13px;font-weight:600;margin-bottom:4px';
        qPrompt.textContent = `${qIdx + 1}. ${q.prompt}`;
        qWrap.appendChild(qPrompt);

        q.options.forEach((opt, oIdx) => {
          const lbl = document.createElement('label');
          lbl.style.cssText = 'display:block;font-size:12.5px;margin:2px 0;cursor:pointer';
          const radio = document.createElement('input');
          radio.type = 'radio';
          radio.name = `discover-q-${video._id}-${qIdx}`;
          radio.onchange = () => { answers[qIdx] = oIdx; };
          lbl.append(radio, document.createTextNode(' ' + opt));
          qWrap.appendChild(lbl);
        });
        quizCard.appendChild(qWrap);
      });

      const qSubmit = document.createElement('button');
      qSubmit.type = 'button';
      qSubmit.className = 'btn btn-primary btn-sm';
      qSubmit.textContent = 'Submit Quiz';
      const qOut = document.createElement('div');
      qOut.style.cssText = 'font-size:12.5px;margin-top:8px;font-weight:600';

      qSubmit.onclick = async () => {
        if (answers.some((a) => a < 0)) return toast('Please answer all questions.', 'amber');
        qSubmit.disabled = true;
        try {
          const res = await window.LinGrowDiscover.api.submitQuiz(video._id, answers);
          qOut.textContent = `Accuracy: ${res.accuracy}% (${res.correct}/${res.total})${res.xpAwarded ? ` · +${res.xpAwarded} XP earned!` : ' · Completed'}`;
        } catch (err) {
          apiError(err);
        } finally {
          qSubmit.disabled = false;
        }
      };
      quizCard.append(qSubmit, qOut);
      panel.appendChild(quizCard);
    } catch (err) {
      panel.innerHTML = `<div class="error-box">Could not load English Booster: ${esc(err.message)}</div>`;
    }
  }

  window.LinGrowDiscover.booster = { renderBoosterPanel };
})();
