(function () {
  'use strict';

  var DISMISS_MS = 5000;

  var styles = [
    '.mike-toast-container{position:fixed;top:20px;right:20px;z-index:99999;display:flex;flex-direction:column;gap:10px;pointer-events:none;}',
    '.mike-toast{display:flex;align-items:flex-start;gap:12px;padding:14px 16px;border-radius:4px;',
    'box-shadow:0 4px 16px rgba(0,0,0,0.18);min-width:280px;max-width:380px;',
    'pointer-events:all;transform:translateX(calc(100% + 24px));transition:transform 0.3s ease;font-family:inherit;}',
    '.mike-toast--visible{transform:translateX(0);}',
    '.mike-toast--success{background:#4caf50;color:#fff;}',
    '.mike-toast--error{background:#f44336;color:#fff;}',
    '.mike-toast__msg{flex:1;font-size:14px;line-height:1.45;}',
    '.mike-toast__close{background:none;border:none;color:inherit;opacity:0.75;cursor:pointer;',
    'font-size:20px;line-height:1;padding:0;margin-left:4px;flex-shrink:0;}',
    '.mike-toast__close:hover{opacity:1;}'
  ].join('');

  var container = null;

  function injectStyles() {
    if (document.getElementById('mike-toast-styles')) return;
    var el = document.createElement('style');
    el.id = 'mike-toast-styles';
    el.textContent = styles;
    document.head.appendChild(el);
  }

  function getContainer() {
    if (container && container.parentNode) return container;
    container = document.createElement('div');
    container.className = 'mike-toast-container';
    container.setAttribute('aria-live', 'polite');
    container.setAttribute('aria-atomic', 'false');
    document.body.appendChild(container);
    return container;
  }

  function show(type, message) {
    injectStyles();
    var c = getContainer();

    var toast = document.createElement('div');
    toast.className = 'mike-toast mike-toast--' + (type === 'success' ? 'success' : 'error');
    toast.setAttribute('role', 'alert');

    var msg = document.createElement('span');
    msg.className = 'mike-toast__msg';
    msg.textContent = message;

    var closeBtn = document.createElement('button');
    closeBtn.className = 'mike-toast__close';
    closeBtn.setAttribute('aria-label', 'Close notification');
    closeBtn.textContent = '×';

    toast.appendChild(msg);
    toast.appendChild(closeBtn);
    c.appendChild(toast);

    var dismissed = false;
    var timer;

    function dismiss() {
      if (dismissed) return;
      dismissed = true;
      clearTimeout(timer);
      toast.classList.remove('mike-toast--visible');
      toast.addEventListener('transitionend', function handler() {
        toast.removeEventListener('transitionend', handler);
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      });
    }

    closeBtn.addEventListener('click', dismiss);
    timer = setTimeout(dismiss, DISMISS_MS);

    // Trigger slide-in on next frame
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        toast.classList.add('mike-toast--visible');
      });
    });
  }

  window.MikeToast = { show: show };

}());
