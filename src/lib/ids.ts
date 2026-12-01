export const uid = (prefix = '') =>
  prefix + (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/-/g, '').slice(0, 12)

export const refFor = (n: number) => `WP-${String(n).padStart(5, '0')}`
