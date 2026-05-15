(function () {
  'use strict';

  var DISMISS_DELAY = 5000;

  function getContainer() {
    var el = document.getElementById('toast-container');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'toast-container';
    el.setAttribute('aria-live', 'polite');
    el.setAttribute('aria-atomic', 'false');
    document.body.appendChild(el);
    return el;
  }

  function show(msg, type) {
    var container = getContainer();

    var toast = document.createElement('div');
    toast.className = 'toast-item toast--' + (type === 'error' ? 'error' : 'success');
    toast.setAttribute('role', 'alert');

    var text = document.createElement('span');
    text.className = 'toast-text';
    text.textContent = msg;

    var closeBtn = document.createElement('button');
    closeBtn.className = 'toast-close';
    closeBtn.setAttribute('aria-label', 'Dismiss');
    closeBtn.textContent = '×';

    toast.appendChild(text);
    toast.appendChild(closeBtn);
    container.appendChild(toast);

    // Trigger transition on next frame
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        toast.classList.add('toast-item--visible');
      });
    });

    var timer;

    function dismiss() {
      clearTimeout(timer);
      toast.classList.remove('toast-item--visible');
      toast.addEventListener('transitionend', function onEnd() {
        toast.removeEventListener('transitionend', onEnd);
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      });
    }

    closeBtn.addEventListener('click', dismiss);
    timer = setTimeout(dismiss, DISMISS_DELAY);
  }

  window.Toast = { show: show };

}());
