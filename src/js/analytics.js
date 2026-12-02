// Usage counts (Google Analytics 4). The tag (src/analytics.html) is added only by tools/deployViewer.sh, so
// without it (local builds, tests) nothing here sends anything. Events say which collections and tools are
// used, never where on the map or what was drawn: open_collection (a preset's name, else "other URL" or
// "local folder"), open_section and use_control (a section or button id, once per visit each) and save_file
// (the file type). Visitors whose time zone is in Europe are asked about cookies; everyone can change it below
// the maintenance note.
const gaOn = typeof window.gtag === 'function', gaSeen = new Set();
function gaTrack(name, params) { if (gaOn) gtag('event', name, params); }
function gaOnce(name, key, params) { if (!gaSeen.has(name + key)) { gaSeen.add(name + key); gaTrack(name, params); } }
function gaChoice() { try { return localStorage.getItem('grimpAnalytics'); } catch (e) { return null; } }
function gaSet(c) {
  try { localStorage.setItem('grimpAnalytics', c); } catch (e) { /* storage blocked: for this visit only */ }
  gtag('consent', 'update', { analytics_storage: c });
  $('gaBanner').hidden = true; gaUi();
}
function gaUi() {
  const off = gaChoice() === 'denied';
  $('gaState').textContent = off ? 'Usage is counted without cookies.' : 'Usage is counted with Google Analytics (no ads).';
  $('gaToggle').textContent = off ? 'Allow cookies' : 'Turn cookies off';
}
if (gaOn) {
  $('gaNote').hidden = false; gaUi();
  $('gaToggle').onclick = () => gaSet(gaChoice() === 'denied' ? 'granted' : 'denied');
  $('gaYes').onclick = () => gaSet('granted');
  $('gaNo').onclick = () => gaSet('denied');
  let tz = '';
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* no time zone: no banner */ }
  if (!gaChoice() && /^(Europe\/|Atlantic\/(Reykjavik|Canary|Madeira|Azores|Faroe)$)/.test(tz)) $('gaBanner').hidden = false;
  document.addEventListener('click', e => {
    const b = e.target.closest('button[id]');
    if (b) gaOnce('use_control', b.id, { control: b.id });
  }, true);
  document.addEventListener('toggle', e => {
    if (e.target.matches?.('details[id]') && e.target.open) gaOnce('open_section', e.target.id, { section: e.target.id });
  }, true);
}
