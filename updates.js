(() => {
  const button = document.getElementById('checkUpdate');
  const panel = document.getElementById('updates');
  const status = document.getElementById('updateStatus');
  const release = Number(document.querySelector('meta[name="diary-release"]').content);
  const current = new URL(location.href);
  const base = new URL('./', current);
  let next = 0, lastCheck = 0;
  if (current.searchParams.has('diaryUpdate')) {
    const wanted = Number(current.searchParams.get('diaryUpdate'));
    current.searchParams.delete('diaryUpdate');
    history.replaceState(history.state, '', current);
    status.textContent = release >= wanted ? 'My Diary is up to date.' : 'Update still publishing. Check again shortly.';
  }

  async function check(manual=false) {
    if (button.disabled || next || (!manual && Date.now()-lastCheck < 60000)) return;
    lastCheck = Date.now();
    button.disabled = true;
    if (manual) status.textContent = 'Checking…';
    try {
      const url = new URL(base);
      url.searchParams.set('check', lastCheck);
      const response = await fetch(url, {cache:'no-store', credentials:'omit', signal:AbortSignal.timeout(12000)});
      if (!response.ok) throw Error();
      // Inspect only the public version marker. Never execute downloaded markup.
      const match = (await response.text()).match(/<meta name="diary-release" content="(\d+)"/);
      if (!match) throw Error();
      if (Number(match[1]) > release) {
        next = Number(match[1]);
        panel.classList.add('ready');
        button.textContent = 'Update now';
        status.textContent = 'A new version of My Diary is ready.';
      } else if (manual) status.textContent = 'My Diary is up to date.';
    } catch {
      if (manual) status.textContent = 'Couldn’t check. Connect to the internet and try again.';
    } finally {button.disabled = false}
  }

  function blocker() {
    if (document.getElementById('enter').disabled) return 'Wait for sign-in to finish first.';
    if (!document.getElementById('diary').hidden) {
      if (pendingWrites || $('logout').disabled || $('chatFields').disabled || $('import').disabled ||
          $('task').disabled || document.querySelector('.listCard input:disabled'))
        return 'Wait for saving or uploading to finish, then try again.';
      if (chatDirty) return 'Save or cancel your draft in Chats before updating.';
      if ($('task').value.trim()) return 'Add or clear your unfinished To-do first.';
      if (document.querySelector('.listCard input:not([type=date])')?.value.trim())
        return 'Save or clear the unfinished item in Lists first.';
      if (Array.from(document.querySelectorAll('#uploadDetails input')).some(field=>field.value))
        return 'Finish your photo upload or clear its details first.';
    }
    return '';
  }

  button.onclick = async () => {
    if (!next) return check(true);
    if (!navigator.onLine) {
      status.textContent = 'Connect to the internet before updating.';
      return;
    }
    const signedIn = !document.getElementById('diary').hidden;
    const reason = blocker();
    if (reason) {status.textContent = reason;return}
    if (!confirm(signedIn ? 'Update My Diary? Your saved entries will stay in the cloud. You’ll need to sign in again.' :
      'Reload My Diary to update? Any text in the sign-in form will be cleared.')) return;
    button.disabled = true;
    try {
      if (signedIn && (!await flush() || cur.dirty)) {
        status.textContent = 'Open Notes and finish saving before updating.';
        return;
      }
      const target = new URL(base);
      target.searchParams.set('diaryUpdate', next);
      const response = await fetch(target, {cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(12000)});
      const marker = (await response.text()).match(/<meta name="diary-release" content="(\d+)"/);
      if (!response.ok || Number(marker?.[1]||0)<next) throw Error();
      const blocked = blocker();
      if (blocked || signedIn !== !document.getElementById('diary').hidden || (signedIn && (cur.dirty || currentPage!=='home'))) {
        status.textContent = blocked || 'Finish editing and try again from Home.';
        return;
      }
      location.replace(target.href);
    } catch {
      status.textContent = 'Update unavailable. Your diary is still open. Try again later.';
    } finally {button.disabled=false}
  };
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
  window.addEventListener('online',()=>{lastCheck=0;check()});
  check();
})();
