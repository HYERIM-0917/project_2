export const defaultState = {
  input: '',
  reportType: 'one-page',
  period: '30d',
  sources: ['public', 'research', 'news'],
  generated: false,
  openaiKey: '',
  geminiKey: '',
  apiStatus: 'idle',
  apiError: '',
  loading: false,
  apiResults: { openai: null, gemini: null },
  template: { fileName: '', status: 'idle', fileType: '', markdown: '', structure: null, error: '' },
};

export function createStore(initialState = defaultState) {
  let state = { ...initialState };
  const listeners = new Set();
  return {
    getState: () => state,
    setState: (patch, { notify = true } = {}) => {
      state = { ...state, ...patch };
      if (notify) listeners.forEach((listener) => listener(state));
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
