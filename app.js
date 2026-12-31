/* Raai die Lied — speletjielogika */
(function () {
  'use strict';

  const DATA = window.MUSIC_DATA || { songs: [], packs: {} };
  const SONG_FIELDS = Array.isArray(DATA.fields) ? DATA.fields : null;
  const SONGS = SONG_FIELDS
    ? (DATA.songs || []).map((row) => {
      const song = {};
      SONG_FIELDS.forEach((field, i) => {
        if (row[i] !== null && row[i] !== undefined) song[field] = row[i];
      });
      if (!song.fact) song.fact = `’n ${song.year}-snit deur ${song.artist}.`;
      if (!song.source && song.trackId) song.source = `https://music.apple.com/za/song/${song.trackId}?uo=4`;
      return song;
    })
    : (DATA.songs || []);
  const PACKS = DATA.packs || {};
  const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
  const ROUNDS = 10;
  const ROUND_SECONDS = 25;
  const CLIP_SECONDS = 14;
  const BASE_POINTS = 100;
  const TIME_BONUS_PER_SECOND = 4;
  const HINT_COST = 25;
  const STORAGE_BEST = 'raaiDieLied.best.v1';
  const STORAGE_SOUND = 'raaiDieLied.sound.v1';
  const STORAGE_MODE = 'raaiDieLied.mode.v1';
  const RING_CIRCUMFERENCE = 2 * Math.PI * 30;
  const QUESTION_TYPES = ['titel', 'kunstenaar', 'jaar'];
  const HINT_LABELS = { title: 'Titel', artist: 'Kunstenaar', year: 'Jaar' };
  const MODE_DEFS = {
    titel: {
      label: 'Titel',
      kicker: 'Raai die liedjie',
      question: 'Watter liedjie hoor jy?',
      tip: 'Kies een van die vier titels.',
      answersLabel: 'Kies die liedjie',
      field: 'title',
      hints: ['artist', 'year'],
      homeHint: 'Luister en kies die liedjietitel uit vier opsies.'
    },
    kunstenaar: {
      label: 'Kunstenaar',
      kicker: 'Raai die kunstenaar',
      question: 'Wie sing hierdie liedjie?',
      tip: 'Kies een van die vier kunstenaars.',
      answersLabel: 'Kies die kunstenaar',
      field: 'artist',
      hints: ['title', 'year'],
      homeHint: 'Luister en kies wie die liedjie sing uit vier kunstenaars.'
    },
    jaar: {
      label: 'Jaar',
      kicker: 'Raai die jaar',
      question: 'Watter jaar is dit vrygestel?',
      tip: 'Kies een van die vier jare.',
      answersLabel: 'Kies die jaar',
      field: 'year',
      hints: ['title', 'artist'],
      homeHint: 'Luister en kies die vrystellingsjaar uit vier jare.'
    },
    gemeng: {
      label: 'Gemeng',
      kicker: 'Gemeng',
      homeHint: 'Titel, kunstenaar en jaar wissel elke ronde — bly wakker!'
    }
  };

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
    modeButtons: $$('.mode-btn'),
    modeHint: $('modeHint'),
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
    ytHost: $('ytHost'),
    quizCard: $('quizCard'),
    questionView: $('questionView'),
    quizKicker: $('quizKicker'),
    quizTitle: $('quizTitle'),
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
    mode: 'titel',
    questionType: 'titel',
    questionPlan: [],
    hintSlots: ['artist', 'year'],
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
    hints: { title: false, artist: false, year: false },
    hintCost: 0,
    timeLeft: ROUND_SECONDS,
    timerEndAt: 0,
    timerRunning: false,
    timerInterval: null,
    revealTimer: null,
    soundOn: true,
    isPlaying: false,
    bests: {},
    lastResult: null,
    playMode: 'audio',
    yt: {
      token: 0,
      player: null,
      playerReady: false,
      playing: false,
      wantPlay: false,
      finished: false,
      failed: false,
      everPlayed: false,
      lastTime: 0,
      playerState: -1,
      pollTimer: null,
      apiPromise: null
    }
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

  function formatCount(value) {
    const num = Number(value) || 0;
    if (num >= 10000) return `${Math.round(num / 1000)}k`;
    if (num >= 1000) return `${(num / 1000).toFixed(1).replace('.', ',').replace(',0', '')}k`;
    return String(num);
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
    let pool;
    if (Array.isArray(pack.songs)) {
      pool = pack.songs.map((id) => SONG_BY_ID.get(id)).filter(Boolean);
    } else if (packKey === 'volle') {
      pool = SONGS.slice();
    } else {
      pool = SONGS.filter((song) => song.cat === packKey);
    }
    // Slegs liedjies met 'n amptelike YouTube- video speel vanaf 0:00.
    // Apple se 30-sekonde voorskou begin nie noodwendig by die liedjie se begin nie.
    return pool.filter((song) => Boolean(song.yt));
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
    state.yt.token += 1;
    teardownYouTube();
    stopYouTubePoll();
    state.playMode = 'audio';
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
      node.textContent = formatCount(SONGS.length);
      node.title = `${SONGS.length} liedjies`;
    });
    $$('[data-count-for]').forEach((node) => {
      const key = node.dataset.countFor;
      const count = packSongs(key).length;
      node.textContent = formatCount(count);
      node.title = `${count} liedjies`;
    });
    $$('[data-range-for]').forEach((node) => {
      const pool = packSongs(node.dataset.rangeFor);
      if (!pool.length) return;
      let min = Infinity;
      let max = -Infinity;
      pool.forEach((song) => {
        const year = Number(song.year);
        if (!Number.isFinite(year)) return;
        if (year < min) min = year;
        if (year > max) max = year;
      });
      if (Number.isFinite(min) && Number.isFinite(max)) {
        node.textContent = min === max ? String(min) : `${min}–${max}`;
      }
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
    refreshModeMeta();
  }

  function refreshModeMeta() {
    el.modeButtons.forEach((button) => {
      const selected = button.dataset.mode === state.mode;
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-checked', selected ? 'true' : 'false');
    });
    const def = MODE_DEFS[state.mode];
    if (def && el.modeHint) el.modeHint.textContent = def.homeHint;
  }

  function selectMode(modeKey, options = {}) {
    if (!MODE_DEFS[modeKey]) return;
    state.mode = modeKey;
    storage.set(STORAGE_MODE, modeKey);
    refreshModeMeta();
    if (options.focus) {
      const btn = el.modeButtons.find((b) => b.dataset.mode === modeKey);
      if (btn) btn.focus();
    }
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
    el.modeButtons.forEach((button, i) => {
      button.addEventListener('click', () => selectMode(button.dataset.mode));
      button.addEventListener('keydown', (event) => {
        const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
        if (!keys.includes(event.key)) return;
        event.preventDefault();
        let nextIndex = i;
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
          nextIndex = (i + 1) % el.modeButtons.length;
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
          nextIndex = (i - 1 + el.modeButtons.length) % el.modeButtons.length;
        } else if (event.key === 'Home') {
          nextIndex = 0;
        } else if (event.key === 'End') {
          nextIndex = el.modeButtons.length - 1;
        }
        selectMode(el.modeButtons[nextIndex].dataset.mode, { focus: true });
      });
    });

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
    syncYouTubeSound();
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

  function isYouTubeMode() {
    return state.playMode === 'yt';
  }

  function syncYouTubeSound() {
    const player = state.yt.player;
    if (!player || typeof player.mute !== 'function') return;
    try {
      if (state.soundOn) player.unMute();
      else player.mute();
    } catch (err) { /* ignoreer */ }
  }

  function stopYouTubePoll() {
    if (state.yt.pollTimer) {
      window.clearInterval(state.yt.pollTimer);
      state.yt.pollTimer = null;
    }
  }

  function teardownYouTube() {
    stopYouTubePoll();
    const player = state.yt.player;
    if (player) {
      try { if (typeof player.stopVideo === 'function') player.stopVideo(); } catch (err) { /* ignoreer */ }
      try { if (typeof player.destroy === 'function') player.destroy(); } catch (err) { /* ignoreer */ }
    }
    state.yt.player = null;
    state.yt.playerReady = false;
    state.yt.playing = false;
    state.yt.wantPlay = false;
    state.yt.playerState = -1;
    if (el.ytHost) el.ytHost.innerHTML = '';
  }

  function loadYouTubeApi() {
    if (window.YT && typeof window.YT.Player === 'function') return Promise.resolve(window.YT);
    if (state.yt.apiPromise) return state.yt.apiPromise;
    state.yt.apiPromise = new Promise((resolve, reject) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        if (window.YT && typeof window.YT.Player === 'function') {
          settled = true;
          resolve(window.YT);
        }
      };
      const fail = (err) => {
        if (settled) return;
        settled = true;
        reject(err);
      };
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = function onYouTubeApiReady() {
        if (typeof previous === 'function') {
          try { previous(); } catch (err) { /* ignoreer */ }
        }
        done();
      };
      let script = document.querySelector('script[data-yt-api]');
      if (!script) {
        script = document.createElement('script');
        script.src = 'https://www.youtube.com/iframe_api';
        script.async = true;
        script.dataset.ytApi = '1';
        document.head.appendChild(script);
      }
      script.addEventListener('load', done, { once: true });
      script.addEventListener('error', () => fail(new Error('YouTube API load failed')), { once: true });
      window.setTimeout(() => {
        if (settled) return;
        if (window.YT && typeof window.YT.Player === 'function') done();
        else fail(new Error('YouTube API timeout'));
      }, 12000);
    }).catch((err) => {
      state.yt.apiPromise = null;
      throw err;
    });
    return state.yt.apiPromise;
  }

  function loadAudioSource(song) {
    const audio = el.audioEl;
    if (!audio) return;
    audio.pause();
    if (song && song.audio) {
      audio.src = song.audio;
      audio.load();
      try { audio.currentTime = 0; } catch (err) { /* ignoreer */ }
    }
    audio.muted = !state.soundOn;
  }

  function handlePlaybackFailure(token) {
    if (token !== state.yt.token) return;
    stopYouTubePoll();
    teardownYouTube();
    state.yt.token += 1;
    state.yt.failed = true;
    state.yt.finished = false;
    state.playMode = 'yt';
    setPlayingUi(false);
    if (el.audioStatus) el.audioStatus.textContent = 'Kon nie die liedjie laai nie — druk om weer te probeer';
    if (el.audioTime) el.audioTime.textContent = `0:00 / ${formatTime(CLIP_SECONDS)}`;
    setWaveProgress(0);
    showToast('Kon nie die liedjie op YouTube speel nie. Druk speel om weer te probeer.');
  }

  function prepareRoundPlayback(song) {
    state.yt.token += 1;
    const token = state.yt.token;
    teardownYouTube();
    stopYouTubePoll();
    state.yt.finished = false;
    state.yt.failed = false;
    state.yt.everPlayed = false;
    state.yt.lastTime = 0;
    state.yt.playerState = -1;
    state.playMode = 'yt';
    if (el.audioEl) {
      el.audioEl.pause();
      el.audioEl.muted = !state.soundOn;
      try { el.audioEl.currentTime = 0; } catch (err) { /* ignoreer */ }
    }

    if (!song || !song.yt) {
      handlePlaybackFailure(token);
      return;
    }

    loadYouTubeApi().then((YT) => {
      if (token !== state.yt.token || !state.current || state.current.id !== song.id) return;
      const host = el.ytHost;
      if (!host) {
        handlePlaybackFailure(token);
        return;
      }
      host.innerHTML = '<div id="ytPlayerFrame"></div>';
      try {
        const player = new YT.Player('ytPlayerFrame', {
          width: '200',
          height: '200',
          videoId: song.yt,
          playerVars: {
            autoplay: 1,
            start: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            iv_load_policy: 3,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin
          },
          events: {
            onReady: () => {
              if (token !== state.yt.token) return;
              state.yt.player = player;
              state.yt.playerReady = true;
              syncYouTubeSound();
              try { player.seekTo(0, true); } catch (err) { /* ignoreer */ }
              if (state.yt.wantPlay && !state.answered) {
                try {
                  player.playVideo();
                } catch (err) {
                  handlePlaybackFailure(token);
                  return;
                }
                if (el.audioStatus) el.audioStatus.textContent = 'Speel nou…';
              } else if (!state.answered && el.audioStatus) {
                el.audioStatus.textContent = 'Druk op speel om te luister';
              }
              startYouTubePoll(token);
            },
            onStateChange: (event) => handleYouTubeState(token, event.data),
            onError: () => handlePlaybackFailure(token)
          }
        });
        state.yt.player = player;
      } catch (err) {
        handlePlaybackFailure(token);
      }
    }).catch(() => {
      handlePlaybackFailure(token);
    });
  }

  function handleYouTubeState(token, playerState) {
    if (token !== state.yt.token) return;
    state.yt.playerState = playerState;
    if (playerState === 1) {
      state.yt.playing = true;
      state.yt.everPlayed = true;
      if (state.yt.finished || state.answered) return;
      setPlayingUi(true);
      if (el.audioStatus) el.audioStatus.textContent = 'Speel nou…';
      if (el.quizCard) el.quizCard.classList.add('has-started');
    } else if (playerState === 2) {
      state.yt.playing = false;
      if (state.yt.finished || state.answered) {
        setPlayingUi(false);
        return;
      }
      setPlayingUi(false);
      const at = currentPlaybackTime();
      if (el.audioStatus) {
        const atEnd = at >= clipDuration() - 0.15;
        el.audioStatus.textContent = atEnd
          ? 'Klaar — druk weer om te herbeluister'
          : at > 0.05
            ? 'Gepouse — druk om verder te luister'
            : 'Druk op speel om te luister';
      }
    } else if (playerState === 0) {
      state.yt.playing = false;
      if (!state.answered && !state.yt.finished) finishClip();
    } else if (playerState === 3) {
      if (state.yt.wantPlay && !state.yt.finished && !state.answered && el.audioStatus) {
        el.audioStatus.textContent = 'Laai tans…';
      }
    } else if (playerState === -1 && state.yt.wantPlay && !state.yt.finished && !state.answered) {
      setPlayingUi(false);
      if (el.audioStatus) el.audioStatus.textContent = 'Druk op speel om te luister';
    }
  }

  function startYouTubePoll(token) {
    stopYouTubePoll();
    state.yt.pollTimer = window.setInterval(() => {
      if (token !== state.yt.token) {
        stopYouTubePoll();
        return;
      }
      const player = state.yt.player;
      if (!player) return;
      let time = state.yt.lastTime;
      try {
        const raw = player.getCurrentTime();
        if (Number.isFinite(raw) && raw >= 0) time = raw;
      } catch (err) { /* ignoreer */ }
      state.yt.lastTime = time;
      let playerState = state.yt.playerState;
      try {
        if (typeof player.getPlayerState === 'function') playerState = player.getPlayerState();
      } catch (err) { /* ignoreer */ }
      if (playerState !== state.yt.playerState) handleYouTubeState(token, playerState);
      updateAudioTime();
    }, 100);
  }

  function currentPlaybackTime() {
    if (isYouTubeMode()) {
      const player = state.yt.player;
      if (player && typeof player.getCurrentTime === 'function') {
        try {
          const time = player.getCurrentTime();
          if (Number.isFinite(time) && time >= 0) return time;
        } catch (err) { /* ignoreer */ }
      }
      return state.yt.lastTime || 0;
    }
    const audio = el.audioEl;
    return audio && Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
  }

  function isPlaybackActive() {
    if (isYouTubeMode()) {
      return state.yt.playing && !state.yt.finished && state.yt.playerState !== 2;
    }
    const audio = el.audioEl;
    return Boolean(audio && !audio.paused);
  }

  function clipDuration() {
    if (isYouTubeMode()) return CLIP_SECONDS;
    const audio = el.audioEl;
    const mediaDuration = audio && Number.isFinite(audio.duration) && audio.duration > 0
      ? audio.duration
      : CLIP_SECONDS;
    return Math.min(CLIP_SECONDS, mediaDuration);
  }

  function finishClip() {
    const duration = clipDuration();
    if (isYouTubeMode()) {
      const player = state.yt.player;
      state.yt.playing = false;
      state.yt.wantPlay = false;
      state.yt.finished = true;
      state.yt.lastTime = CLIP_SECONDS;
      try {
        if (player && typeof player.seekTo === 'function') player.seekTo(CLIP_SECONDS, true);
        if (player && typeof player.pauseVideo === 'function') player.pauseVideo();
      } catch (err) { /* ignoreer */ }
    } else {
      const audio = el.audioEl;
      if (audio) {
        try { audio.currentTime = CLIP_SECONDS; } catch (err) { /* ignoreer */ }
        audio.pause();
      }
    }
    setPlayingUi(false);
    setWaveProgress(1);
    if (el.audioTime) el.audioTime.textContent = `${formatTime(duration)} / ${formatTime(duration)}`;
    if (el.audioStatus) el.audioStatus.textContent = 'Klaar — druk weer om te herbeluister';
  }

  function updateAudioTime() {
    const duration = clipDuration();
    const raw = currentPlaybackTime();
    if (!state.answered && isPlaybackActive() && raw >= CLIP_SECONDS - 0.03) {
      finishClip();
      return;
    }
    const current = Math.min(Math.max(0, raw), duration);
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
    if (isYouTubeMode()) {
      const player = state.yt.player;
      state.yt.playing = false;
      state.yt.wantPlay = false;
      if (player && typeof player.pauseVideo === 'function') {
        try { player.pauseVideo(); } catch (err) { /* ignoreer */ }
      }
      setPlayingUi(false);
      return;
    }
    if (el.audioEl && !el.audioEl.paused) el.audioEl.pause();
    setPlayingUi(false);
  }

  function startPlaybackFromBeginning() {
    if (state.answered || !state.current) return;
    if (isYouTubeMode()) {
      const yt = state.yt;
      yt.finished = false;
      yt.failed = false;
      yt.lastTime = 0;
      setWaveProgress(0);
      if (el.audioTime) el.audioTime.textContent = `0:00 / ${formatTime(CLIP_SECONDS)}`;
      yt.wantPlay = true;
      const player = yt.player;
      if (!player || !yt.playerReady) {
        if (el.audioStatus) el.audioStatus.textContent = 'Laai tans…';
        return;
      }
      syncYouTubeSound();
      try { player.seekTo(0, true); } catch (err) { /* ignoreer */ }
      try {
        player.playVideo();
      } catch (err) {
        handlePlaybackFailure(yt.token);
        return;
      }
      if (el.audioStatus) el.audioStatus.textContent = 'Speel nou…';
      return;
    }
    const audio = el.audioEl;
    if (!audio) return;
    try { audio.currentTime = 0; } catch (err) { /* ignoreer */ }
    audio.muted = !state.soundOn;
    const promise = audio.play();
    if (promise && typeof promise.catch === 'function') {
      promise.catch(() => {
        setPlayingUi(false);
        if (el.audioStatus) el.audioStatus.textContent = 'Druk op speel om te luister';
      });
    }
  }

  function togglePlayback() {
    if (state.answered || !state.current) return;
    if (isYouTubeMode()) {
      const yt = state.yt;
      if (yt.failed) {
        prepareRoundPlayback(state.current);
        startPlaybackFromBeginning();
        return;
      }
      const player = yt.player;
      const current = currentPlaybackTime();
      if (!player || !yt.playerReady) {
        if (yt.wantPlay) {
          yt.wantPlay = false;
          setPlayingUi(false);
          if (el.audioStatus) el.audioStatus.textContent = 'Gepouse — druk om verder te luister';
        } else {
          startPlaybackFromBeginning();
        }
        return;
      }
      if (!yt.playing || yt.finished || current >= clipDuration() - 0.08) {
        if (yt.finished || current >= clipDuration() - 0.08) {
          startPlaybackFromBeginning();
        } else {
          yt.finished = false;
          yt.wantPlay = true;
          syncYouTubeSound();
          try {
            player.playVideo();
          } catch (err) {
            handlePlaybackFailure(yt.token);
            return;
          }
          setPlayingUi(true);
          if (el.audioStatus) el.audioStatus.textContent = 'Speel nou…';
          if (el.quizCard) el.quizCard.classList.add('has-started');
        }
      } else {
        yt.playing = false;
        yt.wantPlay = false;
        try { player.pauseVideo(); } catch (err) { /* ignoreer */ }
        setPlayingUi(false);
        if (el.audioStatus) {
          el.audioStatus.textContent = current > 0.05
            ? 'Gepouse — druk om verder te luister'
            : 'Druk op speel om te luister';
        }
      }
      return;
    }
    const audio = el.audioEl;
    if (!audio) return;
    if (audio.paused) {
      if (audio.ended || (Number.isFinite(audio.currentTime) && audio.currentTime >= clipDuration() - 0.08)) {
        startPlaybackFromBeginning();
      } else {
        audio.muted = !state.soundOn;
        const promise = audio.play();
        if (promise && typeof promise.catch === 'function') {
          promise.catch(() => {
            setPlayingUi(false);
            if (el.audioStatus) el.audioStatus.textContent = 'Kon nie die stukkie speel nie — probeer weer';
          });
        }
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
    const duration = clipDuration();
    const clamped = Math.max(0, Math.min(1, pct));
    const target = clamped * duration;
    if (isYouTubeMode()) {
      const yt = state.yt;
      const player = yt.player;
      yt.finished = false;
      yt.lastTime = target;
      if (player && yt.playerReady && typeof player.seekTo === 'function') {
        try { player.seekTo(target, true); } catch (err) { /* ignoreer */ }
        if (yt.wantPlay && !yt.playing) {
          try { player.playVideo(); } catch (err) { /* ignoreer */ }
        }
      }
      setWaveProgress(clamped);
      if (el.audioTime) el.audioTime.textContent = `${formatTime(target)} / ${formatTime(duration)}`;
      return;
    }
    const audio = el.audioEl;
    try { audio.currentTime = target; } catch (err) { /* ignoreer */ }
    setWaveProgress(clamped);
    if (el.audioTime) el.audioTime.textContent = `${formatTime(target)} / ${formatTime(duration)}`;
  }

  function setupPlayer() {
    if (!el.audioEl) return;
    const audio = el.audioEl;

    el.playBtn.addEventListener('click', togglePlayback);

    audio.addEventListener('play', () => {
      if (isYouTubeMode()) return;
      setPlayingUi(true);
      if (el.audioStatus) el.audioStatus.textContent = 'Speel nou…';
      if (el.quizCard) el.quizCard.classList.add('has-started');
    });
    audio.addEventListener('pause', () => {
      if (isYouTubeMode()) return;
      setPlayingUi(false);
      if (!audio.ended && !state.answered && el.audioStatus) {
        const atClipEnd = Number.isFinite(audio.currentTime) && audio.currentTime >= clipDuration() - 0.15;
        el.audioStatus.textContent = atClipEnd
          ? 'Klaar — druk weer om te herbeluister'
          : audio.currentTime > 0.05
            ? 'Gepouse — druk om verder te luister'
            : 'Druk op speel om te luister';
      }
    });
    audio.addEventListener('ended', () => {
      if (isYouTubeMode()) return;
      setPlayingUi(false);
      if (el.audioStatus) el.audioStatus.textContent = 'Klaar — druk weer om te herbeluister';
      const duration = clipDuration();
      setWaveProgress(1);
      if (el.audioTime) el.audioTime.textContent = `${formatTime(duration)} / ${formatTime(duration)}`;
    });
    audio.addEventListener('timeupdate', updateAudioTime);
    audio.addEventListener('loadedmetadata', updateAudioTime);
    audio.addEventListener('durationchange', updateAudioTime);
    audio.addEventListener('error', () => {
      if (isYouTubeMode()) return;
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
        const duration = clipDuration();
        const current = Math.min(currentPlaybackTime(), duration);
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

  function answerValue(song, type) {
    if (type === 'kunstenaar') return song.artist;
    if (type === 'jaar') return String(song.year);
    return song.title;
  }

  function buildOptions(song, type) {
    const pool = packSongs(state.packKey);
    const optionPool = pool.length >= 4 ? pool : SONGS;
    if (type === 'jaar') {
      const correctYear = Number(song.year);
      const candidates = shuffle(Array.from(new Set(
        optionPool
          .map((candidate) => Number(candidate.year))
          .filter((year) => Number.isFinite(year) && year !== correctYear)
      )));
      const picked = candidates.slice(0, 3);
      let offset = 1;
      while (picked.length < 3) {
        [correctYear - offset, correctYear + offset].forEach((year) => {
          if (picked.length < 3 && year > 1800 && !picked.includes(year)) picked.push(year);
        });
        offset += 1;
      }
      return [correctYear, ...picked]
        .sort((a, b) => a - b)
        .map((year, i) => ({
          song: year === correctYear ? song : { id: `jaar-${year}`, year, title: String(year), artist: '' },
          label: String(year),
          key: i + 1
        }));
    }

    const usedValues = new Set([normalize(answerValue(song, type))]);
    const distractorsPool = shuffle(optionPool.filter((candidate) => {
      if (candidate.id === song.id) return false;
      const key = normalize(answerValue(candidate, type));
      if (!key || usedValues.has(key)) return false;
      usedValues.add(key);
      return true;
    }));
    const distractors = distractorsPool.slice(0, 3);
    return shuffle([song, ...distractors]).map((item, i) => ({
      song: item,
      label: String(answerValue(item, type)),
      key: i + 1
    }));
  }

  function buildQuestionPlan(total) {
    const plan = [];
    while (plan.length < total) {
      const cycle = shuffle(QUESTION_TYPES);
      if (plan.length && cycle[0] === plan[plan.length - 1]) {
        const swapAt = cycle.findIndex((type, i) => i > 0 && type !== plan[plan.length - 1]);
        if (swapAt > 0) [cycle[0], cycle[swapAt]] = [cycle[swapAt], cycle[0]];
      }
      plan.push(...cycle.slice(0, total - plan.length));
    }
    return plan;
  }

  function resolveQuestionType() {
    if (state.mode === 'gemeng') {
      const planned = state.questionPlan[state.index];
      return MODE_DEFS[planned] && planned !== 'gemeng' ? planned : 'titel';
    }
    return MODE_DEFS[state.mode] ? state.mode : 'titel';
  }

  function shuffledQueue(pool, count) {
    let queue = shuffle(pool).slice(0, count);
    const previousIds = (state.queue || []).map((song) => song.id).join('|');
    const nextIds = queue.map((song) => song.id).join('|');
    if (queue.length > 1 && previousIds && previousIds === nextIds) {
      for (let attempt = 0; attempt < 6; attempt += 1) {
        queue = shuffle(pool).slice(0, count);
        if (queue.map((song) => song.id).join('|') !== previousIds) break;
      }
    }
    return queue;
  }

  function renderQuestion() {
    const song = state.current;
    if (!song) return;

    const type = resolveQuestionType();
    const def = MODE_DEFS[type];
    state.questionType = type;
    state.answered = false;
    state.hints = { title: false, artist: false, year: false };
    state.hintCost = 0;
    state.hintSlots = def.hints.slice();
    state.options = buildOptions(song, type);

    if (el.roundNow) el.roundNow.textContent = String(state.index + 1);
    if (el.gamePackTag) el.gamePackTag.textContent = (PACKS[state.packKey] && PACKS[state.packKey].label) || '';
    updateRoundDots();

    if (el.questionView) el.questionView.hidden = false;
    if (el.revealView) el.revealView.hidden = true;
    if (el.revealView) el.revealView.classList.remove('is-wrong', 'is-correct');
    if (el.quizCard) el.quizCard.classList.remove('is-revealed', 'has-started');

    if (el.quizKicker) {
      el.quizKicker.textContent = state.mode === 'gemeng' ? `Gemeng · ${def.kicker}` : def.kicker;
    }
    if (el.quizTitle) el.quizTitle.textContent = def.question;
    if (el.answers) el.answers.setAttribute('aria-label', def.answersLabel);

    // leidraadbepalings
    if (el.clueRow) el.clueRow.hidden = true;
    [el.artistClue, el.yearClue].forEach((clue) => {
      if (!clue) return;
      clue.hidden = true;
      const label = clue.querySelector('small');
      if (label) label.textContent = '';
    });
    if (el.artistClueText) el.artistClueText.textContent = '';
    if (el.yearClueText) el.yearClueText.textContent = '';
    [el.hintArtistBtn, el.hintYearBtn].forEach((btn, slot) => {
      if (!btn) return;
      const kind = state.hintSlots[slot];
      btn.dataset.hintKind = kind || '';
      btn.disabled = false;
      btn.classList.remove('is-used');
      btn.innerHTML = `${HINT_LABELS[kind] || ''} <span>−25</span>`;
    });

    // reeks
    if (el.streakBadge) {
      if (state.streak >= 2) {
        el.streakBadge.hidden = false;
        el.streakCount.textContent = String(state.streak);
      } else {
        el.streakBadge.hidden = true;
      }
    }
    if (el.quizTip) el.quizTip.textContent = def.tip;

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
        button.querySelector('.answer__title').textContent = option.label;
        button.setAttribute('aria-label', `Antwoord ${index + 1}: ${option.label}`);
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
    if (el.waveform) el.waveform.tabIndex = 0;
    prepareRoundPlayback(song);

    startTimer(ROUND_SECONDS);
    startPlaybackFromBeginning();
    if (el.quizTitle) {
      try { el.quizTitle.focus({ preventScroll: true }); } catch (err) { /* ignoreer */ }
    }
    announce(`Ronde ${state.index + 1} van ${state.total}. ${def.question} Druk speel om te luister.`);
  }

  function useHintSlot(slot) {
    const kind = state.hintSlots[slot];
    if (kind) useHint(kind);
  }

  function useHint(kind) {
    if (state.answered || !state.current) return;
    if (state.hints[kind]) return;
    const slot = state.hintSlots.indexOf(kind);
    if (slot < 0) return;
    state.hints[kind] = true;
    state.hintCost += HINT_COST;
    const song = state.current;
    const label = HINT_LABELS[kind] || kind;
    const value = kind === 'title' ? song.title : kind === 'artist' ? song.artist : String(song.year);
    if (el.clueRow) el.clueRow.hidden = false;
    const clueBox = slot === 0 ? el.artistClue : el.yearClue;
    const clueText = slot === 0 ? el.artistClueText : el.yearClueText;
    if (clueBox) {
      clueBox.hidden = false;
      const small = clueBox.querySelector('small');
      if (small) small.textContent = label;
    }
    if (clueText) clueText.textContent = value;
    const btn = slot === 0 ? el.hintArtistBtn : el.hintYearBtn;
    if (btn) {
      btn.classList.add('is-used');
      btn.disabled = true;
      btn.innerHTML = `${label} <span>−25 ✓</span>`;
    }
    announce(`Leidraad: die ${label.toLowerCase()} is ${value}. Dit kos 25 punte.`);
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
      questionType: state.questionType,
      chosenLabel: chosen ? chosen.label : null,
      correctAnswerLabel: answerValue(song, state.questionType),
      hintsUsed: Object.keys(state.hints).filter((kind) => state.hints[kind]),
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
        const usedHints = Array.isArray(entry.hintsUsed) ? entry.hintsUsed : [];
        ['title', 'artist', 'year'].forEach((kind) => {
          if (usedHints.includes(kind)) {
            chips.push({ text: `${HINT_LABELS[kind]}-leidraad −25`, tone: 'minus' });
          }
        });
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
      if (song.yt) {
        el.sourceLink.href = `https://www.youtube.com/watch?v=${encodeURIComponent(song.yt)}`;
        el.sourceLink.innerHTML = 'Kyk die volle lied op YouTube <span aria-hidden="true">↗</span>';
        el.sourceLink.setAttribute('aria-label', `Kyk ${song.title} van ${song.artist} op YouTube (open in nuwe venster)`);
      } else {
        el.sourceLink.href = song.source || '#';
        el.sourceLink.innerHTML = 'Beluister die volle lied op Apple Music <span aria-hidden="true">↗</span>';
        el.sourceLink.setAttribute('aria-label', `Beluister ${song.title} van ${song.artist} op Apple Music (open in nuwe venster)`);
      }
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

    const nextQueue = shuffledQueue(pool, Math.min(ROUNDS, pool.length));
    state.queue = nextQueue;
    state.total = state.queue.length;
    state.questionPlan = state.mode === 'gemeng' ? buildQuestionPlan(state.total) : [];
    state.index = 0;
    state.score = 0;
    state.correctCount = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.history = [];
    state.answered = false;
    state.current = state.queue[0];
    state.hints = { title: false, artist: false, year: false };
    state.hintCost = 0;
    state.timeLeft = ROUND_SECONDS;
    state.questionType = 'titel';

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
    const modeLabel = (MODE_DEFS[state.mode] && MODE_DEFS[state.mode].label) || 'Titel';

    if (el.resultEyebrow) {
      el.resultEyebrow.innerHTML = '';
      el.resultEyebrow.append(document.createTextNode(`${pack.label} · ${modeLabel} · ${total} rondes`));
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
          : entry.chosenLabel
            ? `${song.artist} · jou antwoord: ${entry.chosenLabel}`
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
    const modeLabel = (MODE_DEFS[state.mode] && MODE_DEFS[state.mode].label) || 'Titel';
    const marks = state.history.map((entry) => (entry.correct ? '🟩' : '⬛')).join('');
    const url = `${window.location.href.split('#')[0].split('?')[0]}`;
    const text = [
      `Raai die Lied — ${pack.label} · ${modeLabel}`,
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
    } else if (!isYouTubeMode() && el.audioEl && !el.audioEl.paused) {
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
    const storedMode = storage.get(STORAGE_MODE, 'titel');
    state.mode = MODE_DEFS[storedMode] ? storedMode : 'titel';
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

    if (el.hintArtistBtn) el.hintArtistBtn.addEventListener('click', () => useHintSlot(0));
    if (el.hintYearBtn) el.hintYearBtn.addEventListener('click', () => useHintSlot(1));
    if (el.nextBtn) el.nextBtn.addEventListener('click', goNext);
    if (el.againBtn) {
      el.againBtn.title = 'Skommel en speel weer';
      el.againBtn.addEventListener('click', () => startGame(state.packKey));
    }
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
