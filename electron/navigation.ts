/**
 * The windows show only the app's own page. A development server may stand in for the built files, but
 * only one on this computer, so that the environment cannot point the pages, and their bridges, elsewhere.
 */
import type { WebContents } from 'electron';

export function devServerUrl(value = process.env.VITE_DEV_SERVER_URL): string | undefined {
  try {
    const { protocol, hostname } = new URL(value ?? '');
    return protocol === 'http:' && (hostname === 'localhost' || hostname === '127.0.0.1') ? value : undefined;
  } catch {
    return undefined;
  }
}

/** Reloading stays possible; going anywhere else, or opening another window, does not. */
export function lockNavigation(contents: WebContents): void {
  contents.on('will-navigate', (event, url) => { if (url !== contents.getURL()) event.preventDefault(); });
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
}
