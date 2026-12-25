/** Original generic line icons; actions without one show their initial. */
const PATHS: Record<string, string> = {
  'Play/Pause': 'M8 5v14l11-7Z',
  'New Note': 'M5 4h14v16H5zM8 9h8M8 13h8M8 17h4',
  'Explore AI': 'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z',
  'Lock Workstation': 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  'Logi Options+': 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  Screenshot: 'M4 8h4l2-3h4l2 3h4v11H4zM12 10a3.5 3.5 0 1 0 .1 0',
  Emoji: 'M12 3a9 9 0 1 0 .1 0M8.5 14c2 3 5 3 7 0M9 9v1M15 9v1',
  'File Manager': 'M3 6h6l2 2h10v11H3z',
  Folder: 'M3 6h6l2 2h10v11H3z'
};

export function ActionIcon({ name }: { name: string }) {
  const d = PATHS[name];
  return d ? (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  ) : <span aria-hidden="true">{name[0]}</span>;
}
