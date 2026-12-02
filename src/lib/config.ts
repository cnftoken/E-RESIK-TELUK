export const RATE_LIMIT = {
  login: { max: 5, windowMs: 15 * 60 * 1000 },
  register: { max: 3, windowMs: 15 * 60 * 1000 },
  resetPassword: { max: 3, windowMs: 60 * 60 * 1000 },
  export: { max: 1, windowMs: 15 * 60 * 1000 },
  downloadKuitansi: { max: 20, windowMs: 60 * 60 * 1000 },
} as const;
