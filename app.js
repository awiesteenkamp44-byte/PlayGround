/* Raai die Lied — speletjielogika */
(function () {
  'use strict';

  const DATA = window.MUSIC_DATA || { songs: [], packs: {} };
  const SONGS = DATA.songs || [];
  const PACKS = DATA.packs || {};
  const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
  const ROUNDS = 8;
  const ROUND_SECONDS = 25;
  const BASE_POINTS = 100;
  const TIME_BONUS_PER_SECOND = 4;
  const HINT_COST = 25;
  const STORAGE_BEST = 'raaiDieLied.best.v1';
  const STORAGE_SOUND = 'raaiDieLied.sound.v1';
  const RING_CIRCUMFERENCE = 2 * Math.PI * 30;

  const $ = (id) => document.getElementById(id);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const el = {
    body: document.body,
    home: $('homeScreen'),
    game: $('gameScreen'),
    result: $('resultScreen'),
    brandLink: $('brandLink'),
    howBtn: $('howBtn'),
    aboutBtn: $('aboutBtn'),
    soundBtn: $('soundBtn'),
    soundBtnGame: $('soundBtnGame'),
    soundLabel: $('soundLabel'),
    howDialog: $('howDialog'),
    aboutDialog: $('aboutDialog'),
    quitDialog: $('quitDialog'),
    stayBtn: $('stayBtn'),
    leaveBtn: $('leaveBtn'),
    startBtn: $('startBtn'),
    selectionBlurb: $('selectionBlurb'),
    packButtons: $$('.pack'),
    gamePackTag: $('packTag'),
    quitBtn: $('quitBtn'),
    roundNow: $('roundNow'),
    roundTotal: $('roundTotal'),
    roundDots: $('roundDots'),
    scoreNow: $('scoreNow'),
    playerCard: $('playerCard'),
    turntable: $('turntable'),
    playBtn: $('playBtn'),
    waveform: $('waveform'),
    waveBars: $('waveBars'),
    waveBarsPlayed: $('waveBarsPlayed'),
    audioStatus: $('audioStatus'),
    audioTime: $('audioTime'),
    audioEl: $('audioEl'),
    quizCard: $('quizCard'),
    questionView: $('questionView'),
    revealView: $('revealView'),
    timerBox: $('timerBox'),
    timerRing: $('timerRing'),
    timerNum: $('timerNum'),
    hintArtistBtn: $('hintArtistBtn'),
    hintYearBtn: $('hintYearBtn'),
    clueRow: $('clueRow'),
    artistClue: $('artistClue'),
    yearClue: $('yearClue'),
    artistClueText: $('artistClueText'),
    yearClueText: $('yearClueText'),
    answers: $('answers'),
    streakBadge: $('streakBadge'),
    streakCount: $('streakCount'),
    quizTip: $('quizTip'),
    revealSeal: $('resultSeal'),
    revealPoints: $('revealPoints'),
    revealCover: $('revealCover'),
    revealLabel: $('revealLabel'),
    revealTitle: $('revealTitle'),
    revealArtist: $('revealArtist'),
    revealFact: $('revealFact'),
    revealBreakdown: $('revealBreakdown'),
    nextBtn: $('nextBtn'),
    nextLabel: $('nextLabel'),
    sourceLink: $('sourceLink'),
    resultEyebrow: $('resultEyebrow'),
    resultEmoji: $('resultEmoji'),
    resultTitle: $('resultTitle'),
    resultSub: $('resultSub'),
    finalScore: $('finalScore'),
    newRecord: $('newRecord'),
    statCorrect: $('statCorrect'),
    statAccuracy: $('statAccuracy'),
    statStreak: $('statStreak'),
    statBest: $('statBest'),
    againBtn: $('againBtn'),
    changePackBtn: $('changePackBtn'),
    shareBtn: $('shareBtn'),
    reviewMeta: $('reviewMeta'),
    reviewList: $('reviewList'),
    toast: $('toast'),
    confetti: $('confetti'),
    srStatus: $('srStatus')
  };

  const state = {
    packKey: 'volle',
    queue: [],
    index: 0,
    total: ROUNDS,
    score: 0,
    correctCount: 0,
    streak: 0,
    bestStreak: 0,
    history: [],
    answered: false,
    current: null,
    options: [],
    hints: { artist: false, year: false },
    hintCost: 0,
    timeLeft: ROUND_SECONDS,
    timerEndAt: 0,
    timerRunning: false,
    timerInterval: null,
    revealTimer: null,
    soundOn: true,
    isPlaying: false,
    bests: {},
    lastResult: null
  };

  /* ───────────────────────────── hulpmiddels ───────────────────────────── */

  const storage = {
    get(key, fallback) {
      try {
        const raw = window.localStorage.getItem(key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (err) {
        return fallback;
      }
    },
    set(key, value) {
      try {
        window.localStorage.setItem(key, JSON.stringify(value));
      } catch (err) {
        /* private mode of berging vol — ignoreer */
      }
    }
  };

  function shuffle(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function normalize(text) {
    return String(text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function formatTime(seconds) {
    const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
    const mins = Math.floor(safe / 60);
    const secs = Math.floor(safe % 60);
    return `${mins}:${String(secs).padStart(2, '0')}`;
  }

  function hashString(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  function seededRandom(seed) {
    let t = seed >>> 0;
    return function next() {
      t += 0x6d2b79f5;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function packSongs(packKey) {
    const pack = PACKS[packKey];
    if (!pack) return [];
    return (pack.songs || []).map((id) => SONG_BY_ID.get(id)).filter(Boolean);
  }

  function announce(message) {
    if (!el.srStatus) return;
    el.srStatus.textContent = '';
    window.setTimeout(() => {
      el.srStatus.textContent = message;
    }, 30);
  }

  let toastTimer = null;
  function showToast(message) {
    if (!el.toast) return;
    el.toast.textContent = message;
    el.toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      el.toast.classList.remove('is-visible');
    }, 2400);
  }

  /* ───────────────────────────── skerms ───────────────────────────── */

  function setScreen(name) {
    el.body.dataset.screen = name;
    el.home.hidden = name !== 'home';
    el.game.hidden = name !== 'game';
    el.result.hidden = name !== 'result';
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function goHome() {
    stopTimer();
    clearRevealTimer();
    stopConfetti();
    pauseAudio();
    state.answered = true;
    setScreen('home');
    refreshPackMeta();
  }

  /* ───────────────────────────── tuisblad ───────────────────────────── */

  function loadBests() {
    const stored = storage.get(STORAGE_BEST, {});
    state.bests = stored && typeof stored === 'object' ? stored : {};
  }

  function saveBest(packKey, score) {
    state.bests[packKey] = score;
    storage.set(STORAGE_BEST, state.bests);
  }

  function refreshPackMeta() {
    $$('[data-total-songs]').forEach((node) => {
      node.textContent = String(SONGS.length);
    });
    $$('[data-count-for]').forEach((node) => {
      const key = node.dataset.countFor;
      const count = packSongs(key).length;
      node.textContent = String(count);
    });
    $$('[data-best]').forEach((node) => {
      const key = node.dataset.best;
      const best = Number(state.bests[key]) || 0;
      if (best > 0) {
        node.textContent = `Beste ${best}`;
        node.hidden = false;
      } else {
        node.textContent = '';
        node.hidden = true;
      }
    });
    $$('.pack').forEach((button) => {
      const selected = button.dataset.pack === state.packKey;
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-checked', selected ? 'true' : 'false');
    });
    const pack = PACKS[state.packKey];
    if (pack && el.selectionBlurb) el.selectionBlurb.textContent = pack.blurb || '';
  }

  function selectPack(packKey, options = {}) {
    if (!PACKS[packKey]) return;
    state.packKey = packKey;
    refreshPackMeta();
    if (options.focus) {
      const btn = el.packButtons.find((b) => b.dataset.pack === packKey);
      if (btn) btn.focus();
    }
  }

  function setupHome() {
    el.packButtons.forEach((button, i) => {
      button.addEventListener('click', () => selectPack(button.dataset.pack));
      button.addEventListener('keydown', (event) => {
        const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
        if (!keys.includes(event.key)) return;
        event.preventDefault();
        let nextIndex = i;
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
          nextIndex = (i + 1) % el.packButtons.length;
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
          nextIndex = (i - 1 + el.packButtons.length) % el.packButtons.length;
        } else if (event.key === 'Home') {
          nextIndex = 0;
        } else if (event.key === 'End') {
          nextIndex = el.packButtons.length - 1;
        }
        selectPack(el.packButtons[nextIndex].dataset.pack, { focus: true });
      });
    });

    el.startBtn.addEventListener('click', () => startGame(state.packKey));
  }

  /* ───────────────────────────── klank ───────────────────────────── */

  function applySoundState(options = {}) {
    const on = state.soundOn;
    [el.soundBtn, el.soundBtnGame].forEach((btn) => {
      if (!btn) return;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.setAttribute('aria-label', on ? 'Klank is aan — skakel af' : 'Klank is af — skakel aan');
      btn.title = on ? 'Klank aan' : 'Klank af';
    });
    if (el.soundLabel) el.soundLabel.textContent = on ? 'Klank aan' : 'Klank af';
    if (el.audioEl) el.audioEl.muted = !on;
    if (options.toast) {
      showToast(on ? 'Klank aangeskakel' : 'Klank afgeskakel');
    }
  }

  function toggleSound() {
    state.soundOn = !state.soundOn;
    storage.set(STORAGE_SOUND, state.soundOn);
    applySoundState({ toast: true });
  }

  /* ───────────────────────────── speler ───────────────────────────── */

  function buildWaveform(seedText) {
    const rand = seededRandom(hashString(seedText));
    const bars = 46;
    let html = '';
    for (let i = 0; i < bars; i += 1) {
      const wave = Math.sin((i / (bars - 1)) * Math.PI);
      const shaped = 18 + wave * 38 + rand() * 42;
      const height = Math.max(14, Math.min(100, Math.round(shaped)));
      html += `<span class="wave-bar" style="height:${height}%"></span>`;
    }
    if (el.waveBars) el.waveBars.innerHTML = html;
    if (el.waveBarsPlayed) el.waveBarsPlayed.innerHTML = html;
  }

  function setWaveProgress(progress) {
    const clamped = Math.max(0, Math.min(1, progress));
    if (el.waveBarsPlayed) {
      const hide = Math.round((1 - clamped) * 1000) / 10;
      el.waveBarsPlayed.style.clipPath = `inset(0 ${hide}% 0 0)`;
    }
    if (el.waveform) {
      el.waveform.setAttribute('aria-valuenow', (clamped * 14).toFixed(1).replace(/\.0$/, ''));
    }
  }

  function updateAudioTime() {
    const audio = el.audioEl;
    const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 14;
    const current = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
    if (el.audioTime) el.audioTime.textContent = `${formatTime(current)} / ${formatTime(duration)}`;
    setWaveProgress(duration ? current / duration : 0);
  }

  function setPlayingUi(playing) {
    state.isPlaying = playing;
    if (el.playerCard) el.playerCard.classList.toggle('is-playing', playing);
    if (el.turntable) el.turntable.classList.toggle('is-playing', playing);
    if (el.playBtn) {
      el.playBtn.setAttribute('aria-label', playing ? 'Pouseer die musiekstukkie' : 'Speel die musiekstukkie');
      el.playBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    }
  }

  function pauseAudio() {
    if (!el.audioEl) return;
    if (!el.audioEl.paused) el.audioEl.pause();
    setPlayingUi(false);
  }

  function togglePlayback() {
    if (state.answered || !state.current) return;
    const audio = el.audioEl;
    if (!audio) return;
    if (audio.paused) {
      if (audio.ended || (Number.isFinite(audio.duration) && audio.currentTime >= audio.duration - 0.05)) {
        try { audio.currentTime = 0; } catch (err) { /* ignoreer */ }
      }
      const promise = audio.play();
      if (promise && typeof promise.catch === 'function') {
        promise.catch(() => {
          setPlayingUi(false);
          if (el.audioStatus) el.audioStatus.textContent = 'Kon nie die stukkie speel nie — probeer weer';
        });
      }
    } else {
      audio.pause();
    }
  }

  function seekFromPointer(clientX) {
    const rect = el.waveform.getBoundingClientRect();
    if (!rect.width) return;
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    seekToFraction(pct);
  }

  function seekToFraction(pct) {
    const audio = el.audioEl;
    const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 14;
    const clamped = Math.max(0, Math.min(1, pct));
    try {
      audio.currentTime = clamped * duration;
    } catch (err) { /* ignoreer */ }
    setWaveProgress(clamped);
    if (el.audioTime) el.audioTime.textContent = `${formatTime(clamped * duration)} / ${formatTime(duration)}`;
  }

  function setupPlayer() {
    if (!el.audioEl) return;
    const audio = el.audioEl;

    el.playBtn.addEventListener('click', togglePlayback);

    audio.addEventListener('play', () => {
      setPlayingUi(true);
      if (el.audioStatus) el.audioStatus.textContent = 'Speel nou…';
      if (el.quizCard) el.quizCard.classList.add('has-started');
    });
    audio.addEventListener('pause', () => {
      setPlayingUi(false);
      if (!audio.ended && !state.answered && el.audioStatus) {
        el.audioStatus.textContent = audio.currentTime > 0.05
          ? 'Gepouse — druk om verder te luister'
          : 'Druk op speel om te luister';
      }
    });
    audio.addEventListener('ended', () => {
      setPlayingUi(false);
      if (el.audioStatus) el.audioStatus.textContent = 'Klaar — druk weer om te herbeluister';
      const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 14;
      setWaveProgress(1);
      if (el.audioTime) el.audioTime.textContent = `${formatTime(duration)} / ${formatTime(duration)}`;
    });
    audio.addEventListener('timeupdate', updateAudioTime);
    audio.addEventListener('loadedmetadata', updateAudioTime);
    audio.addEventListener('durationchange', updateAudioTime);
    audio.addEventListener('error', () => {
      setPlayingUi(false);
      if (el.audioStatus) el.audioStatus.textContent = 'Kon nie die stukkie laai nie';
    });

    if (el.waveform) {
      let dragging = false;
      el.waveform.addEventListener('pointerdown', (event) => {
        if (state.answered) return;
        dragging = true;
        try { el.waveform.setPointerCapture(event.pointerId); } catch (err) { /* ignoreer */ }
        seekFromPointer(event.clientX);
      });
      el.waveform.addEventListener('pointermove', (event) => {
        if (!dragging) return;
        seekFromPointer(event.clientX);
      });
      const endDrag = (event) => {
        if (!dragging) return;
        dragging = false;
        try { el.waveform.releasePointerCapture(event.pointerId); } catch (err) { /* ignoreer */ }
      };
      el.waveform.addEventListener('pointerup', endDrag);
      el.waveform.addEventListener('pointercancel', endDrag);
      el.waveform.addEventListener('keydown', (event) => {
        if (state.answered) return;
        const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 14;
        const current = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
        let handled = true;
        if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
          seekToFraction((current + 1) / duration);
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
          seekToFraction((current - 1) / duration);
        } else if (event.key === 'Home') {
          seekToFraction(0);
        } else if (event.key === 'End') {
          seekToFraction(0.999);
        } else {
          handled = false;
        }
        if (handled) event.preventDefault();
      });
    }
  }

  /* ───────────────────────────── tydhouer ───────────────────────────── */

  function renderTimer() {
    const seconds = Math.max(0, Number(state.timeLeft) || 0);
    const shown = Math.max(0, Math.ceil(seconds - 0.001));
    if (el.timerNum) el.timerNum.textContent = String(shown);
    if (el.timerRing) {
      el.timerRing.style.strokeDasharray = String(RING_CIRCUMFERENCE);
      el.timerRing.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - Math.min(1, seconds / ROUND_SECONDS)));
    }
    if (el.timerBox) {
      el.timerBox.classList.toggle('is-low', seconds <= 8 && seconds > 0);
      el.timerBox.setAttribute('aria-label', `Tyd oor: ${shown} sekondes`);
    }
  }

  function stopTimer() {
    if (state.timerInterval) {
      window.clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
    state.timerRunning = false;
  }

  function tickTimer() {
    if (!state.timerRunning) return;
    const remaining = Math.max(0, (state.timerEndAt - Date.now()) / 1000);
    state.timeLeft = remaining;
    renderTimer();
    if (remaining <= 0) {
      stopTimer();
      if (!state.answered) handleAnswer(null, { timedOut: true });
    }
  }

  function startTimer(seconds) {
    stopTimer();
    state.timeLeft = Math.max(0, seconds);
    state.timerEndAt = Date.now() + state.timeLeft * 1000;
    state.timerRunning = true;
    renderTimer();
    state.timerInterval = window.setInterval(tickTimer, 100);
  }

  function pauseTimer() {
    if (!state.timerRunning) return;
    state.timeLeft = Math.max(0, (state.timerEndAt - Date.now()) / 1000);
    stopTimer();
    renderTimer();
  }

  function resumeTimer() {
    if (state.timerRunning || state.answered) return;
    if (state.timeLeft <= 0.02) return;
    state.timerEndAt = Date.now() + state.timeLeft * 1000;
    state.timerRunning = true;
    state.timerInterval = window.setInterval(tickTimer, 100);
  }

  function clearRevealTimer() {
    if (state.revealTimer) {
      window.clearTimeout(state.revealTimer);
      state.revealTimer = null;
    }
  }

  /* ───────────────────────────── rondtes ───────────────────────────── */

  function buildRoundDots() {
    if (!el.roundDots) return;
    let html = '';
    for (let i = 0; i < state.total; i += 1) {
      html += `<span class="round-dot" data-dot="${i}"></span>`;
    }
    el.roundDots.innerHTML = html;
  }

  function updateRoundDots() {
    if (!el.roundDots) return;
    $$('.round-dot', el.roundDots).forEach((dot, i) => {
      dot.classList.toggle('is-current', i === state.index && !state.answered);
      const entry = state.history[i];
      dot.classList.toggle('is-done', Boolean(entry));
      dot.classList.toggle('is-correct', Boolean(entry && entry.correct));
      dot.classList.toggle('is-wrong', Boolean(entry && !entry.correct));
    });
  }

  function updateScoreUi(bump) {
    if (!el.scoreNow) return;
    el.scoreNow.textContent = String(state.score);
    if (bump) {
      el.scoreNow.classList.remove('is-bumped');
      // herbegin die animasie
      void el.scoreNow.offsetWidth;
      el.scoreNow.classList.add('is-bumped');
    }
  }

  function buildOptions(song) {
    const usedTitles = new Set([normalize(song.title)]);
    const pool = shuffle(SONGS.filter((candidate) => {
      if (candidate.id === song.id) return false;
      const key = normalize(candidate.title);
      if (usedTitles.has(key)) return false;
      usedTitles.add(key);
      return true;
    }));
    const distractors = pool.slice(0, 3);
    return shuffle([song, ...distractors]).map((item, i) => ({
      song: item,
      key: i + 1
    }));
  }

  function renderQuestion() {
    const song = state.current;
    if (!song) return;

    state.answered = false;
    state.hints = { artist: false, year: false };
    state.hintCost = 0;
    state.options = buildOptions(song);

    if (el.roundNow) el.roundNow.textContent = String(state.index + 1);
    if (el.gamePackTag) el.gamePackTag.textContent = (PACKS[state.packKey] && PACKS[state.packKey].label) || '';
    updateRoundDots();

    if (el.questionView) el.questionView.hidden = false;
    if (el.revealView) el.revealView.hidden = true;
    if (el.revealView) el.revealView.classList.remove('is-wrong', 'is-correct');
    if (el.quizCard) el.quizCard.classList.remove('is-revealed', 'has-started');

    // leidraadbepalings
    if (el.clueRow) el.clueRow.hidden = true;
    if (el.artistClue) el.artistClue.hidden = true;
    if (el.yearClue) el.yearClue.hidden = true;
    if (el.artistClueText) el.artistClueText.textContent = '';
    if (el.yearClueText) el.yearClueText.textContent = '';
    if (el.hintArtistBtn) {
      el.hintArtistBtn.disabled = false;
      el.hintArtistBtn.classList.remove('is-used');
      el.hintArtistBtn.innerHTML = 'Artiest <span>−25</span>';
    }
    if (el.hintYearBtn) {
      el.hintYearBtn.disabled = false;
      el.hintYearBtn.classList.remove('is-used');
      el.hintYearBtn.innerHTML = 'Jaar <span>−25</span>';
    }

    // reeks
    if (el.streakBadge) {
      if (state.streak >= 2) {
        el.streakBadge.hidden = false;
        el.streakCount.textContent = String(state.streak);
      } else {
        el.streakBadge.hidden = true;
      }
    }
    if (el.quizTip) el.quizTip.textContent = 'Kies een van die vier titels.';

    // antwoorde
    if (el.answers) {
      el.answers.innerHTML = '';
      state.options.forEach((option, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'answer';
        button.dataset.index = String(index);
        button.dataset.songId = option.song.id;
        button.innerHTML = `
          <span class="answer__key" aria-hidden="true">${index + 1}</span>
          <span class="answer__title"></span>
          <span class="answer__mark" aria-hidden="true"></span>
        `;
        button.querySelector('.answer__title').textContent = option.song.title;
        button.setAttribute('aria-label', `Antwoord ${index + 1}: ${option.song.title}`);
        button.addEventListener('click', () => handleAnswer(index, {}));
        el.answers.appendChild(button);
      });
    }

    // speler
    buildWaveform(`${song.id}-${song.year}`);
    setWaveProgress(0);
    if (el.audioStatus) el.audioStatus.textContent = 'Druk op speel om te luister';
    if (el.audioTime) el.audioTime.textContent = '0:00 / 0:14';
    setPlayingUi(false);
    el.audioEl.pause();
    el.audioEl.src = song.audio;
    el.audioEl.load();
    el.audioEl.muted = !state.soundOn;
    if (el.waveform) el.waveform.tabIndex = 0;

    startTimer(ROUND_SECONDS);
    if (el.quizTitle) {
      try { el.quizTitle.focus({ preventScroll: true }); } catch (err) { /* ignoreer */ }
    }
    announce(`Ronde ${state.index + 1} van ${state.total}. Druk speel en raai die liedjie.`);
  }

  function useHint(kind) {
    if (state.answered || !state.current) return;
    if (state.hints[kind]) return;
    state.hints[kind] = true;
    state.hintCost += HINT_COST;
    if (el.clueRow) el.clueRow.hidden = false;
    if (kind === 'artist') {
      if (el.artistClue) el.artistClue.hidden = false;
      if (el.artistClueText) el.artistClueText.textContent = state.current.artist;
      if (el.hintArtistBtn) {
        el.hintArtistBtn.classList.add('is-used');
        el.hintArtistBtn.disabled = true;
        el.hintArtistBtn.innerHTML = 'Artiest <span>−25 ✓</span>';
      }
      announce(`Leidraad: die artiest is ${state.current.artist}. Dit kos 25 punte.`);
    } else {
      if (el.yearClue) el.yearClue.hidden = false;
      if (el.yearClueText) el.yearClueText.textContent = String(state.current.year);
      if (el.hintYearBtn) {
        el.hintYearBtn.classList.add('is-used');
        el.hintYearBtn.disabled = true;
        el.hintYearBtn.innerHTML = 'Jaar <span>−25 ✓</span>';
      }
      announce(`Leidraad: die jaar is ${state.current.year}. Dit kos 25 punte.`);
    }
    if (el.quizTip) el.quizTip.textContent = 'Leidraad onthul — kies nou jou antwoord.';
  }

  function handleAnswer(selectedIndex, meta = {}) {
    if (state.answered || !state.current) return;
    state.answered = true;
    clearRevealTimer();

    let remaining = 0;
    if (state.timerRunning) {
      remaining = Math.max(0, (state.timerEndAt - Date.now()) / 1000);
    } else if (!meta.timedOut) {
      remaining = Math.max(0, state.timeLeft);
    }
    state.timeLeft = remaining;
    stopTimer();
    renderTimer();
    pauseAudio();

    const song = state.current;
    const chosen = selectedIndex === null || selectedIndex === undefined ? null : state.options[selectedIndex];
    const correct = Boolean(chosen && chosen.song.id === song.id);
    const timedOut = Boolean(meta.timedOut);

    let points = 0;
    let timeBonus = 0;
    let streakBonus = 0;
    if (correct) {
      timeBonus = Math.round(remaining * TIME_BONUS_PER_SECOND);
      state.streak += 1;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
      streakBonus = Math.min(state.streak - 1, 5) * 15;
      points = Math.max(10, BASE_POINTS + timeBonus + streakBonus - state.hintCost);
      state.score += points;
      state.correctCount += 1;
    } else {
      state.streak = 0;
    }

    const entry = {
      songId: song.id,
      chosenTitle: chosen ? chosen.song.title : null,
      correct,
      timedOut,
      points,
      timeBonus,
      streakBonus,
      hintCost: state.hintCost,
      round: state.index + 1
    };
    state.history[state.index] = entry;

    updateScoreUi(correct);
    updateRoundDots();
    if (el.quizCard) el.quizCard.classList.add('is-revealed');

    // merk antwoorde
    if (el.answers) {
      $$('.answer', el.answers).forEach((button, i) => {
        button.disabled = true;
        const option = state.options[i];
        const isCorrectOption = option && option.song.id === song.id;
        const isChosen = chosen && option && option.song.id === chosen.song.id;
        if (isCorrectOption) {
          button.classList.add('is-correct');
          button.querySelector('.answer__mark').textContent = '✓';
        } else if (isChosen) {
          button.classList.add('is-wrong');
          button.querySelector('.answer__mark').textContent = '✕';
        } else {
          button.classList.add('is-dim');
        }
      });
    }

    if (el.audioStatus) {
      el.audioStatus.textContent = correct ? 'Reg gerai!' : timedOut ? 'Die tyd het uitgeloop' : 'Volgende keer vang jy hom';
    }
    if (el.quizTip) {
      el.quizTip.textContent = correct ? 'Pragtig! Sien die ontleding hieronder.' : 'Die regte antwoord word nou gewys.';
    }

    const delay = correct ? 520 : 700;
    state.revealTimer = window.setTimeout(() => {
      state.revealTimer = null;
      showReveal(entry);
    }, delay);
  }

  function showReveal(entry) {
    const song = SONG_BY_ID.get(entry.songId) || state.current;
    if (!song) return;

    if (el.questionView) el.questionView.hidden = true;
    if (el.revealView) el.revealView.hidden = false;
    if (el.revealView) {
      el.revealView.classList.toggle('is-wrong', !entry.correct);
      el.revealView.classList.toggle('is-correct', entry.correct);
    }

    if (el.revealSeal) {
      el.revealSeal.textContent = entry.correct ? 'Reg!' : entry.timedOut ? 'Tyd is om!' : 'Mis!';
    }
    if (el.revealPoints) el.revealPoints.textContent = entry.correct ? `+${entry.points}` : '+0';
    if (el.revealPoints) el.revealPoints.classList.toggle('is-zero', !entry.correct);

    if (el.revealCover) {
      el.revealCover.src = song.cover;
      el.revealCover.alt = `Hoes van ${song.title}`;
    }
    if (el.revealLabel) el.revealLabel.textContent = entry.correct ? 'Reg gerai — dit was' : 'Die regte antwoord';
    if (el.revealTitle) el.revealTitle.textContent = song.title;
    if (el.revealArtist) el.revealArtist.textContent = `${song.artist} · ${song.year}`;
    if (el.revealFact) el.revealFact.textContent = song.fact || '';

    if (el.revealBreakdown) {
      const chips = [];
      if (entry.correct) {
        chips.push({ text: 'Basispunt +100', tone: 'plus' });
        chips.push({ text: `Vinnig +${entry.timeBonus}`, tone: entry.timeBonus > 0 ? 'plus' : '' });
        if (entry.streakBonus > 0) chips.push({ text: `Reeks +${entry.streakBonus}`, tone: 'plus' });
        if (state.hints.artist) chips.push({ text: 'Artiest-leidraad −25', tone: 'minus' });
        if (state.hints.year) chips.push({ text: 'Jaar-leidraad −25', tone: 'minus' });
        chips.push({ text: `Totaal +${entry.points}`, tone: 'total' });
      } else {
        chips.push({ text: entry.timedOut ? 'Tyd het uitgeoop' : 'Gemiste antwoord', tone: 'minus' });
        chips.push({ text: '0 punte hierdie ronde', tone: '' });
      }
      el.revealBreakdown.innerHTML = '';
      chips.forEach((chip) => {
        const span = document.createElement('span');
        span.className = `breakdown-chip${chip.tone ? ` is-${chip.tone}` : ''}`;
        span.textContent = chip.text;
        el.revealBreakdown.appendChild(span);
      });
    }

    if (el.sourceLink) {
      el.sourceLink.href = song.source || '#';
      el.sourceLink.setAttribute('aria-label', `Beluister ${song.title} van ${song.artist} op Apple Music (open in nuwe venster)`);
    }

    const isLast = state.index + 1 >= state.total;
    if (el.nextLabel) el.nextLabel.textContent = isLast ? 'Sien my uitslag' : 'Volgende liedjie';
    if (el.nextBtn) {
      try { el.nextBtn.focus({ preventScroll: true }); } catch (err) { /* ignoreer */ }
    }

    const said = entry.correct
      ? `Reg! Plus ${entry.points} punte. Dit was ${song.title} deur ${song.artist}.`
      : `${entry.timedOut ? 'Tyd is om.' : 'Mis.'} Die regte antwoord was ${song.title} deur ${song.artist}.`;
    announce(said);
  }

  function goNext() {
    if (!state.answered || (el.revealView && el.revealView.hidden)) return;
    if (state.index + 1 >= state.total) {
      showResults();
      return;
    }
    state.index += 1;
    state.current = state.queue[state.index];
    renderQuestion();
  }

  function startGame(packKey) {
    const pack = PACKS[packKey];
    if (!pack) return;
    state.packKey = packKey;
    const pool = packSongs(packKey);
    if (!pool.length) {
      showToast('Geen liedjies in hierdie pakket nie.');
      return;
    }
    closeAnyDialog();
    stopConfetti();
    clearRevealTimer();
    stopTimer();
    pauseAudio();

    state.queue = shuffle(pool).slice(0, Math.min(ROUNDS, pool.length));
    state.total = state.queue.length;
    state.index = 0;
    state.score = 0;
    state.correctCount = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.history = [];
    state.answered = false;
    state.current = state.queue[0];
    state.hints = { artist: false, year: false };
    state.hintCost = 0;
    state.timeLeft = ROUND_SECONDS;

    if (el.roundTotal) el.roundTotal.textContent = String(state.total);
    if (el.scoreNow) el.scoreNow.textContent = '0';
    if (el.quizCard) el.quizCard.classList.remove('is-revealed', 'has-started');
    buildRoundDots();
    setScreen('game');
    renderQuestion();
  }

  /* ───────────────────────────── uitslag ───────────────────────────── */

  function resultCopy(pct, total) {
    if (pct === 100) {
      return {
        emoji: '🏆',
        title: 'Kampioen van die tafel!',
        sub: `Al ${total} uit ${total} reg! Jy ken jou musiek van die eerste noot tot die laaste — dié een verdien ’n staande ovasie.`
      };
    }
    if (pct >= 75) {
      return {
        emoji: '🌟',
        title: 'Stralende vertoning!',
        sub: 'Net ’n paar note gemis. Jy is besig om ’n ware musiekkundige te word — probeer gerus weer vir die volle huis.'
      };
    }
    if (pct >= 50) {
      return {
        emoji: '🎶',
        title: 'Mooi gespeel!',
        sub: '’n Soliede ronde met lekker treffers. Nog ’n bietjie luister en daardie kroon is joune.'
      };
    }
    if (pct > 0) {
      return {
        emoji: '🌱',
        title: 'Goeie begin!',
        sub: 'Daar wag nog ’n paar skatte in die musiekbank om te ontdek. Luister, raai en probeer gerus weer.'
      };
    }
    return {
      emoji: '🎧',
      title: 'Volgende keer beter!',
      sub: 'Elke liedjie wat jy leer ken, is ’n oorwinning. Skakel in, luister mooi en probeer gerus weer.'
    };
  }

  function showResults() {
    stopTimer();
    clearRevealTimer();
    pauseAudio();
    setPlayingUi(false);

    const total = state.total;
    const correct = state.correctCount;
    const pct = total ? Math.round((correct / total) * 100) : 0;
    const pack = PACKS[state.packKey] || { label: 'Raai die Lied' };

    if (el.resultEyebrow) {
      el.resultEyebrow.innerHTML = '';
      el.resultEyebrow.append(document.createTextNode(`${pack.label} · ${total} rondtes`));
    }
    const copy = resultCopy(pct, total);
    if (el.resultEmoji) el.resultEmoji.textContent = copy.emoji;
    if (el.resultTitle) el.resultTitle.textContent = copy.title;
    if (el.resultSub) el.resultSub.textContent = copy.sub;

    const previousBest = Number(state.bests[state.packKey]) || 0;
    const isNewRecord = state.score > previousBest && state.score > 0;
    const best = Math.max(previousBest, state.score);
    if (best > 0) saveBest(state.packKey, best);

    if (el.finalScore) el.finalScore.textContent = String(state.score);
    if (el.newRecord) el.newRecord.hidden = !isNewRecord;
    if (el.statCorrect) el.statCorrect.textContent = `${correct}/${total}`;
    if (el.statAccuracy) el.statAccuracy.textContent = `${pct}%`;
    if (el.statStreak) el.statStreak.textContent = String(state.bestStreak);
    if (el.statBest) el.statBest.textContent = best > 0 ? String(best) : '—';

    if (el.reviewMeta) el.reviewMeta.textContent = `${correct} van ${total} reg`;
    if (el.reviewList) {
      el.reviewList.innerHTML = '';
      state.history.forEach((entry, i) => {
        const song = SONG_BY_ID.get(entry.songId);
        if (!song) return;
        const li = document.createElement('li');
        li.className = `review-item ${entry.correct ? 'is-correct' : 'is-miss'}`;
        li.innerHTML = `
          <span class="review__mark" aria-hidden="true">${entry.correct ? '✓' : '✕'}</span>
          <img class="review__thumb" loading="lazy" width="40" height="40" alt="">
          <span class="review__text">
            <strong></strong>
            <small></small>
          </span>
          <span class="review__pts"></span>
        `;
        li.querySelector('.review__thumb').src = song.cover;
        li.querySelector('.review__thumb').alt = `Hoes van ${song.title}`;
        li.querySelector('.review__text strong').textContent = song.title;
        const detail = entry.correct
          ? `${song.artist} · ${song.year}`
          : entry.chosenTitle
            ? `${song.artist} · jou antwoord: ${entry.chosenTitle}`
            : `${song.artist} · geen antwoord`;
        li.querySelector('.review__text small').textContent = detail;
        li.querySelector('.review__text small').title = detail;
        li.querySelector('.review__pts').textContent = `+${entry.points}`;
        li.setAttribute('aria-label', `Ronde ${i + 1}: ${entry.correct ? 'reg' : 'mis'}, ${song.title}, ${entry.points} punte`);
        el.reviewList.appendChild(li);
      });
    }

    state.lastResult = { total, correct, pct, score: state.score };
    setScreen('result');
    if (el.resultTitle) {
      try { el.resultTitle.focus({ preventScroll: true }); } catch (err) { /* ignoreer */ }
    }
    announce(`Uitslag: ${copy.title} ${state.score} punte, ${correct} van ${total} reg.`);
    if (pct >= 75) launchConfetti();
    refreshPackMeta();
  }

  function shareResult() {
    const res = state.lastResult;
    if (!res) return;
    const pack = PACKS[state.packKey] || { label: 'Raai die Lied' };
    const marks = state.history.map((entry) => (entry.correct ? '🟩' : '⬛')).join('');
    const url = `${window.location.href.split('#')[0].split('?')[0]}`;
    const text = [
      `Raai die Lied — ${pack.label}`,
      marks,
      `${res.score} punte · ${res.correct}/${res.total} reg (${res.pct}%)`,
      `Speel self: ${url}`
    ].join('\n');

    const done = () => showToast('Telling gekopieer om te deel!');
    if (navigator.share) {
      navigator.share({ title: 'Raai die Lied', text }).catch(() => {
        copyText(text).then(done).catch(() => showToast(text));
      });
      return;
    }
    copyText(text).then(done).catch(() => showToast('Kon nie die telling kopieer nie.'));
  }

  function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text);
    }
    return new Promise((resolve, reject) => {
      try {
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(area);
        if (ok) resolve();
        else reject(new Error('copy failed'));
      } catch (err) {
        reject(err);
      }
    });
  }

  /* ───────────────────────────── konfetti ───────────────────────────── */

  let confettiFrame = 0;
  let confettiTimeout = 0;

  function stopConfetti() {
    if (confettiFrame) window.cancelAnimationFrame(confettiFrame);
    confettiFrame = 0;
    window.clearTimeout(confettiTimeout);
    if (el.confetti) {
      const ctx = el.confetti.getContext && el.confetti.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, el.confetti.width, el.confetti.height);
      el.confetti.classList.remove('is-active');
    }
  }

  function launchConfetti() {
    const canvas = el.confetti;
    if (!canvas || !canvas.getContext) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    canvas.classList.add('is-active');

    const colors = ['#F0B542', '#D6532F', '#1D2420', '#F7EFE1', '#3E6B4F', '#E7A387'];
    const pieces = Array.from({ length: 130 }, () => ({
      x: width * (0.15 + Math.random() * 0.7),
      y: -20 - Math.random() * height * 0.35,
      vx: (Math.random() - 0.5) * 3.4,
      vy: 2.2 + Math.random() * 4.2,
      size: 5 + Math.random() * 7,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.24,
      color: colors[Math.floor(Math.random() * colors.length)],
      shape: Math.random() > 0.35 ? 'rect' : 'circle',
      sway: Math.random() * Math.PI * 2
    }));

    const start = performance.now();
    const duration = 2800;

    function frame(now) {
      const elapsed = now - start;
      ctx.clearRect(0, 0, width, height);
      const fade = Math.max(0, 1 - Math.max(0, elapsed - duration + 700) / 700);
      pieces.forEach((p) => {
        p.x += p.vx + Math.sin((elapsed / 420) + p.sway) * 0.9;
        p.y += p.vy;
        p.rot += p.vr;
        if (p.y > height + 30 && elapsed < duration) {
          p.y = -20;
          p.x = width * (0.1 + Math.random() * 0.8);
        }
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === 'rect') {
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });
      if (elapsed < duration + 700) {
        confettiFrame = window.requestAnimationFrame(frame);
      } else {
        stopConfetti();
      }
    }

    if (confettiFrame) window.cancelAnimationFrame(confettiFrame);
    confettiFrame = window.requestAnimationFrame(frame);
  }

  /* ───────────────────────────── modale ───────────────────────────── */

  function openDialog(dialog) {
    if (!dialog) return;
    if (dialog.open) return;
    pauseForDialog();
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  function closeAnyDialog() {
    $$('dialog[open]').forEach((dialog) => {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    });
  }

  function pauseForDialog() {
    if (el.body.dataset.screen === 'game' && !state.answered) {
      pauseTimer();
      pauseAudio();
    } else if (el.audioEl && !el.audioEl.paused) {
      el.audioEl.pause();
    }
  }

  function handleDialogClose() {
    if (el.body.dataset.screen === 'game' && !state.answered) {
      resumeTimer();
    }
  }

  function setupDialogs() {
    $$('dialog.modal').forEach((dialog) => {
      dialog.addEventListener('close', handleDialogClose);
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog) {
          if (typeof dialog.close === 'function') dialog.close();
          else dialog.removeAttribute('open');
        }
      });
      $$('[data-close-dialog]', dialog).forEach((btn) => {
        btn.addEventListener('click', () => {
          if (typeof dialog.close === 'function') dialog.close();
          else dialog.removeAttribute('open');
        });
      });
    });

    if (el.howBtn) el.howBtn.addEventListener('click', () => openDialog(el.howDialog));
    if (el.aboutBtn) el.aboutBtn.addEventListener('click', () => openDialog(el.aboutDialog));

    if (el.quitBtn) el.quitBtn.addEventListener('click', () => openDialog(el.quitDialog));

    if (el.stayBtn) {
      el.stayBtn.addEventListener('click', () => {
        if (el.quitDialog.open) el.quitDialog.close();
      });
    }
    if (el.leaveBtn) {
      el.leaveBtn.addEventListener('click', () => {
        if (el.quitDialog.open) el.quitDialog.close();
        goHome();
      });
    }
    if (el.quitDialog) {
      // as die dialog reeds toegemaak is voordat goHome loop, verwyder die vlag
      el.quitDialog.addEventListener('close', () => {
        if (el.body.dataset.screen !== 'game') return;
      });
    }
  }

  /* ───────────────────────────── sleutelbord ───────────────────────────── */

  function setupKeyboard() {
    document.addEventListener('keydown', (event) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if ($$('dialog[open]').length) return;
      if (el.body.dataset.screen !== 'game') return;

      const target = event.target;
      const tag = target && target.tagName ? target.tagName.toLowerCase() : '';
      const isInteractive = tag === 'button' || tag === 'a' || tag === 'input' || tag === 'textarea' || tag === 'select' || (target && target.isContentEditable);
      const revealOpen = el.revealView && !el.revealView.hidden;

      if (!revealOpen && /^[1-4]$/.test(event.key)) {
        event.preventDefault();
        const index = Number(event.key) - 1;
        if (index < state.options.length) handleAnswer(index, {});
        return;
      }

      if (event.key === ' ' || event.code === 'Space') {
        if (revealOpen) return;
        if (isInteractive) return;
        event.preventDefault();
        togglePlayback();
        return;
      }

      if (event.key === 'Enter') {
        if (revealOpen) {
          if (isInteractive) return;
          event.preventDefault();
          goNext();
        }
      }
    });
  }

  /* ───────────────────────────── begin ───────────────────────────── */

  function init() {
    const storedSound = storage.get(STORAGE_SOUND, true);
    state.soundOn = storedSound !== false;
    loadBests();

    if (el.timerRing) {
      el.timerRing.style.strokeDasharray = String(RING_CIRCUMFERENCE);
      el.timerRing.style.strokeDashoffset = '0';
    }

    setupHome();
    setupPlayer();
    setupDialogs();
    setupKeyboard();
    applySoundState();

    [el.soundBtn, el.soundBtnGame].forEach((btn) => {
      if (btn) btn.addEventListener('click', toggleSound);
    });

    if (el.hintArtistBtn) el.hintArtistBtn.addEventListener('click', () => useHint('artist'));
    if (el.hintYearBtn) el.hintYearBtn.addEventListener('click', () => useHint('year'));
    if (el.nextBtn) el.nextBtn.addEventListener('click', goNext);
    if (el.againBtn) el.againBtn.addEventListener('click', () => startGame(state.packKey));
    if (el.changePackBtn) el.changePackBtn.addEventListener('click', goHome);
    if (el.shareBtn) el.shareBtn.addEventListener('click', shareResult);

    if (el.brandLink) {
      el.brandLink.addEventListener('click', (event) => {
        event.preventDefault();
        if (el.body.dataset.screen === 'game') {
          openDialog(el.quitDialog);
        } else if (el.body.dataset.screen === 'result') {
          goHome();
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    }

    // as die blaaier gewissel word, moenie die tydhouer laat weghardloop nie
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && el.body.dataset.screen === 'game' && !state.answered) {
        pauseAudio();
      }
    });

    if (el.resultTitle) el.resultTitle.tabIndex = -1;
    if (el.quizTitle) el.quizTitle.tabIndex = -1;

    refreshPackMeta();
    setScreen('home');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
