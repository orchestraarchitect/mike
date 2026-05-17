(function () {
  'use strict';

  var INTERVALS = [
    { semitones: 1,  name: "Minör 2'li" },
    { semitones: 2,  name: "Majör 2'li" },
    { semitones: 3,  name: "Minör 3'lü" },
    { semitones: 4,  name: "Majör 3'lü" },
    { semitones: 5,  name: "Tam 4'lü" },
    { semitones: 6,  name: "Artık 4'lü" },
    { semitones: 7,  name: "Tam 5'li" },
    { semitones: 8,  name: "Minör 6'lı" },
    { semitones: 9,  name: "Majör 6'lı" },
    { semitones: 10, name: "Minör 7'li" },
    { semitones: 11, name: "Majör 7'li" },
    { semitones: 12, name: 'Oktav' }
  ];

  var DIFFICULTY = {
    easy:   [4, 7, 12],
    medium: [3, 4, 5, 7, 9, 12],
    hard:   [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
  };

  var widget = {
    audioCtx: null,
    state: 'idle',
    difficulty: 'easy',
    current: null,
    score: { correct: 0, total: 0 },
    els: {},

    init: function () {
      this.els = {
        playBtn:    document.getElementById('et-play-btn'),
        replayBtn:  document.getElementById('et-replay-btn'),
        nextBtn:    document.getElementById('et-next-btn'),
        resetBtn:   document.getElementById('et-reset-btn'),
        choices:    document.getElementById('et-choices'),
        feedback:   document.getElementById('et-feedback'),
        correct:    document.getElementById('et-correct'),
        total:      document.getElementById('et-total'),
        percent:    document.getElementById('et-percent'),
        diffBtns:   document.querySelectorAll('.et-diff-btn')
      };

      var self = this;

      this.els.playBtn.addEventListener('click', function () {
        if (self.state !== 'idle') return;
        self.generate();
        self.setState('playing');
        self.playInterval(false);
      });

      this.els.replayBtn.addEventListener('click', function () {
        if (self.state !== 'answering' && self.state !== 'answered') return;
        var prevState = self.state;
        self.setState('playing');
        self.playInterval(true, function () {
          self.setState(prevState);
        });
      });

      this.els.nextBtn.addEventListener('click', function () {
        if (self.state !== 'answered') return;
        self.clearChipClasses();
        self.generate();
        self.setState('playing');
        self.playInterval(false);
      });

      this.els.resetBtn.addEventListener('click', function () {
        self.resetScore();
      });

      this.els.choices.addEventListener('click', function (e) {
        var chip = e.target.closest('.et-chip');
        if (!chip || chip.disabled) return;
        if (self.state !== 'answering') return;
        self.handleAnswer(parseInt(chip.dataset.semitones, 10));
      });

      this.els.diffBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          self.els.diffBtns.forEach(function (b) {
            b.classList.remove('et-diff-btn--active');
            b.setAttribute('aria-pressed', 'false');
          });
          btn.classList.add('et-diff-btn--active');
          btn.setAttribute('aria-pressed', 'true');
          self.setDifficulty(btn.dataset.level);
        });
      });

      this.renderChoices();
    },

    getCtx: function () {
      if (!this.audioCtx) {
        this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }
      return this.audioCtx;
    },

    midiToHz: function (midi) {
      return 440 * Math.pow(2, (midi - 69) / 12);
    },

    playNote: function (hz, startTime) {
      var ctx = this.getCtx();
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.value = hz;
      osc.connect(gain);
      gain.connect(ctx.destination);

      var g = gain.gain;
      g.setValueAtTime(0, startTime);
      g.linearRampToValueAtTime(0.8, startTime + 0.01);
      g.linearRampToValueAtTime(0.5, startTime + 0.12);
      g.setValueAtTime(0.5, startTime + 0.55);
      g.linearRampToValueAtTime(0, startTime + 0.85);

      osc.start(startTime);
      osc.stop(startTime + 0.85);
    },

    playInterval: function (reuse, onDone) {
      var ctx = this.getCtx();
      var self = this;
      var cur = this.current;

      var root = cur.rootMidi;
      var second = cur.ascending ? root + cur.semitones : root - cur.semitones;

      var t = ctx.currentTime + 0.05;
      this.playNote(this.midiToHz(root), t);
      this.playNote(this.midiToHz(second), t + 1.0);

      var totalDuration = (1.0 + 0.85 + 0.05) * 1000;
      setTimeout(function () {
        if (onDone) {
          onDone();
        } else {
          self.setState('answering');
        }
      }, totalDuration + 50);
    },

    generate: function () {
      var semitoneSet = DIFFICULTY[this.difficulty];
      var semitones = semitoneSet[Math.floor(Math.random() * semitoneSet.length)];
      var interval = null;
      for (var i = 0; i < INTERVALS.length; i++) {
        if (INTERVALS[i].semitones === semitones) {
          interval = INTERVALS[i];
          break;
        }
      }
      var rootMidi = 48 + Math.floor(Math.random() * 25);
      var ascending = Math.random() < 0.5;
      if (!ascending && (rootMidi - semitones) < 24) {
        ascending = true;
      }
      this.current = {
        semitones: semitones,
        name: interval.name,
        rootMidi: rootMidi,
        ascending: ascending
      };
    },

    renderChoices: function () {
      var self = this;
      var container = this.els.choices;
      container.innerHTML = '';
      var semitoneSet = DIFFICULTY[this.difficulty];
      semitoneSet.forEach(function (sem) {
        var interval = null;
        for (var i = 0; i < INTERVALS.length; i++) {
          if (INTERVALS[i].semitones === sem) {
            interval = INTERVALS[i];
            break;
          }
        }
        if (!interval) return;
        var btn = document.createElement('button');
        btn.className = 'et-chip';
        btn.textContent = interval.name;
        btn.dataset.semitones = sem;
        btn.disabled = true;
        container.appendChild(btn);
      });
    },

    handleAnswer: function (semitones) {
      this.score.total++;
      var chips = this.els.choices.querySelectorAll('.et-chip');
      var clickedChip = null;
      var correctChip = null;

      chips.forEach(function (chip) {
        var chipSem = parseInt(chip.dataset.semitones, 10);
        if (chipSem === semitones) clickedChip = chip;
        if (chipSem === this.current.semitones) correctChip = chip;
      }.bind(this));

      if (semitones === this.current.semitones) {
        this.score.correct++;
        if (clickedChip) clickedChip.classList.add('et-chip--correct');
        this.els.feedback.textContent = '✓ Doğru!';
        this.els.feedback.className = 'et-feedback et-feedback--correct';
      } else {
        if (clickedChip) clickedChip.classList.add('et-chip--wrong');
        if (correctChip) {
          correctChip.classList.add('et-chip--flash');
        }
        this.els.feedback.textContent = '✗ Yanlış! Doğru: ' + this.current.name;
        this.els.feedback.className = 'et-feedback et-feedback--wrong';
      }

      this.updateScoreDisplay();
      this.setState('answered');
    },

    resetScore: function () {
      this.score = { correct: 0, total: 0 };
      this.updateScoreDisplay();
    },

    setDifficulty: function (level) {
      this.difficulty = level;
      this.renderChoices();
      this.setState('idle');
      this.els.feedback.textContent = '';
      this.els.feedback.className = 'et-feedback';
    },

    setState: function (s) {
      this.state = s;
      var els = this.els;

      els.playBtn.disabled    = (s !== 'idle');
      els.replayBtn.disabled  = (s !== 'answering' && s !== 'answered');
      els.nextBtn.disabled    = (s !== 'answered');

      var diffLocked = (s === 'playing');
      els.diffBtns.forEach(function (b) { b.disabled = diffLocked; });

      var chips = els.choices.querySelectorAll('.et-chip');

      if (s === 'playing') {
        els.feedback.textContent = '';
        els.feedback.className = 'et-feedback';
        chips.forEach(function (c) { c.disabled = true; });
      } else if (s === 'answering') {
        chips.forEach(function (c) { c.disabled = false; });
      } else if (s === 'answered') {
        chips.forEach(function (c) { c.disabled = true; });
      } else if (s === 'idle') {
        chips.forEach(function (c) {
          c.disabled = true;
          c.className = 'et-chip';
        });
        els.feedback.textContent = '';
        els.feedback.className = 'et-feedback';
      }
    },

    clearChipClasses: function () {
      var chips = this.els.choices.querySelectorAll('.et-chip');
      chips.forEach(function (c) { c.className = 'et-chip'; });
    },

    updateScoreDisplay: function () {
      var pct = this.score.total === 0
        ? 0
        : Math.round((this.score.correct / this.score.total) * 100);
      this.els.correct.textContent = this.score.correct;
      this.els.total.textContent   = this.score.total;
      this.els.percent.textContent = pct;
    }
  };

  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  ready(function () {
    if (document.getElementById('ear-training-widget')) widget.init();
  });
}());
