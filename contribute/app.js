'use strict';
(() => {
  const byId = id => document.getElementById(id);
  const generate = byId('generate');
  if (generate) {
    const field = byId('preview-url'), notice = byId('notice');
    generate.addEventListener('click', () => {
      if (!window.isSecureContext || !window.crypto?.getRandomValues) {
        notice.textContent = 'Secure randomness unavailable. No link generated.'; return;
      }
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      const id = Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
      const url = new URL('session.html', location.href);
      url.hash = 'preview=' + id;
      field.value = url.href;
      byId('open').href = url.href;
      byId('link-panel').hidden = false;
      notice.textContent = 'Preview link generated. It is not a credential.';
    });
    byId('copy').addEventListener('click', async () => {
      if (!field.value) return;
      try { await navigator.clipboard.writeText(field.value); notice.textContent = 'Link copied.'; }
      catch { field.select(); notice.textContent = 'Select and copy the URL manually.'; }
    });
    return;
  }
  const step = byId('step');
  if (!step) return;
  const status = byId('session-status'), note = byId('session-note'), pause = byId('pause');
  const match = /^#preview=([a-f0-9]{32})$/.exec(location.hash);
  if (!match) { status.textContent = 'Invalid or missing preview link'; return; }
  byId('session-id').textContent = 'Preview reference: ' + match[1];
  let completed = 0, state = 'ready';
  function render() {
    byId('progress').value = completed;
    byId('count').textContent = completed + ' of 3';
    status.textContent = {ready:'Ready for preview',running:'Preview in progress',paused:'Preview paused',completed:'Preview complete'}[state];
    note.textContent = state === 'completed' ? 'All synthetic items reconciled. No background activity or polling.' : 'Synthetic items only; no source requests.';
    step.textContent = {ready:'Start preview',running:'Process next synthetic item',paused:'Resume preview',completed:'Completed'}[state];
    step.disabled = state === 'completed' || document.hidden;
    pause.disabled = state !== 'running';
  }
  step.addEventListener('click', () => {
    if (document.hidden || state === 'completed') return;
    if (state === 'running') { completed++; if (completed === 3) state = 'completed'; }
    else { state = 'running'; }
    render();
  });
  function stop() { if (state === 'running') { state = 'paused'; render(); } }
  pause.addEventListener('click', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); render(); });
  window.addEventListener('pagehide', stop);
  render();
})();
