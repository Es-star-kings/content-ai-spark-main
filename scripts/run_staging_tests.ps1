<#
Run staging DB hardening migration and GENERATED_CONTENT tests.

Prereqs (run locally):
- `psql` CLI installed and on PATH (or use Supabase CLI to apply migrations).
- `.env` present in repo root with `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
- `DATABASE_URL` environment variable or prompt with the Postgres connection string (prefer a staging DB).

This script will:
- apply the hardening migration SQL if not already applied (using `psql` and the provided DATABASE_URL)
- create three test users (free/pro/agency) via the Admin Auth endpoint
- sign them in to obtain access tokens
- run the GENERATED_CONTENT tests (INSERT/UPDATE) and print raw responses

USAGE:
# In PowerShell (run as your local user):
#  $env:DATABASE_URL = 'postgres://...'
#  pwsh scripts\run_staging_tests.ps1

CAUTION: This script runs against the DB you provide. Do NOT point it at production.
#>

Param()
Set-StrictMode -Version Latest

function Read-EnvFile($path) {
  if (-Not (Test-Path $path)) { return @{} }
  $pairs = @{}
  Get-Content $path | ForEach-Object {
    if ($_ -match '^\s*([^#=]+)=\s*(.*)') { $pairs[$matches[1].Trim()] = $matches[2].Trim() }
  }
  return $pairs
}

$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$envFile = Join-Path $repoRoot '.env'
$envPairs = Read-EnvFile $envFile

$SUPABASE_URL = $envPairs['SUPABASE_URL']
$SERVICE_KEY = $envPairs['SUPABASE_SERVICE_ROLE_KEY']

if (-not $SUPABASE_URL -or -not $SERVICE_KEY) {
  Write-Error "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env"
  exit 1
}

if (-not $env:DATABASE_URL) {
  $db = Read-Host "Enter staging DATABASE_URL (postgres://...)"
  if (-not $db) { Write-Error "DATABASE_URL required"; exit 1 }
  $env:DATABASE_URL = $db
}

function Apply-MigrationIfMissing($migrationFile) {
  Write-Output "Applying migration file: $migrationFile"
  if (-not (Test-Path $migrationFile)) { Write-Error "Migration file not found: $migrationFile"; return $false }
  $cmd = "psql '$($env:DATABASE_URL)' -v ON_ERROR_STOP=1 -f '$migrationFile'"
  Write-Output "Running: $cmd"
  $proc = Start-Process -FilePath psql -ArgumentList @($env:DATABASE_URL,'-v','ON_ERROR_STOP=1','-f',$migrationFile) -NoNewWindow -Wait -PassThru -ErrorAction SilentlyContinue
  if ($proc.ExitCode -ne 0) { Write-Error "psql failed with exit code $($proc.ExitCode)"; return $false }
  return $true
}

# Apply hardening migration
$migrationPath = Join-Path $repoRoot 'supabase\migrations\20260905000000_database_entitlement_rls_hardening.sql'
if (-not (Get-Command psql -ErrorAction SilentlyContinue)) {
  Write-Warning "psql not found on PATH. Please install PostgreSQL client (psql) or apply the migration using the Supabase SQL editor. Exiting."; exit 2
}

$applied = Apply-MigrationIfMissing $migrationPath
if (-not $applied) { Write-Error "Failed to apply migration"; exit 1 }

# Create test users via Admin endpoint
function Create-User($email,$password) {
  $body = @{email=$email; password=$password} | ConvertTo-Json
  $hdr = @{apikey=$SERVICE_KEY; Authorization = "Bearer $SERVICE_KEY"; 'Content-Type'='application/json'}
  try {
    $r = Invoke-RestMethod -Uri "$SUPABASE_URL/auth/v1/admin/users" -Method Post -Headers $hdr -Body $body -ErrorAction Stop
    return $r
  } catch { Write-Warning "Create user failed: $_"; return $null }
}

function SignIn($email,$password) {
  $hdr = @{apikey=$SERVICE_KEY; 'Content-Type'='application/x-www-form-urlencoded'}
  $form = @{grant_type='password'; email=$email; password=$password}
  try { $r = Invoke-RestMethod -Uri "$SUPABASE_URL/auth/v1/token" -Method Post -Body $form -Headers $hdr -ErrorAction Stop; return $r } catch { Write-Warning "SignIn failed: $_"; return $null }
}

$users = @(
  @{tag='free'; email='localtest+free@example.com'; pwd='Password123!'},
  @{tag='pro'; email='localtest+pro@example.com'; pwd='Password123!'},
  @{tag='agency'; email='localtest+agency@example.com'; pwd='Password123!'}
)

$tokens = @{}
foreach ($u in $users) {
  Write-Output "Creating user $($u.email)"
  Create-User $u.email $u.pwd | Out-Null
  Start-Sleep -Seconds 1
  Write-Output "Signing in $($u.email)"
  $tok = SignIn $u.email $u.pwd
  if ($tok -and $tok.access_token) { $tokens[$u.tag] = $tok.access_token } else { Write-Warning "No access token for $($u.email)" }
}

if (-not $tokens['free']) { Write-Warning "Free user token missing — GENERATED_CONTENT tests may be limited" }

function Test-InsertGeneratedContent($token,$payload) {
  $hdr = @{ Authorization = "Bearer $token"; apikey = $SERVICE_KEY; 'Content-Type'='application/json' }
  try { $r = Invoke-RestMethod -Uri "$SUPABASE_URL/rest/v1/generated_content" -Method Post -Headers $hdr -Body ($payload | ConvertTo-Json) -ErrorAction Stop; return @{ok=$true; resp=$r} } catch { return @{ok=$false; error=$_} }
}

Write-Output "\n=== GENERATED_CONTENT TESTS ==="

$freeToken = $tokens['free']
$proToken = $tokens['pro']
$agencyToken = $tokens['agency']

# A: Free draft INSERT succeeds
$payloadA = @{ id = [guid]::NewGuid().ToString(); user_id = $null; generator_type='test'; inputs = @{}; output = @{} }
$rA = Test-InsertGeneratedContent $freeToken $payloadA
Write-Output "A (Free draft INSERT) => $($rA | ConvertTo-Json -Depth 5)"

# B: Free INSERT with scheduled_for fails
$payloadB = @{ id = [guid]::NewGuid().ToString(); user_id = $null; generator_type='test'; inputs=@{}; output=@{}; scheduled_for=(Get-Date).AddDays(1).ToString('o') }
$rB = Test-InsertGeneratedContent $freeToken $payloadB
Write-Output "B (Free scheduled_for INSERT) => $($rB | ConvertTo-Json -Depth 5)"

# C: Free INSERT status = scheduled fails
$payloadC = @{ id = [guid]::NewGuid().ToString(); user_id = $null; generator_type='test'; inputs=@{}; output=@{}; status='scheduled' }
$rC = Test-InsertGeneratedContent $freeToken $payloadC
Write-Output "C (Free status='scheduled' INSERT) => $($rC | ConvertTo-Json -Depth 5)"

# D: Pro scheduled INSERT succeeds
$payloadD = @{ id = [guid]::NewGuid().ToString(); user_id = $null; generator_type='test'; inputs=@{}; output=@{}; scheduled_for=(Get-Date).AddDays(1).ToString('o'); status='scheduled' }
$rD = Test-InsertGeneratedContent $proToken $payloadD
Write-Output "D (Pro scheduled INSERT) => $($rD | ConvertTo-Json -Depth 5)"

# E: Agency scheduled INSERT succeeds
$payloadE = @{ id = [guid]::NewGuid().ToString(); user_id = $null; generator_type='test'; inputs=@{}; output=@{}; scheduled_for=(Get-Date).AddDays(1).ToString('o'); status='scheduled' }
$rE = Test-InsertGeneratedContent $agencyToken $payloadE
Write-Output "E (Agency scheduled INSERT) => $($rE | ConvertTo-Json -Depth 5)"

Write-Output "\nFinished GENERATED_CONTENT tests. Review responses above for pass/fail."

exit 0
