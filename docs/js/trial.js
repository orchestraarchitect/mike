(function () {
  'use strict';

  var STORAGE_KEY = 'mikeTrialState';
  // TODO: replace YOUR_FORM_ID with the actual Formspree form ID
  var FORMSPREE_URL = 'https://formspree.io/f/YOUR_FORM_ID';
  var INSTRUMENTS = ['Piyano', 'Gitar', 'Bas', 'Davul', 'Vokal', 'Ukulele', 'Harmoni'];
  var INSTRUMENT_ICONS = ['🎹', '🎸', '🎸', '🥁', '🎤', '🪕', '🎵'];
  var TOTAL_STEPS = 4;
  var DAY_NAMES = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  var MONTH_NAMES = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
                     'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  var DAY_NAMES_LONG = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

  // ─── State ────────────────────────────────────────────────────────────────────

  function defaultState() {
    return { step: 1, instrument: '', age: 18, date: '', time: '', name: '', email: '', phone: '', note: '' };
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        var def = defaultState();
        // Merge: only keep known keys
        for (var k in def) {
          if (Object.prototype.hasOwnProperty.call(parsed, k)) def[k] = parsed[k];
        }
        return def;
      }
    } catch (e) { /* ignore */ }
    return defaultState();
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* ignore QuotaExceededError */ }
  }

  function clearState() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
  }

  var state = loadState();

  // Pre-populate instrument from music assessment if no instrument chosen yet
  if (!state.instrument) {
    try {
      var assessmentRaw = localStorage.getItem('musicAssessmentResult');
      if (assessmentRaw) {
        var assessment = JSON.parse(assessmentRaw);
        if (assessment && assessment.instrument && INSTRUMENTS.indexOf(assessment.instrument) !== -1) {
          state.instrument = assessment.instrument;
        }
      }
    } catch (e) { /* ignore */ }
  }

  // ─── Validation ───────────────────────────────────────────────────────────────

  function isStep1Valid() {
    return state.instrument !== '';
  }

  function isStep2Valid() {
    return state.date !== '' && state.time !== '';
  }

  function isStep3Valid() {
    var name = (state.name || '').trim();
    var email = (state.email || '').trim();
    var phone = (state.phone || '').trim();
    return name.length >= 2 &&
           /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
           /^\d{7,15}$/.test(phone);
  }

  function isCurrentStepValid() {
    if (state.step === 1) return isStep1Valid();
    if (state.step === 2) return isStep2Valid();
    if (state.step === 3) return isStep3Valid();
    return true; // step 4 — button triggers submit, not navigation
  }

  // ─── Navigation ───────────────────────────────────────────────────────────────

  function goTo(step) {
    state.step = Math.max(1, Math.min(TOTAL_STEPS, step));
    saveState();
    render();
  }

  function goBack() { goTo(state.step - 1); }
  function goNext() {
    if (state.step === TOTAL_STEPS) { submitForm(); return; }
    if (isCurrentStepValid()) goTo(state.step + 1);
  }

  // ─── Date & Slot helpers ──────────────────────────────────────────────────────

  function generateDates() {
    var dates = [];
    var now = new Date();
    for (var i = 1; i <= 14; i++) {
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      dates.push(d);
    }
    return dates;
  }

  function generateSlots(date) {
    var dow = date.getDay(); // 0 Sun, 6 Sat
    var isWeekend = dow === 0 || dow === 6;
    var slots = [];
    if (isWeekend) {
      for (var h = 10; h <= 17; h++) slots.push(h);
    } else {
      for (var h = 16; h <= 19; h++) slots.push(h);
    }
    return slots;
  }

  function isBusy(dayOffset, hour) {
    return (dayOffset * 7 + hour) % 4 === 0;
  }

  function padTwo(n) { return n < 10 ? '0' + n : '' + n; }

  function dateToISO(d) {
    return d.getFullYear() + '-' + padTwo(d.getMonth() + 1) + '-' + padTwo(d.getDate());
  }

  function formatDateLong(isoStr) {
    var parts = isoStr.split('-');
    var d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    return DAY_NAMES_LONG[d.getDay()] + ', ' + d.getDate() + ' ' + MONTH_NAMES[d.getMonth()] + ' ' + d.getFullYear();
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ─── Rendering ────────────────────────────────────────────────────────────────

  function render() {
    updateIndicator();
    showPanel();
    updateButtons();
    if (state.step === 1) renderStep1();
    if (state.step === 2) renderStep2();
    if (state.step === 3) renderStep3();
    if (state.step === 4) renderStep4();
  }

  function updateIndicator() {
    for (var i = 1; i <= TOTAL_STEPS; i++) {
      var el = document.getElementById('trial-step-' + i);
      if (!el) continue;
      el.classList.remove('trial-step-indicator--active', 'trial-step-indicator--done');
      if (i === state.step) el.classList.add('trial-step-indicator--active');
      else if (i < state.step) el.classList.add('trial-step-indicator--done');
    }
  }

  function showPanel() {
    for (var i = 1; i <= TOTAL_STEPS; i++) {
      var panel = document.getElementById('panel-' + i);
      if (!panel) continue;
      panel.classList.toggle('trial-panel--active', i === state.step);
    }
  }

  function updateButtons() {
    var btnBack = document.getElementById('trial-btn-back');
    var btnNext = document.getElementById('trial-btn-next');
    if (btnBack) btnBack.disabled = state.step === 1;
    if (btnNext) {
      if (state.step === TOTAL_STEPS) {
        btnNext.textContent = 'Rezervasyonu Onayla';
        btnNext.disabled = false;
      } else {
        btnNext.textContent = 'İleri →';
        btnNext.disabled = !isCurrentStepValid();
      }
    }
  }

  function renderStep1() {
    var grid = document.getElementById('trial-instrument-grid');
    if (!grid) return;
    grid.innerHTML = '';
    INSTRUMENTS.forEach(function (name, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'trial-instrument-card' + (state.instrument === name ? ' trial-instrument-card--selected' : '');
      btn.setAttribute('data-instrument', name);
      btn.innerHTML = '<span class="trial-card-icon">' + INSTRUMENT_ICONS[idx] + '</span><span class="trial-card-name">' + escapeHtml(name) + '</span>';
      grid.appendChild(btn);
    });

    var slider = document.getElementById('trial-age');
    var ageOut = document.getElementById('trial-age-output');
    if (slider) slider.value = state.age;
    if (ageOut) ageOut.textContent = state.age;
  }

  function renderStep2() {
    var dates = generateDates();
    var dateGrid = document.getElementById('trial-date-grid');
    if (!dateGrid) return;
    dateGrid.innerHTML = '';

    dates.forEach(function (d, idx) {
      var iso = dateToISO(d);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'trial-date-btn' + (state.date === iso ? ' trial-date-btn--selected' : '');
      btn.setAttribute('data-date', iso);
      btn.setAttribute('data-offset', idx + 1);
      btn.innerHTML = '<span class="trial-date-day">' + DAY_NAMES[d.getDay()] + '</span><span class="trial-date-num">' + d.getDate() + '</span>';
      dateGrid.appendChild(btn);
    });

    renderSlots();
  }

  function renderSlots() {
    var slotGrid = document.getElementById('trial-slot-grid');
    if (!slotGrid) return;
    slotGrid.innerHTML = '';

    if (!state.date) {
      slotGrid.innerHTML = '<p class="trial-slot-hint">Önce bir tarih seçin.</p>';
      return;
    }

    var parts = state.date.split('-');
    var selDate = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    var slots = generateSlots(selDate);

    // Find offset for selected date
    var dates = generateDates();
    var offset = 0;
    dates.forEach(function (d, idx) {
      if (dateToISO(d) === state.date) offset = idx + 1;
    });

    slots.forEach(function (h) {
      var busy = isBusy(offset, h);
      var timeStr = padTwo(h) + ':00';
      var btn = document.createElement('button');
      btn.type = 'button';
      if (busy) {
        btn.disabled = true;
        btn.className = 'trial-slot-btn trial-slot--busy';
      } else {
        btn.className = 'trial-slot-btn' + (state.time === timeStr ? ' trial-slot-btn--selected' : '');
        btn.setAttribute('data-time', timeStr);
      }
      btn.textContent = timeStr;
      slotGrid.appendChild(btn);
    });
  }

  function renderStep3() {
    var fields = ['name', 'email', 'phone', 'note'];
    fields.forEach(function (f) {
      var el = document.getElementById('trial-' + f);
      if (el && state[f] !== undefined) el.value = state[f];
    });
  }

  function renderStep4() {
    var rows = {
      'sum-instrument': state.instrument || '—',
      'sum-age': state.age,
      'sum-date': state.date ? formatDateLong(state.date) : '—',
      'sum-time': state.time || '—',
      'sum-name': state.name || '—',
      'sum-email': state.email || '—',
      'sum-phone': state.phone || '—',
      'sum-note': state.note || '—'
    };
    for (var id in rows) {
      var el = document.getElementById(id);
      if (el) el.textContent = rows[id];
    }

    // Populate hidden form inputs
    var hiddenFields = {
      'hf-instrument': state.instrument,
      'hf-age': state.age,
      'hf-date': state.date ? formatDateLong(state.date) : '',
      'hf-time': state.time,
      'hf-name': state.name,
      'hf-email': state.email,
      'hf-phone': state.phone,
      'hf-note': state.note
    };
    for (var hid in hiddenFields) {
      var hel = document.getElementById(hid);
      if (hel) hel.value = hiddenFields[hid];
    }
  }

  // ─── Event Binding ────────────────────────────────────────────────────────────

  function bindStep1() {
    var grid = document.getElementById('trial-instrument-grid');
    if (grid) {
      grid.addEventListener('click', function (e) {
        var card = e.target.closest('.trial-instrument-card');
        if (!card) return;
        state.instrument = card.getAttribute('data-instrument');
        saveState();
        render();
      });
    }

    var slider = document.getElementById('trial-age');
    var ageOut = document.getElementById('trial-age-output');
    if (slider) {
      slider.addEventListener('input', function () {
        state.age = parseInt(this.value, 10);
        if (ageOut) ageOut.textContent = state.age;
        saveState();
      });
    }
  }

  function bindStep2() {
    var dateGrid = document.getElementById('trial-date-grid');
    if (dateGrid) {
      dateGrid.addEventListener('click', function (e) {
        var btn = e.target.closest('.trial-date-btn');
        if (!btn) return;
        state.date = btn.getAttribute('data-date');
        state.time = '';
        saveState();
        renderStep2();
        updateButtons();
      });
    }

    var slotGrid = document.getElementById('trial-slot-grid');
    if (slotGrid) {
      slotGrid.addEventListener('click', function (e) {
        var btn = e.target.closest('.trial-slot-btn:not(:disabled)');
        if (!btn || btn.disabled) return;
        state.time = btn.getAttribute('data-time');
        saveState();
        renderSlots();
        updateButtons();
      });
    }
  }

  function validateStep3Field(fieldName) {
    var el = document.getElementById('trial-' + fieldName);
    var errEl = document.getElementById('trial-error-' + fieldName);
    if (!el || !errEl) return;

    var val = el.value.trim();
    var msg = '';

    if (fieldName === 'name') {
      if (!val) msg = 'Ad Soyad zorunludur.';
      else if (val.length < 2) msg = 'Ad Soyad en az 2 karakter olmalıdır.';
    } else if (fieldName === 'email') {
      if (!val) msg = 'Email adresi zorunludur.';
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) msg = 'Geçerli bir email adresi girin.';
    } else if (fieldName === 'phone') {
      if (!val) msg = 'Telefon numarası zorunludur.';
      else if (!/^\d{7,15}$/.test(val)) msg = 'Geçerli bir telefon numarası girin (7-15 rakam).';
    }

    errEl.textContent = msg;
    errEl.style.display = msg ? 'block' : 'none';
    if (msg) {
      el.setAttribute('aria-invalid', 'true');
    } else {
      el.removeAttribute('aria-invalid');
    }
  }

  function bindStep3() {
    var fields = ['name', 'email', 'phone', 'note'];
    fields.forEach(function (f) {
      var el = document.getElementById('trial-' + f);
      if (!el) return;

      el.addEventListener('input', function () {
        state[f] = this.value;
        saveState();
        if (f !== 'note') validateStep3Field(f);
        updateButtons();
      });

      el.addEventListener('blur', function () {
        if (f !== 'note') validateStep3Field(f);
        updateButtons();
      });
    });
  }

  function bindNav() {
    var btnBack = document.getElementById('trial-btn-back');
    var btnNext = document.getElementById('trial-btn-next');

    if (btnBack) btnBack.addEventListener('click', function () { if (!this.disabled) goBack(); });
    if (btnNext) btnNext.addEventListener('click', function () { if (!this.disabled) goNext(); });
  }

  // ─── Formspree Submit ─────────────────────────────────────────────────────────

  function submitForm() {
    var form = document.getElementById('trial-form');
    var errEl = document.getElementById('trial-submit-error');
    var btnNext = document.getElementById('trial-btn-next');

    if (!form) return;
    if (errEl) { errEl.textContent = ''; errEl.style.display = 'none'; }
    if (btnNext) { btnNext.disabled = true; btnNext.textContent = 'Gönderiliyor…'; }

    var formData = new FormData(form);

    fetch(FORMSPREE_URL, {
      method: 'POST',
      body: formData,
      headers: { 'Accept': 'application/json' }
    })
      .then(function (res) {
        if (res.ok) {
          // Hide wizard and show success
          document.getElementById('trial-wizard').style.display = 'none';
          document.getElementById('trial-nav').style.display = 'none';
          var success = document.getElementById('trial-success');
          if (success) success.style.display = 'block';
          if (window.Toast) window.Toast.show('Rezervasyon gönderildi — en kısa sürede sizinle iletişime geçeceğiz.', 'success');
          clearState();
        } else {
          return res.json().then(function (data) {
            var msg = (data.errors && data.errors.length)
              ? data.errors.map(function (e) { return e.message; }).join(', ')
              : 'Bir hata oluştu. Lütfen tekrar deneyin.';
            if (errEl) { errEl.textContent = msg; errEl.style.display = 'block'; }
            if (btnNext) { btnNext.disabled = false; btnNext.textContent = 'Rezervasyonu Onayla'; }
            if (window.Toast) window.Toast.show('Gönderilemedi. Lütfen tekrar deneyin veya bize doğrudan ulaşın.', 'error');
          });
        }
      })
      .catch(function () {
        if (errEl) { errEl.textContent = 'Bağlantı hatası. Lütfen tekrar deneyin.'; errEl.style.display = 'block'; }
        if (btnNext) { btnNext.disabled = false; btnNext.textContent = 'Rezervasyonu Onayla'; }
        if (window.Toast) window.Toast.show('Gönderilemedi. Lütfen tekrar deneyin veya bize doğrudan ulaşın.', 'error');
      });
  }

  // ─── Boot ─────────────────────────────────────────────────────────────────────

  function ready(fn) {
    if (document.readyState !== 'loading') { fn(); }
    else { document.addEventListener('DOMContentLoaded', fn); }
  }

  ready(function () {
    render();
    bindStep1();
    bindStep2();
    bindStep3();
    bindNav();
  });

}());
