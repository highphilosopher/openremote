/* ===== Open Remote — Main App ===== */

const SERVER_BASE = '';

// ===== State =====
const state = {
  obs: {
    connected: false, connecting: false,
    currentScene: null, scenes: [],
    streaming: false, recording: false,
    audioSources: [], client: null,
    host: '127.0.0.1', port: 4455, password: ''
  },
  openlp: {
    connected: false, connecting: false,
    authToken: null, currentServiceTitle: '', currentSlideLabel: '',
    serviceItems: [], liveItems: {}, pollingInterval: null,
    host: '127.0.0.1', port: 4316, user: '', pass: ''
  },
  mappings: {
    song: '', scripture: '', message: '', prayer: '',
    keywords: []
  },
  configLoaded: false,
  localIP: "http://127.0.0.1:8080",
  PORT: 8080,
  serverIp: '127.0.0.1'  // Set from server on config load
};

// ===== DOM helpers =====
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

// ===== Tab switching =====
$$('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    $$('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    $$('.tab-panel').forEach(p => p.classList.remove('active'));
    const panel = document.querySelector(`.tab-panel[data-tab="${btn.dataset.tab}"]`);
    if (panel) panel.classList.add('active');
  });
});

// ===== Status indicators =====
function setObsStatus(status) {
  const el = $('#obs-status .status-dot');
  el.className = 'status-dot ' + status;
}

function setOpenLPStatus(status) {
  const el = $('#openlp-status .status-dot');
  el.className = 'status-dot ' + status;
}

// ===== Helper: get OBS client from bundled library =====
function getObsClient() {
  if (typeof OBSWebSocket !== 'undefined') return OBSWebSocket;
  throw new Error('obs-websocket-js library not loaded.');
}

// ========================================
// CONFIG — Server-side settings (NOT localStorage)
// ========================================

function fetchConfig() {
  return fetch(`${SERVER_BASE}/api/config`)
    .then(r => r.json())
    .catch(err => { console.error('Failed to load config:', err); return null; });
}

function saveConfigToServer(config) {
  return fetch(`${SERVER_BASE}/api/config`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config)
  }).then(r => r.json());
}

// ========================================
// OBS — obs-websocket v5
// ========================================

async function connectObs() {
  const host = $('#obs-host').value;
  const port = Number($('#obs-port').value) || 4455;
  const password = $('#obs-password').value;

  state.obs.host = host;
  state.obs.port = port;
  state.obs.password = password;

  state.obs.connecting = true;
  setObsStatus('connecting');
  updateObsUI();
  return refreshObs();
}

async function disconnectObs() {
  state.obs.connecting = false;
  state.obs.connected = false;
  if (state.obs.client) {
    try { state.obs.client.removeAllListeners?.(); } catch {}
    try { state.obs.client.disconnect(); } catch {}
    state.obs.client = null;
  }
  state.obs.scenes = []; state.obs.audioSources = []; state.obs.currentScene = null;
  setObsStatus('');
  renderScenes(); renderAudioSources(); updateObsUI();
}

async function refreshObs() {
  try {
    const ObsClient = getObsClient();
    if (state.obs.client) {
      try { state.obs.client.removeAllListeners?.(); } catch {}
      try { state.obs.client.disconnect(); } catch {}
    }

    const client = new ObsClient();
    state.obs.client = client;

    const url = `ws://${state.obs.host}:${state.obs.port}`;
    await client.connect(url, state.obs.password);

    state.obs.connected = true;
    setObsStatus('connected');

    await refreshObsScenes();
    await refreshObsAudioSources();
    await refreshObsOutputs();
    setupObsEventListeners();
    populateMappingDropdowns();
    renderScenes();
    renderAudioSources();

  } catch (err) {
    console.error('OBS connect failed:', err);
    state.obs.connected = false;
    state.obs.connecting = false;
    setObsStatus('error');
    alert('Failed to connect to OBS:\n' + err.message);
  }
}

async function refreshObsScenes() {
  try {
    const resp = await state.obs.client.call('GetSceneList');
    state.obs.scenes = resp.scenes || [];
    // Update current scene from the response
    if (resp.currentProgramSceneName) {
      state.obs.currentScene = resp.currentProgramSceneName;
    }
  } catch (err) { console.warn('GetSceneList failed:', err); }
}

async function refreshObsAudioSources() {
  try {
    const resp = await state.obs.client.call('GetInputList');
    const sources = (resp.inputs || [])
      .filter(s => ['wasapi_output_capture', 'dshow_input', 'win_waveform_capture', 'wasapi_input_capture', 'directshow_capture'].includes(s.inputKind))
      .map(s => ({ name: s.inputName, muted: s.inputMuted ?? false }))
      .sort((a, b) => a.name.localeCompare(b.name));
    state.obs.audioSources = sources;
  } catch (err) { console.warn('GetInputList failed:', err); }
}

async function refreshObsOutputs() {
  try {
    const streamResp = await state.obs.client.call('GetStreamStatus', {});
    state.obs.streaming = streamResp.outputActive || false;
    const recordResp = await state.obs.client.call('GetRecordStatus', {});
    state.obs.recording = recordResp.outputActive || false;
  } catch (err) {
    // If those endpoints don't exist, fall back to parsing outputs
    try {
      const resp = await state.obs.client.call('GetOutputList');
      state.obs.streaming = false;
      state.obs.recording = false;
      (resp.outputs || []).forEach(out => {
        if (out.outputKind === 'rtmp_common' || out.outputKind === 'rtmp_rtmp' || out.outputKind === 'rtmp_custom') state.obs.streaming = out.outputActive;
        if (out.outputKind === 'obs_nimo' || out.outputKind === 'simple_file_output' || out.outputKind === 'qt_record') state.obs.recording = out.outputActive;
      });
    } catch (e2) { console.warn('Output status check failed:', e2); }
  }
}

async function switchScene(name) {
  if (!state.obs.connected || !state.obs.client) return;
  try {
    await state.obs.client.call('SetCurrentProgramScene', { sceneName: name });
  } catch (err) {
    console.error('Scene switch failed:', err);
    alert('Failed to switch scene: ' + err.message);
  }
}

async function toggleStream() {
  if (!state.obs.connected || !state.obs.client) return;
  try {
    if (state.obs.streaming) {
      await state.obs.client.call('StopStream', {});
    } else {
      await state.obs.client.call('StartStream', {});
    }
    await refreshObsOutputs();
    updateObsUI();
  } catch (err) { console.error('Stream toggle failed:', err); }
}

async function toggleRecord() {
  if (!state.obs.connected || !state.obs.client) return;
  try {
    if (state.obs.recording) {
      await state.obs.client.call('StopRecording', {});
    } else {
      await state.obs.client.call('StartRecording', {});
    }
    await refreshObsOutputs();
    updateObsUI();
  } catch (err) { console.error('Record toggle failed:', err); }
}

async function toggleAudioMute(name) {
  if (!state.obs.connected || !state.obs.client) return;
  try {
    const source = state.obs.audioSources.find(s => s.name === name);
    source.muted = !source.muted;
    await state.obs.client.call('SetInputMute', { inputName: name, inputMuted: source.muted });
    renderAudioSources();
  } catch (err) { console.error('Audio mute toggle failed:', err); }
}

function updateObsUI() {
  const streamBtn = $('[data-obs-action="start-stream"]');
  const stopStreamBtn = $('[data-obs-action="stop-stream"]');
  if (state.obs.streaming) {
    streamBtn.textContent = '■ Stop Stream';
    streamBtn.style.borderColor = '#4caf50';
    streamBtn.style.background = 'rgba(76,175,80,0.15)';
    stopStreamBtn.textContent = '▶ Start Stream';
    stopStreamBtn.style.borderColor = '#333';
    stopStreamBtn.style.background = 'var(--card)';
  } else {
    streamBtn.textContent = '▶ Stream';
    streamBtn.style.borderColor = '#4a90d9';
    streamBtn.style.background = 'var(--card)';
    stopStreamBtn.textContent = '■ Stop Stream';
    stopStreamBtn.style.borderColor = '#333';
    stopStreamBtn.style.background = 'var(--card)';
  }

  const recBtn = $('[data-obs-action="start-recording"]');
  const stopRecBtn = $('[data-obs-action="stop-recording"]');
  if (state.obs.recording) {
    recBtn.textContent = '■ Stop Record';
    recBtn.style.borderColor = '#4caf50';
    recBtn.style.background = 'rgba(76,175,80,0.15)';
    stopRecBtn.textContent = '⏺ Record';
    stopRecBtn.style.borderColor = '#333';
    stopRecBtn.style.background = 'var(--card)';
  } else {
    recBtn.textContent = '⏺ Record';
    recBtn.style.borderColor = '#e53935';
    recBtn.style.background = 'var(--card)';
    stopRecBtn.textContent = '■ Stop Record';
    stopRecBtn.style.borderColor = '#333';
    stopRecBtn.style.background = 'var(--card)';
  }
}

// ========================================
// OpenLP — HTTP API v2
// ========================================

async function openlpFetch(path, options = {}) {
  const url = `http://${state.openlp.host}:${state.openlp.port}${path}`;
  if (state.openlp.authToken) {
    if (!options.headers) options.headers = {};
    options.headers['Authorization'] = state.openlp.authToken;
  }
  const resp = await fetch(url, options);
  if (resp.status === 401 || resp.status === 403) {
    await openlpLogin();
    if (state.openlp.authToken) return openlpFetch(path, options);
  }
  return resp;
}

async function openlpLogin() {
  const { user, pass } = state.openlp;
  if (!user && !pass) return;
  try {
    const resp = await fetch(`http://${state.openlp.host}:${state.openlp.port}/api/v2/core/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: user, password: pass })
    });
    if (resp.ok) {
      const data = await resp.json();
      state.openlp.authToken = data.token;
    }
  } catch (err) { console.warn('OpenLP login failed:', err); }
}

async function checkOpenLPAuth() {
  try {
    const resp = await fetch(`http://${state.openlp.host}:${state.openlp.port}/api/v2/core/system`);
    const data = await resp.json();
    return data.login_required;
  } catch { return false; }
}

async function connectOpenLP() {
  const host = $('#openlp-host').value;
  const port = Number($('#openlp-port').value) || 4316;
  const user = $('#openlp-user').value;
  const pass = $('#openlp-pass').value;

  state.openlp.host = host;
  state.openlp.port = port;
  state.openlp.user = user;
  state.openlp.pass = pass;

  state.openlp.connecting = true;
  setOpenLPStatus('connecting');
  return refreshOpenLP();
}

async function disconnectOpenLP() {
  state.openlp.connecting = false;
  state.openlp.connected = false;
  if (state.openlp.pollingInterval) { clearInterval(state.openlp.pollingInterval); state.openlp.pollingInterval = null; }
  state.openlp.authToken = null;
  state.openlp.serviceItems = []; state.openlp.liveItems = {};
  setOpenLPStatus('');
  renderServiceList(); updateOpenLPUI();
}

async function refreshOpenLP() {
  try {
    state.openlp.connecting = true;
    setOpenLPStatus('connecting');

    const needsAuth = await checkOpenLPAuth();
    if (needsAuth && (state.openlp.user || state.openlp.pass)) {
      await openlpLogin();
    }

    const serviceResp = await openlpFetch('/api/v2/service/items');
    if (serviceResp.ok) state.openlp.serviceItems = await serviceResp.json();

    const liveResp = await openlpFetch('/api/v2/controller/live-items');
    if (liveResp.ok) state.openlp.liveItems = await liveResp.json();

    state.openlp.connected = true;
    setOpenLPStatus('connected');
    renderServiceList(); updateOpenLPUI();

    if (state.openlp.pollingInterval) clearInterval(state.openlp.pollingInterval);
    state.openlp.pollingInterval = setInterval(async () => {
      try { await refreshOpenLPState(); } catch { /* silent */ }
    }, 500);

  } catch (err) {
    console.error('OpenLP connect failed:', err);
    state.openlp.connected = false;
    setOpenLPStatus('error');
    alert('Failed to connect to OpenLP:\n' + err.message);
  } finally {
    state.openlp.connecting = false;
  }
}

async function refreshOpenLPState() {
  try {
    const liveResp = await openlpFetch('/api/v2/controller/live-items');
    if (liveResp.ok) {
      const newLive = await liveResp.json();
      if (JSON.stringify(newLive) !== JSON.stringify(state.openlp.liveItems)) {
        state.openlp.liveItems = newLive;
        updateOpenLPUI();
        if (newLive && Object.keys(newLive).length > 0) autoMapScene(newLive);
      }
    }

    const serviceResp = await openlpFetch('/api/v2/service/items');
    if (serviceResp.ok) {
      state.openlp.serviceItems = await serviceResp.json();
      renderServiceList();
    }
  } catch (err) { console.warn('OpenLP state refresh failed:', err); }
}

function openlpNextSlide() {
  return openlpFetch('/api/v2/controller/progress', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'next' })
  });
}

function openlpPrevSlide() {
  return openlpFetch('/api/v2/controller/progress', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'previous' })
  });
}

function openlpNextService() {
  return openlpFetch('/api/v2/service/progress', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'next' })
  });
}

function openlpPrevService() {
  return openlpFetch('/api/v2/service/progress', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'previous' })
  });
}

function openlpShowServiceItem(id) {
  return openlpFetch('/api/v2/service/show', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: id })
  });
}

function openlpShowSlide(index) {
  return openlpFetch('/api/v2/controller/show', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: index })
  });
}

function openlpDisplay(mode) {
  return openlpFetch('/api/v2/core/display', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ display: mode })
  });
}

// ===== Auto-mapping =====
function autoMapScene(liveData) {
  if (!liveData || !liveData.type) return;
  const type = (liveData.type || '').toLowerCase();

  for (const [category, sceneName] of Object.entries(state.mappings)) {
    if (sceneName && type.includes(category)) { switchObsScene(sceneName); return; }
  }

  const title = (liveData.title || '').toLowerCase();
  for (const mapping of state.mappings.keywords) {
    if (mapping.keyword && title.includes(mapping.keyword.toLowerCase())) {
      switchObsScene(mapping.scene); return;
    }
  }
}

function switchObsScene(name) {
  if (state.obs.connected && state.obs.client && name) switchScene(name);
}

// ========================================
// Rendering
// ========================================

function renderScenes() {
  const grid = $('#scene-grid');
  if (!state.obs.connected) {
    grid.innerHTML = '<div class="grid-empty">Click ⚙ Settings to connect to OBS first</div>';
    return;
  }
  if (state.obs.scenes.length === 0) {
    grid.innerHTML = '<div class="grid-empty">No scenes found in OBS — add some in OBS Studio first</div>';
    return;
  }

  grid.innerHTML = state.obs.scenes
    .sort((a, b) => (b.sceneIndex ?? 0) - (a.sceneIndex ?? 0))
    .map(s => {
    const isActive = s.sceneName === state.obs.currentScene;
    return `<button class="scene-btn${isActive ? ' active' : ''}" data-scene="${escapeHtml(s.sceneName)}">${escapeHtml(s.sceneName)}</button>`;
  }).join('');

  grid.querySelectorAll('.scene-btn').forEach(btn => {
    btn.addEventListener('click', () => switchScene(btn.dataset.scene));
  });
}

function renderAudioSources() {
  const grid = $('#audio-sources-grid');
  if (state.obs.audioSources.length === 0) {
    grid.innerHTML = '<div class="grid-empty">No audio inputs found</div>';
    return;
  }

  grid.innerHTML = state.obs.audioSources.map(s => {
    const muted = s.muted;
    return `<button class="ctrl-btn${muted ? ' muted' : ''}" data-audio="${escapeHtml(s.name)}">${muted ? '🔇' : '🔊'} ${escapeHtml(s.name)}</button>`;
  }).join('');

  grid.querySelectorAll('[data-audio]').forEach(btn => {
    btn.addEventListener('click', () => toggleAudioMute(btn.dataset.audio));
  });
}

function renderServiceList() {
  const list = $('#service-list');
  if (!state.openlp.connected) {
    list.innerHTML = '<p class="list-empty">Click ⚙ Settings to connect to OpenLP first</p>';
    return;
  }
  if (state.openlp.serviceItems.length === 0) {
    list.innerHTML = '<p class="list-empty">No service items loaded in OpenLP</p>';
    return;
  }

  list.innerHTML = state.openlp.serviceItems.map(item => {
    const isActive = item.selected;
    return `<div class="service-item${isActive ? ' active' : ''}" data-svc-id="${escapeHtml(item.id)}">
      <div>
        <div class="svc-title">${escapeHtml(item.title || '(Untitled)')}</div>
        <div class="svc-meta">${escapeHtml(item.plugin || '')}${item.ccli_number ? ' — CCLI: ' + escapeHtml(item.ccli_number) : ''}</div>
      </div>
    </div>`;
  }).join('');

  list.querySelectorAll('.service-item').forEach(el => {
    el.addEventListener('click', () => openlpShowServiceItem(el.dataset.svcId));
  });
}

function updateOpenLPUI() {
  const live = state.openlp.liveItems;
  $('#current-service-title').textContent = live.title || 'No service loaded';

  if (live.slides && live.slides.length > 0) {
    const slide = live.slides.find(s => s.selected) || live.slides[0];
    if (slide) {
      const idx = live.slides.indexOf(slide) + 1;
      $('#current-slide-label').textContent = `Slide ${idx} of ${live.slides.length}`;
    }
  } else {
    $('#current-slide-label').textContent = '—';
  }
  renderServiceList();
}

// ===== Settings: mapping dropdowns =====
function populateMappingDropdowns() {
  const scenes = state.obs.scenes.map(s => s.name);

  $$('.mapping-select').forEach(sel => {
    const savedVal = sel.value;
    sel.innerHTML = '<option value="">— no scene —</option>';
    scenes.forEach(s => {
      const opt = document.createElement('option');
      opt.value = s; opt.textContent = s;
      sel.appendChild(opt);
    });
    sel.value = savedVal;
  });
}

function renderKeywordMappings() {
  const container = $('#keyword-mappings');
  const scenes = state.obs.scenes.map(s => s.name);

  if (state.mappings.keywords.length === 0) {
    container.innerHTML = '<p class="list-empty">No keyword mappings yet. Add one below.</p>';
    return;
  }

  container.innerHTML = state.mappings.keywords.map((m, i) => {
    const options = scenes.map(s =>
      `<option value="${escapeHtml(s)}"${s === m.scene ? ' selected' : ''}>${escapeHtml(s)}</option>`
    ).join('');
    return `<div class="mapping-row">
      <span>"${escapeHtml(m.keyword)}"</span>
      <select data-kw-index="${i}">${options}</select>
      <button class="map-remove" data-kw-remove="${i}" title="Remove">×</button>
    </div>`;
  }).join('');

  container.querySelectorAll('[data-kw-remove]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.mappings.keywords.splice(parseInt(btn.dataset.kwRemove), 1);
      renderKeywordMappings();
    });
  });

  container.querySelectorAll('select[data-kw-index]').forEach(sel => {
    sel.addEventListener('change', () => {
      const idx = parseInt(sel.dataset.kwIndex);
      if (state.mappings.keywords[idx]) state.mappings.keywords[idx].scene = sel.value;
    });
  });
}

// ===== Event bindings =====

$('#btn-connect-obs').addEventListener('click', connectObs);
$('#btn-disconnect-obs').addEventListener('click', disconnectObs);

$$('[data-obs-action]').forEach(btn => {
  btn.addEventListener('click', async () => {
    switch (btn.dataset.obsAction) {
      case 'start-stream': case 'stop-stream': await toggleStream(); break;
      case 'start-recording': case 'stop-recording': await toggleRecord(); break;
    }
  });
});

$('#btn-connect-openlp').addEventListener('click', connectOpenLP);
$('#btn-disconnect-openlp').addEventListener('click', disconnectOpenLP);

$('#btn-slide-next').addEventListener('click', openlpNextSlide);
$('#btn-slide-previous').addEventListener('click', openlpPrevSlide);
$('#btn-service-next').addEventListener('click', openlpNextService);
$('#btn-service-previous').addEventListener('click', openlpPrevService);
$('#btn-display-show').addEventListener('click', () => openlpDisplay('show'));
$('#btn-display-blank').addEventListener('click', () => openlpDisplay('blank'));
$('#btn-display-hide').addEventListener('click', () => openlpDisplay('hide'));

// Save settings to SERVER (not localStorage)
$('#btn-save-settings').addEventListener('click', async () => {
  // Read current mapping values from form
  state.mappings.song = $('[data-mapping-id="song"]').value;
  state.mappings.scripture = $('[data-mapping-id="scripture"]').value;
  state.mappings.message = $('[data-mapping-id="message"]').value;
  state.mappings.prayer = $('[data-mapping-id="prayer"]').value;

  const config = {
    obsHost: $('#obs-host').value,
    obsPort: $('#obs-port').value,
    obsPassword: $('#obs-password').value,
    openlpHost: $('#openlp-host').value,
    openlpPort: $('#openlp-port').value,
    openlpUser: $('#openlp-user').value,
    openlpPass: $('#openlp-pass').value,
    mapping_song: state.mappings.song,
    mapping_scripture: state.mappings.scripture,
    mapping_message: state.mappings.message,
    mapping_prayer: state.mappings.prayer,
    map_keywords: state.mappings.keywords
  };

  const result = await saveConfigToServer(config);
  if (result && result.ok) {
    alert('Settings saved!');
  } else {
    alert('Failed to save settings.');
  }
});

$('#btn-add-mapping').addEventListener('click', () => {
  const input = $('#map-keyword');
  const keyword = input.value.trim();
  if (!keyword) { alert('Enter a keyword to search for.'); return; }
  if (state.mappings.keywords.some(m => m.keyword.toLowerCase() === keyword.toLowerCase())) {
    alert('That keyword already has a mapping.'); return;
  }
  state.mappings.keywords.push({ keyword, scene: '' });
  input.value = '';
  renderKeywordMappings();
});

// Sync mapping dropdowns back to state and save on change
const syncMappings = async () => {
  state.mappings.song = $('[data-mapping-id="song"]').value;
  state.mappings.scripture = $('[data-mapping-id="scripture"]').value;
  state.mappings.message = $('[data-mapping-id="message"]').value;
  state.mappings.prayer = $('[data-mapping-id="prayer"]').value;

  await saveConfigToServer({
    mapping_song: state.mappings.song,
    mapping_scripture: state.mappings.scripture,
    mapping_message: state.mappings.message,
    mapping_prayer: state.mappings.prayer,
    map_keywords: state.mappings.keywords
  });
};
$$('.mapping-select').forEach(sel => sel.addEventListener('change', syncMappings));

// ===== OBS event listeners =====
function setupObsEventListeners() {
  if (!state.obs.client) return;

  state.obs.client.removeAllListeners?.();

  state.obs.client.on('CurrentProgramSceneChanged', (data) => {
    state.obs.currentScene = data.sceneName;
    renderScenes();
  });

  state.obs.client.on('SceneListChanged', () => {
    refreshObsScenes().then(() => { renderScenes(); populateMappingDropdowns(); renderKeywordMappings(); });
  });

  state.obs.client.on('OutputStarted', () => { refreshObsOutputs(); updateObsUI(); });

  state.obs.client.on('OutputStopped', () => { refreshObsOutputs(); updateObsUI(); });
}

// ===== Auto-connect from server config =====
async function autoConnectFromConfig() {
  const config = await fetchConfig();
  if (!config) {
    console.warn('Could not load config from server.');
    return;
  }

  // Store the server IP for use as default host
  state.serverIp = config.serverIp || '127.0.0.1';

  // Populate form fields from config
  $('#obs-host').value = config.obsHost || state.serverIp;
  $('#obs-port').value = config.obsPort || 4455;
  $('#obs-password').value = config.obsPassword || '';

  $('#openlp-host').value = config.openlpHost || state.serverIp;
  $('#openlp-port').value = config.openlpPort || 4316;
  $('#openlp-user').value = config.openlpUser || '';
  $('#openlp-pass').value = config.openlpPass || '';

  // Restore mapping selections
  state.mappings.song = config.mapping_song || '';
  state.mappings.scripture = config.mapping_scripture || '';
  state.mappings.message = config.mapping_message || '';
  state.mappings.prayer = config.mapping_prayer || '';
  state.mappings.keywords = config.map_keywords || [];

  $('[data-mapping-id="song"]').value = state.mappings.song;
  $('[data-mapping-id="scripture"]').value = state.mappings.scripture;
  $('[data-mapping-id="message"]').value = state.mappings.message;
  $('[data-mapping-id="prayer"]').value = state.mappings.prayer;

  renderKeywordMappings();

  // Auto-connect to OBS if config has values
  if (config.obsHost) {
    connectObs();
  }

  // Auto-connect to OpenLP if config has values
  if (config.openlpHost) {
    connectOpenLP();
  }

  state.configLoaded = true;
  console.log('Config loaded from server, auto-connect initiated.');
}

// ===== Helpers =====
function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// ===== Init =====
function init() {
  // Auto-connect immediately (don't wait for IP detection)
  autoConnectFromConfig();

  // Detect LAN IP for QR code display (non-blocking, 2s timeout)
  getLocalIP().then(ip => {
    state.localIP = ip;
  });

  // Watch for OBS connection changes to refresh dropdowns and UI
  const watcher = setInterval(() => {
    if (state.obs.connected && state.obs.scenes.length > 0) {
      populateMappingDropdowns();
      renderKeywordMappings();
      renderScenes();
      clearInterval(watcher);
    }
  }, 1000);
}


function generateQRCode(url) {
  try {
    // qrcode-generator creates a QR code
    var qr = qrcode(0, 'M');  // Auto-detect type, Medium error correction
    qr.addData(url);
    qr.make();
    
    // Create SVG QR code
    var svg = qr.createSvgTag({ moduleCount: qr.getModuleCount(), quietZone: 2 });
    
    document.getElementById('qr-canvas').insertAdjacentHTML('afterend', svg);
    document.getElementById('qr-canvas').style.display = 'none';
    
    document.getElementById('qr-url').textContent = url;
  } catch (err) {
    console.error('QR generation failed:', err);
    document.getElementById('qr-url').textContent = 'QR generation failed';
  }
}

function getLocalIP() {
  // Use WebRTC to get local IP (with timeout so it doesn't block the page)
  return new Promise((resolve) => {
    let done = false;
    const timer = setTimeout(() => { done = true; resolve('http://127.0.0.1:8080'); }, 2000);

    try {
      const pc = new RTCPeerConnection({ iceServers: [] });
      pc.createDataChannel('');
      pc.createOffer().then(offer => pc.setLocalDescription(offer));
      pc.onicecandidate = (event) => {
        if (event.candidate) return;
        clearTimeout(timer);
        if (done) return;
        done = true;
        pc.close();
        const ip = pc.localDescription.sdp.match(/candidate:.* udp.* (.+)/);
        resolve(ip ? 'http://' + ip[1] + ':8080' : 'http://127.0.0.1:8080');
      };
    } catch {
      clearTimeout(timer);
      resolve('http://127.0.0.1:8080');
    }
  });
}

init();

// Clean up on page close
window.addEventListener('beforeunload', () => {
  if (state.obs.client) { try { state.obs.client.removeAllListeners?.(); } catch {} }
  if (state.openlp.pollingInterval) { clearInterval(state.openlp.pollingInterval); }
});

