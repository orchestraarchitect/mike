(function () {
  'use strict';

  // Widget uses English to match site-wide language change in commit 276a286

  var STORAGE_KEY = 'musicAssessmentResult';
  var TOTAL_STEPS = 5;

  // ─── Questions ───────────────────────────────────────────────────────────────

  var QUESTIONS = [
    {
      id: 'experience',
      question: 'What is your current musical experience?',
      options: [
        { value: 'beginner',     label: 'Complete Beginner', desc: 'Never played an instrument' },
        { value: 'some',         label: 'Some Experience',   desc: 'Tried lessons or self-taught' },
        { value: 'intermediate', label: 'Intermediate',      desc: 'Play regularly and know some songs' },
        { value: 'advanced',     label: 'Advanced',          desc: 'Been playing for years' }
      ]
    },
    {
      id: 'instrument',
      question: 'Which instrument interests you most?',
      options: [
        { value: 'Gitar',   label: 'Guitar',             icon: '🎸' },
        { value: 'Bas',     label: 'Bass',               icon: '🎸' },
        { value: 'Piyano',  label: 'Piano / Keys',       icon: '🎹' },
        { value: 'Davul',   label: 'Drums',              icon: '🥁' },
        { value: 'Vokal',   label: 'Voice / Singing',    icon: '🎤' },
        { value: 'Ukulele', label: 'Ukulele',            icon: '🪕' },
        { value: 'Harmoni', label: 'Harmony / Theory',   icon: '🎵' }
      ]
    },
    {
      id: 'goal',
      question: 'What is your main musical goal?',
      options: [
        { value: 'fun',     label: 'Play for Fun',     desc: 'Relaxation and enjoyment' },
        { value: 'songs',   label: 'Learn Songs',      desc: 'Play the songs you love' },
        { value: 'theory',  label: 'Music Theory',     desc: 'Understand how music works' },
        { value: 'perform', label: 'Perform',          desc: 'Play for others or on stage' }
      ]
    },
    {
      id: 'practice',
      question: 'How much can you practice per week?',
      options: [
        { value: 'low',     label: 'Less than 1 hour', desc: 'Casual practice' },
        { value: 'medium',  label: '1–3 hours',        desc: 'Regular practice' },
        { value: 'high',    label: '3–5 hours',        desc: 'Dedicated practice' },
        { value: 'intense', label: '5+ hours',         desc: 'Intensive practice' }
      ]
    },
    {
      id: 'age',
      question: 'What is your age group?',
      options: [
        { value: 'child',  label: 'Under 12', desc: "Children's lessons" },
        { value: 'teen',   label: '12–17',    desc: 'Teen lessons' },
        { value: 'adult',  label: '18–30',    desc: 'Adult lessons' },
        { value: 'mature', label: 'Over 30',  desc: 'Adult lessons' }
      ]
    }
  ];

  // ─── Instrument label map (value → English display) ───────────────────────
  // Values match trial.js INSTRUMENTS array for pre-population compatibility

  var INSTRUMENT_LABELS = {
    'Gitar':   'Guitar',
    'Bas':     'Bass',
    'Piyano':  'Piano',
    'Davul':   'Drums',
    'Vokal':   'Voice',
    'Ukulele': 'Ukulele',
    'Harmoni': 'Harmony'
  };

  // ─── State ────────────────────────────────────────────────────────────────────

  var state = { step: 1, answers: {} };

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.answers) {
          state.answers = parsed.answers;
          if (parsed.completed) {
            state.step = TOTAL_STEPS + 1;
          } else if (typeof parsed.step === 'number' && parsed.step >= 1 && parsed.step <= TOTAL_STEPS) {
            state.step = parsed.step;
          }
        }
      }
    } catch (e) { /* ignore */ }
  }

  function saveState(extra) {
    try {
      var data = { answers: state.answers, step: state.step };
      if (extra) {
        for (var k in extra) {
          if (Object.prototype.hasOwnProperty.call(extra, k)) data[k] = extra[k];
        }
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) { /* ignore */ }
  }

  // ─── Recommendation Engine ────────────────────────────────────────────────────

  function buildRecommendation() {
    var experience  = state.answers.experience  || 'beginner';
    var instrument  = state.answers.instrument  || 'Gitar';
    var goal        = state.answers.goal        || 'fun';

    var levelLabel = { beginner: 'Beginner', some: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' }[experience] || 'Beginner';
    var instLabel  = INSTRUMENT_LABELS[instrument] || instrument;
    var lessonType = levelLabel + ' ' + instLabel + ' Lessons';

    var goalDesc = {
      fun:     'Our relaxed, flexible lessons let you enjoy music without pressure.',
      songs:   "We'll help you learn your favourite songs while building solid technique.",
      theory:  'Our lessons weave in music theory so you truly understand what you play.',
      perform: "We'll build the skills and confidence you need to perform for any audience."
    }[goal] || 'Our personalised lessons are designed to match your pace and goals.';

    return { lessonType: lessonType, instrument: instrument, experience: experience, description: goalDesc };
  }

  // ─── DOM helpers ──────────────────────────────────────────────────────────────

  function getEl(id) { return document.getElementById(id); }

  // ─── Rendering ────────────────────────────────────────────────────────────────

  function render() {
    updateProgress();
    showActivePanel();
    renderCurrentQuestion();
    updateNavButtons();
  }

  function updateProgress() {
    for (var i = 1; i <= TOTAL_STEPS; i++) {
      var dot = getEl('ma-dot-' + i);
      if (!dot) continue;
      dot.className = 'ma-progress-dot';
      if (i < state.step)       dot.classList.add('ma-progress-dot--done');
      else if (i === state.step) dot.classList.add('ma-progress-dot--active');
    }
    var lbl = getEl('ma-progress-label');
    if (lbl && state.step <= TOTAL_STEPS) {
      lbl.textContent = 'Question ' + state.step + ' of ' + TOTAL_STEPS;
    }
  }

  function showActivePanel() {
    var isResult = state.step > TOTAL_STEPS;

    for (var i = 1; i <= TOTAL_STEPS; i++) {
      var p = getEl('ma-panel-' + i);
      if (p) p.classList.toggle('ma-panel--active', i === state.step);
    }

    var resultPanel = getEl('ma-result-panel');
    if (resultPanel) resultPanel.classList.toggle('ma-panel--active', isResult);

    var progressWrap = getEl('ma-progress-wrap');
    if (progressWrap) progressWrap.style.display = isResult ? 'none' : '';

    var nav = getEl('ma-nav');
    if (nav) nav.style.display = isResult ? 'none' : '';
  }

  function renderCurrentQuestion() {
    if (state.step > TOTAL_STEPS) { renderResult(); return; }

    var q = QUESTIONS[state.step - 1];
    var container = getEl('ma-options-' + state.step);
    if (!container) return;

    container.innerHTML = '';
    q.options.forEach(function (opt) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ma-option' + (state.answers[q.id] === opt.value ? ' ma-option--selected' : '');
      btn.setAttribute('data-value', opt.value);

      var html = '';
      if (opt.icon) html += '<span class="ma-option-icon" aria-hidden="true">' + opt.icon + '</span>';
      html += '<span class="ma-option-label">' + opt.label + '</span>';
      if (opt.desc) html += '<span class="ma-option-desc">' + opt.desc + '</span>';
      btn.innerHTML = html;

      btn.addEventListener('click', function () {
        state.answers[q.id] = opt.value;
        saveState();
        renderCurrentQuestion();
        updateNavButtons();
      });

      container.appendChild(btn);
    });
  }

  function renderResult() {
    var rec = buildRecommendation();

    var lessonEl = getEl('ma-result-lesson');
    var descEl   = getEl('ma-result-desc');
    if (lessonEl) lessonEl.textContent = rec.lessonType;
    if (descEl)   descEl.textContent   = rec.description;

    // Persist completed result for trial.js pre-population
    saveState({ completed: true, lessonType: rec.lessonType, instrument: rec.instrument, experience: rec.experience });
  }

  function updateNavButtons() {
    var btnBack = getEl('ma-btn-back');
    var btnNext = getEl('ma-btn-next');
    if (!btnBack || !btnNext) return;

    btnBack.disabled = state.step <= 1;

    var q       = QUESTIONS[state.step - 1];
    var answered = q && state.answers[q.id] !== undefined;
    btnNext.disabled    = !answered;
    btnNext.textContent = state.step === TOTAL_STEPS ? 'See My Recommendation →' : 'Next →';
  }

  // ─── Navigation ───────────────────────────────────────────────────────────────

  function goNext() {
    var q = QUESTIONS[state.step - 1];
    if (!q || state.answers[q.id] === undefined) return;

    state.step++;
    saveState();

    if (state.step > TOTAL_STEPS) {
      renderResult();
      showActivePanel();
      updateProgress();
    } else {
      render();
    }
  }

  function goBack() {
    if (state.step <= 1) return;
    state.step--;
    render();
  }

  function restart() {
    state.step = 1;
    state.answers = {};
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
    render();
  }

  // ─── Boot ─────────────────────────────────────────────────────────────────────

  function init() {
    if (!getEl('music-assessment-widget')) return;

    loadState();

    var btnNext    = getEl('ma-btn-next');
    var btnBack    = getEl('ma-btn-back');
    var btnRestart = getEl('ma-btn-restart');

    if (btnNext)    btnNext.addEventListener('click', goNext);
    if (btnBack)    btnBack.addEventListener('click', goBack);
    if (btnRestart) btnRestart.addEventListener('click', restart);

    render();
  }

  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  ready(init);

}());
