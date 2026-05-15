(function () {
  'use strict';

  // ─── Helpers ─────────────────────────────────────────────────────────────────

  function validateEmail(val) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
  }

  function validatePhone(val) {
    return /^\d{7,15}$/.test(val);
  }

  function setError(field, msg) {
    var wrap = field.parentNode;
    var err = wrap ? wrap.querySelector('.cf-error') : null;
    if (err) err.textContent = msg;
    field.setAttribute('aria-invalid', 'true');
    field.classList.add('cf-field--error');
  }

  function clearError(field) {
    var wrap = field.parentNode;
    var err = wrap ? wrap.querySelector('.cf-error') : null;
    if (err) err.textContent = '';
    field.removeAttribute('aria-invalid');
    field.classList.remove('cf-field--error');
  }

  function validateField(field) {
    var val = field.value.trim();
    var name = field.name;
    if (!val) {
      setError(field, 'This field is required.');
      return false;
    }
    if (field.type === 'email' && !validateEmail(val)) {
      setError(field, 'Please enter a valid email address.');
      return false;
    }
    if ((name === 'name' || name === 'surname') && val.length < 2) {
      setError(field, 'Please enter at least 2 characters.');
      return false;
    }
    if (name === 'phone' && !validatePhone(val)) {
      setError(field, 'Please enter a valid phone number (7–15 digits).');
      return false;
    }
    clearError(field);
    return true;
  }

  // ─── Contact Form Handler ─────────────────────────────────────────────────────

  function initContactForm(formId, successId, errorId) {
    var form = document.getElementById(formId);
    if (!form) return;

    var successBox = document.getElementById(successId);
    var errorBox = document.getElementById(errorId);
    var submitBtn = form.querySelector('[data-cf-submit]');

    var fields = form.querySelectorAll('input[required], select[required], textarea[required]');

    fields.forEach(function (field) {
      field.addEventListener('blur', function () { validateField(field); });
      field.addEventListener('input', function () {
        var wrap = field.parentNode;
        var err = wrap ? wrap.querySelector('.cf-error') : null;
        if (err && err.textContent) validateField(field);
      });
      field.addEventListener('change', function () {
        var wrap = field.parentNode;
        var err = wrap ? wrap.querySelector('.cf-error') : null;
        if (err && err.textContent) validateField(field);
      });
    });

    function validateAll() {
      var valid = true;
      fields.forEach(function (field) {
        if (!validateField(field)) valid = false;
      });
      return valid;
    }

    function setLoading(loading) {
      if (!submitBtn) return;
      submitBtn.disabled = loading;
      submitBtn.textContent = loading ? 'Sending...' : 'SEND NOW';
    }

    function showError(msg) {
      if (!errorBox) return;
      var msgEl = errorBox.querySelector('.cf-error-msg');
      if (msgEl) msgEl.textContent = msg || 'An error occurred. Please try again.';
      errorBox.style.display = 'block';
    }

    var retryBtn = errorBox ? errorBox.querySelector('.cf-retry-btn') : null;
    if (retryBtn) {
      retryBtn.addEventListener('click', function () {
        errorBox.style.display = 'none';
      });
    }

    var isClientSideOnly = form.action.indexOf('YOUR_FORM_ID') !== -1 || !form.action || form.action === '#';

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!validateAll()) return;

      if (isClientSideOnly) {
        form.reset();
        if (errorBox) errorBox.style.display = 'none';
        if (successBox) successBox.style.display = 'block';
        if (window.MikeToast) window.MikeToast.show('success', "Message sent — we'll be in touch.");
        return;
      }

      setLoading(true);
      if (errorBox) errorBox.style.display = 'none';

      var formData = new FormData(form);

      fetch(form.action, {
        method: 'POST',
        body: formData,
        headers: { 'Accept': 'application/json' }
      })
        .then(function (res) {
          if (res.ok) {
            form.reset();
            if (successBox) successBox.style.display = 'block';
            if (window.MikeToast) window.MikeToast.show('success', "Message sent — we'll be in touch.");
          } else {
            return res.json().then(function (data) {
              showError(data.errors ? data.errors.map(function (e) { return e.message; }).join(', ') : null);
              if (window.MikeToast) window.MikeToast.show('error', "Couldn't send. Please try again or email us directly.");
            });
          }
        })
        .catch(function () {
          showError(null);
          if (window.MikeToast) window.MikeToast.show('error', "Couldn't send. Please try again or email us directly.");
        })
        .then(function () {
          setLoading(false);
        });
    });
  }

  // ─── Boot ─────────────────────────────────────────────────────────────────────

  function ready(fn) {
    if (document.readyState !== 'loading') { fn(); }
    else { document.addEventListener('DOMContentLoaded', fn); }
  }

  ready(function () {
    initContactForm('quick-contact-form', 'quick-contact-success', 'quick-contact-error');
    initContactForm('contact-form', 'contact-form-success', 'contact-form-error');
  });

}());
