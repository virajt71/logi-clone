# Labeled passive capture of TwinDesk traffic on Machine A. MUST run in an ELEVATED PowerShell.
# Usage: .\capture-win.ps1 -Label idle-discovery [-Peer 192.168.50.19] [-Seconds 0]
#   -Seconds 0 = run until you press Enter (do the action in the meantime).
param(
  [Parameter(Mandatory)][string]$Label,
  [string]$Peer = '192.168.50.19',
  [int]$Seconds = 0
)
$ErrorActionPreference = 'Stop'
$out = Join-Path (Split-Path $PSScriptRoot) 'captures'
New-Item -ItemType Directory -Force $out | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$etl = Join-Path $out "win-$Label-$stamp.etl"
$pcap = [IO.Path]::ChangeExtension($etl, 'pcapng')
pktmon stop 2>$null | Out-Null
pktmon filter remove | Out-Null
pktmon filter add td-peer -i $Peer | Out-Null          # all traffic to/from the peer
pktmon filter add td-disc -t UDP -p 47801 | Out-Null   # discovery from anyone on the LAN
pktmon start --capture --pkt-size 0 --file-name $etl | Out-Null
"[$(Get-Date -Format o)] capture START label=$Label peer=$Peer -> do the action now"
if ($Seconds -gt 0) { Start-Sleep $Seconds } else { Read-Host 'Press Enter to stop' | Out-Null }
"[$(Get-Date -Format o)] capture STOP"
pktmon stop | Out-Null
pktmon etl2pcap $etl -o $pcap | Out-Null
"wrote $pcap"
