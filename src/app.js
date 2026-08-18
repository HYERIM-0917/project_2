import { createStore, defaultState } from './state.js';
import { renderShell, renderWorkspace } from './components.js';

const root = document.querySelector('#app');
const sessionKeys = { openai: 'briefly.openai.apiKey', gemini: 'briefly.gemini.apiKey' };
function readSessionKeys() {
  try { return { openaiKey: sessionStorage.getItem(sessionKeys.openai) || '', geminiKey: sessionStorage.getItem(sessionKeys.gemini) || '' }; }
  catch { return { openaiKey: '', geminiKey: '' }; }
}
const store = createStore({ ...defaultState, ...readSessionKeys() });
renderShell(root);
const workspace = root.querySelector('#workspace');
let rendering = false;
function persistKeys(state) {
  try {
    if (state.openaiKey) sessionStorage.setItem(sessionKeys.openai, state.openaiKey); else sessionStorage.removeItem(sessionKeys.openai);
    if (state.geminiKey) sessionStorage.setItem(sessionKeys.gemini, state.geminiKey); else sessionStorage.removeItem(sessionKeys.gemini);
  } catch { /* Memory-only fallback when storage is blocked. */ }
}
function render(state) {
  if (rendering) return;
  rendering = true;
  renderWorkspace(workspace, state, {
    getState: () => store.getState(),
    patch: (patch, options = {}) => store.setState(patch, options),
    saveSession: () => { persistKeys(store.getState()); store.setState({ apiStatus: 'saved', apiError: '' }); },
    clearSession: () => { try { sessionStorage.removeItem(sessionKeys.openai); sessionStorage.removeItem(sessionKeys.gemini); } catch { /* no-op */ } store.setState({ openaiKey: '', geminiKey: '', apiStatus: 'cleared', apiError: '' }); },
  });
  rendering = false;
}
store.subscribe(render);
render(store.getState());
