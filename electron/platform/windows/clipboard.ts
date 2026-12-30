/**
 * The Windows clipboard. A PowerShell watcher says when it changes, which files it holds and whether its
 * program asked for it to be left alone; text and pictures are read and written by Electron. NOT TRIED on a
 * real Windows computer yet.
 */
import { execFile, spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { clipboard, nativeImage } from 'electron';
import type { Clip, Clipboard } from '../../share/clipboard';
import { supervise } from '../../supervise';

const WATCH = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Windows.Forms
Add-Type -Namespace Share -Name Native -MemberDefinition '[DllImport("user32.dll")] public static extern uint GetClipboardSequenceNumber();'
$last = [Share.Native]::GetClipboardSequenceNumber()
while ($true) {
  Start-Sleep -Milliseconds 400
  $now = [Share.Native]::GetClipboardSequenceNumber()
  if ($now -eq $last) { continue }
  $last = $now
  $data = [System.Windows.Forms.Clipboard]::GetDataObject()
  if (-not $data) { continue }
  $formats = $data.GetFormats($false)
  $secret = $formats -contains 'ExcludeClipboardContentFromMonitorProcessing'
  if ($formats -contains 'CanIncludeInClipboardHistory') {
    $flag = $data.GetData('CanIncludeInClipboardHistory')
    if ($flag -and $flag.ReadByte() -eq 0) { $secret = $true }
  }
  $files = @()
  if (-not $secret -and [System.Windows.Forms.Clipboard]::ContainsFileDropList()) { $files = @([System.Windows.Forms.Clipboard]::GetFileDropList()) }
  [Console]::Out.WriteLine((ConvertTo-Json -Compress @{ secret = $secret; files = $files }))
}
`;

const encoded = (script: string) => ['-NoProfile', '-NonInteractive', '-STA', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')];

export class WindowsClipboard implements Clipboard {
  constructor(private readonly onMissing: (what: string) => void = () => {}) {}

  async problem(): Promise<string | null> {
    return null;
  }

  watch(onCopy: (clip: Clip | null) => void): () => void {
    const watcher = supervise(() => {
      const child = spawn('powershell.exe', encoded(WATCH), { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
      createInterface({ input: child.stdout }).on('line', (line) => {
        let found: { secret?: boolean; files?: string[] };
        try {
          found = JSON.parse(line) as typeof found;
        } catch {
          return;
        }
        if (found.secret) return onCopy(null);
        if (found.files?.length) return onCopy({ kind: 'files', paths: found.files });
        const text = clipboard.readText();
        if (text) return onCopy({ kind: 'text', text });
        const image = clipboard.readImage();
        if (!image.isEmpty()) onCopy({ kind: 'image', png: image.toPNG() });
      });
      return child;
    }, { onMissing: () => this.onMissing('PowerShell was not found, so what you copy is not shared.') });
    return () => watcher.stop();
  }

  write(clip: Clip): Promise<void> {
    if (clip.kind === 'text') return Promise.resolve(clipboard.writeText(clip.text));
    if (clip.kind === 'image') return Promise.resolve(clipboard.writeImage(nativeImage.createFromBuffer(clip.png)));
    const list = clip.paths.map((p) => `'${p.replace(/['‘’‚‛]/g, '$&$&')}'`).join(',');
    return new Promise((resolve, reject) => execFile('powershell.exe', encoded(`Set-Clipboard -LiteralPath @(${list})`),
      { windowsHide: true, timeout: 30_000 }, (error) => (error ? reject(new Error('the clipboard did not take it')) : resolve())));
  }
}
