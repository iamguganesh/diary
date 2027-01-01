(() => {
  let promptEvent, installed = false, busy = false;
  const standalone = matchMedia('(display-mode: standalone)');
  const byId = id => document.getElementById(id);
  function update() {
    if (!byId('installBox')) return;
    byId('installBox').hidden = installed || standalone.matches || !!navigator.standalone;
    byId('install').disabled = busy;
    byId('install').textContent = promptEvent ? 'Install My Diary' : 'Add to Home screen';
  }
  function help(open) {
    byId('installHelp').hidden = !open;
    byId('install').setAttribute('aria-expanded', String(open));
  }
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    promptEvent = event;
    update();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    promptEvent = null;
    update();
  });
  standalone.addEventListener?.('change', update);
  document.addEventListener('DOMContentLoaded', () => {
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const android = /Android/.test(ua);
    const status = byId('installStatus');
    const link = byId('installUrl');
    link.value = new URL('./', location.href).href;
    byId('installSteps').textContent = ios
      ? 'In Safari, tap Share, then Add to Home Screen. Turn on Open as Web App if shown, then tap Add.'
      : android
      ? 'In Chrome, tap ⋮ at the top right, then Add to Home screen → Install. If you see Create shortcut instead, select it and tap Add.'
      : 'In Chrome or Edge, use the install icon in the address bar. On a phone, open the link below in Chrome or Safari.';
    byId('installTip').textContent = android
      ? 'Missing the option? Copy this link and paste it into a regular Chrome tab outside ChatGPT. If you see Open in My Diary, it’s already installed.'
      : 'If you opened this inside another app, copy the link into your browser.';
    byId('copyLink').onclick = async () => {
      try {
        await navigator.clipboard.writeText(link.value);
        status.textContent = 'Link copied.';
      } catch {
        link.focus();
        link.select();
        status.textContent = 'Press and hold the selected link to copy it.';
      }
    };
    byId('install').onclick = async () => {
      status.textContent = '';
      if (!promptEvent) return help(byId('installHelp').hidden);
      const event = promptEvent;
      promptEvent = null;
      busy = true;
      help(false);
      update();
      try {
        await event.prompt();
        const choice = await event.userChoice;
        if (choice.outcome === 'accepted') status.textContent = 'Installing My Diary…';
        else help(true);
      } catch {
        help(true);
      } finally {
        busy = false;
        update();
      }
    };
    update();
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js', {scope:'./', updateViaCache:'none'}).catch(() => {
        console.warn('Diary could not register the home-screen service worker.');
      });
    }
  });
})();
