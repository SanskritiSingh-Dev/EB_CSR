export const STATE_OPTIONS = [
  { code: 'KA', name: 'Karnataka' },
  { code: 'AP', name: 'Andhra Pradesh' },
  { code: 'MH', name: 'Maharashtra' },
];

const STATE_CODE_MAP = STATE_OPTIONS.reduce((map, opt) => {
  map[opt.name] = opt.code;
  return map;
}, {});

/* Full state name -> short code (e.g. "Karnataka" -> "KA").
   Unknown / already-coded values are returned unchanged. */
export const stateToCode = (state) => {
  if (!state) return '';
  return STATE_CODE_MAP[state] || state;
};
