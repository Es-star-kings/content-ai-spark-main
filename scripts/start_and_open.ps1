<#
Start the dev server and open the app in the default browser.

Prereqs: Node.js + npm installed. Run `npm install` once before running this.

Usage:
  pwsh scripts\start_and_open.ps1

This script will:
- check for `node` and `npm`
- run `npm install` if `node_modules` missing
- run `npm run dev` in a background process and open http://localhost:5173

If your Vite server uses a different port, update `$url` below.
#>

Param()
Set-StrictMode -Version Latest

function Ensure-Node() {
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Write-Error "Node.js not found on PATH. Install Node.js to run the dev server."; exit 1 }
}

Ensure-Node

$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Push-Location $repoRoot

if (-not (Test-Path "node_modules")) {
  Write-Output "Installing dependencies (npm install)..."
  npm install
}

Write-Output "Starting dev server (npm run dev)..."
# Start dev server in new window
Start-Process -FilePath npm -ArgumentList 'run','dev'

Start-Sleep -Seconds 2
$url = 'http://localhost:5173'
Write-Output "Opening $url in default browser"
Start-Process $url

Pop-Location
