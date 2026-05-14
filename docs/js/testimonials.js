(function () {
  'use strict';

  // ─── Testimonials Carousel ───────────────────────────────────────────────────

  var carousel = {
    data: [],
    currentIndex: 0,
    autoplayTimer: null,
    touchStartX: 0,
    touchEndX: 0,

    init: function () {
      var self = this;
      fetch('data/testimonials.json')
        .then(function (res) { return res.json(); })
        .then(function (data) {
          self.data = data;
          self.render();
          self.bindEvents();
          self.startAutoplay();
        })
        .catch(function () {
          var wrapper = document.getElementById('testimonials-carousel');
          if (wrapper) wrapper.style.display = 'none';
        });
    },

    render: function () {
      var wrapper = document.getElementById('testimonials-carousel');
      if (!wrapper || !this.data.length) return;

      var track = document.getElementById('tc-track');
      var dots = document.getElementById('tc-dots');

      track.innerHTML = '';
      dots.innerHTML = '';

      var self = this;
      this.data.forEach(function (t, i) {
        // Card
        var card = document.createElement('div');
        card.className = 'tc-card';
        card.setAttribute('aria-hidden', i !== 0 ? 'true' : 'false');

        var stars = '';
        for (var s = 1; s <= 5; s++) {
          stars += '<span class="tc-star' + (s <= t.rating ? ' tc-star--filled' : '') + '">&#9733;</span>';
        }

        card.innerHTML =
          '<div class="tc-avatar-wrap">' +
            '<img class="tc-avatar" src="' + self.escapeHtml(t.avatar) + '" alt="' + self.escapeHtml(t.name) + '" width="64" height="64">' +
          '</div>' +
          '<div class="tc-stars">' + stars + '</div>' +
          '<p class="tc-text">&ldquo;' + self.escapeHtml(t.text) + '&rdquo;</p>' +
          '<p class="tc-author"><strong>' + self.escapeHtml(t.name) + '</strong><br><span class="tc-instrument">' + self.escapeHtml(t.instrument) + '</span></p>';

        track.appendChild(card);

        // Dot
        var dot = document.createElement('button');
        dot.className = 'tc-dot' + (i === 0 ? ' tc-dot--active' : '');
        dot.setAttribute('aria-label', 'Go to testimonial ' + (i + 1));
        dot.setAttribute('data-index', i);
        dot.setAttribute('role', 'tab');
        dot.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
        dots.appendChild(dot);
      });

      this.updateView();
    },

    updateView: function () {
      var cards = document.querySelectorAll('.tc-card');
      var dots = document.querySelectorAll('.tc-dot');
      var idx = this.currentIndex;

      cards.forEach(function (card, i) {
        card.classList.toggle('tc-card--active', i === idx);
        card.setAttribute('aria-hidden', i !== idx ? 'true' : 'false');
      });

      dots.forEach(function (dot, i) {
        dot.classList.toggle('tc-dot--active', i === idx);
        dot.setAttribute('aria-selected', i === idx ? 'true' : 'false');
      });
    },

    goTo: function (index) {
      var len = this.data.length;
      this.currentIndex = (index + len) % len;
      this.updateView();
    },

    next: function () { this.goTo(this.currentIndex + 1); },
    prev: function () { this.goTo(this.currentIndex - 1); },

    startAutoplay: function () {
      var self = this;
      this.autoplayTimer = setInterval(function () { self.next(); }, 5000);
    },

    stopAutoplay: function () {
      clearInterval(this.autoplayTimer);
    },

    bindEvents: function () {
      var self = this;
      var section = document.getElementById('testimonials-carousel');

      // Hover pause
      section.addEventListener('mouseenter', function () { self.stopAutoplay(); });
      section.addEventListener('mouseleave', function () { self.startAutoplay(); });

      // Arrow buttons
      var btnPrev = document.getElementById('tc-prev');
      var btnNext = document.getElementById('tc-next');
      if (btnPrev) btnPrev.addEventListener('click', function () { self.stopAutoplay(); self.prev(); self.startAutoplay(); });
      if (btnNext) btnNext.addEventListener('click', function () { self.stopAutoplay(); self.next(); self.startAutoplay(); });

      // Dot clicks
      document.getElementById('tc-dots').addEventListener('click', function (e) {
        var dot = e.target.closest('.tc-dot');
        if (!dot) return;
        var idx = parseInt(dot.getAttribute('data-index'), 10);
        self.stopAutoplay();
        self.goTo(idx);
        self.startAutoplay();
      });

      // Touch swipe
      section.addEventListener('touchstart', function (e) {
        self.touchStartX = e.changedTouches[0].clientX;
      }, { passive: true });

      section.addEventListener('touchend', function (e) {
        self.touchEndX = e.changedTouches[0].clientX;
        var diff = self.touchStartX - self.touchEndX;
        if (Math.abs(diff) > 40) {
          self.stopAutoplay();
          if (diff > 0) self.next(); else self.prev();
          self.startAutoplay();
        }
      }, { passive: true });
    },

    escapeHtml: function (str) {
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }
  };

  // ─── Review Form (star rating interaction) ──────────────────────────────────

  function initReviewForm() {
    var starsRow = document.querySelector('.rf-stars-row');
    var stars = document.querySelectorAll('.rf-star');
    var ratingInput = document.getElementById('rf-rating-value');
    if (!starsRow || !stars.length || !ratingInput) return;

    // Delegate to container so inter-star movement never causes a reset flash
    starsRow.addEventListener('mouseover', function (e) {
      var star = e.target.closest('.rf-star');
      if (!star) return;
      var val = parseInt(star.getAttribute('data-value'), 10);
      highlightStars(val);
    });

    starsRow.addEventListener('mouseleave', function (e) {
      // Only reset when the pointer truly leaves the row, not when moving between stars
      if (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.rf-stars-row')) return;
      var current = parseInt(ratingInput.value, 10) || 0;
      highlightStars(current);
    });

    stars.forEach(function (star) {
      star.addEventListener('click', function () {
        var val = parseInt(this.getAttribute('data-value'), 10);
        ratingInput.value = val;
        highlightStars(val);
        stars.forEach(function (s) { s.classList.remove('rf-star--selected'); });
        for (var i = 0; i < val; i++) stars[i].classList.add('rf-star--selected');
      });
    });

    function highlightStars(val) {
      stars.forEach(function (s, idx) {
        s.classList.toggle('rf-star--hover', idx < val);
      });
    }

    // Form submit
    var form = document.getElementById('review-form');
    if (!form) return;

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      var rating = parseInt(ratingInput.value, 10);
      if (!rating || rating < 1) {
        alert('Please select a star rating.');
        return;
      }

      var comment = document.getElementById('rf-comment').value.trim();
      if (comment.length < 30) {
        alert('Your review must be at least 30 characters.');
        return;
      }

      var formData = new FormData(form);

      fetch(form.action, {
        method: 'POST',
        body: formData,
        headers: { 'Accept': 'application/json' }
      })
        .then(function (res) {
          if (res.ok) {
            form.style.display = 'none';
            document.getElementById('review-success').style.display = 'block';
          } else {
            return res.json().then(function (data) {
              alert(data.errors ? data.errors.map(function (e) { return e.message; }).join(', ') : 'An error occurred. Please try again.');
            });
          }
        })
        .catch(function () {
          alert('An error occurred. Please try again.');
        });
    });
  }

  // ─── Boot ────────────────────────────────────────────────────────────────────

  function ready(fn) {
    if (document.readyState !== 'loading') { fn(); }
    else { document.addEventListener('DOMContentLoaded', fn); }
  }

  ready(function () {
    if (document.getElementById('testimonials-carousel')) carousel.init();
    initReviewForm();
  });

}());
