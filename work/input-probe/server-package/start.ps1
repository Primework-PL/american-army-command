# Starts the AAO285 dedicated server with the settings from server.env (see README.md). Windows PowerShell.
# Usage: .\start.ps1 [server.env]
param([string]$EnvFile = "server.env")
Set-Location -Path $PSScriptRoot
if (-not (Test-Path $EnvFile)) { Write-Host "No $EnvFile: copy server.env.example to server.env and fill it in (README.md)"; exit 1 }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Write-Host "Node.js is not installed: https://nodejs.org (22 or newer)"; exit 1 }
$cfg = @{}
Get-Content $EnvFile | ForEach-Object {
  $line = $_.Trim()
  if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) { $k, $v = $line.Split("=", 2); $cfg[$k.Trim()] = $v.Trim() }
}
function Get-Setting($k, $d) { if ($cfg.ContainsKey($k) -and $cfg[$k] -ne "") { $cfg[$k] } else { $d } }
$root = Get-Setting "AAC_GAME_ROOT" ".\game"
if (-not (Test-Path (Join-Path $root "startup.wasm"))) { Write-Host "Game files missing in $root : run  python get-game-files.py  first"; exit 1 }
$env:AAC_GAME_ROOT = $root
$env:AAC_SERVER_KEY = Get-Setting "AAC_SERVER_KEY" ""
$env:AAC_ADMIN_PASSWORD = Get-Setting "AAC_ADMIN_PASSWORD" ""
& node --stack-size=48000 engine\aa-server.mjs --root $root --relay (Get-Setting "RELAY" "wss://play.aao285.gg/net") `
  --map (Get-Setting "MAP" "Bridge") --game (Get-Setting "GAME" "AGP_Gameplay.AGP_GameTeamObjective") `
  --name (Get-Setting "SERVER_NAME" "AAO285 community server") --options (Get-Setting "OPTIONS" "") --tickrate (Get-Setting "TICKRATE" "64")
