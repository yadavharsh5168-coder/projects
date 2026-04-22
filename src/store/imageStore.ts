// Tiny shared store for the image being processed across /upload → /result.
type State = { originalDataUrl: string | null; processedUrl: string | null };
const state: State = { originalDataUrl: null, processedUrl: null };
export const imageStore = {
  set(s: Partial<State>) { Object.assign(state, s); },
  get() { return { ...state }; },
  clear() { state.originalDataUrl = null; state.processedUrl = null; },
};
