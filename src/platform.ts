/** For the few words that differ between the systems. */
export const isWindows = typeof navigator !== 'undefined' && navigator.userAgent.includes('Windows');
export const isMac = typeof navigator !== 'undefined' && navigator.userAgent.includes('Macintosh');
