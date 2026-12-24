<#
.SYNOPSIS
    Builds the FluxSlate Windows NSIS installer and optionally signs it with signtool.

.DESCRIPTION
    Wraps `npm run tauri build` (NSIS bundle only), locates the produced .exe
    deterministically, and — only when -Thumbprint is supplied — signs it with
    signtool using SHA-256 file and timestamp digests.

    With no -Thumbprint, the installer is explicitly reported as unsigned.
    Supplying a thumbprint requires successful signing and signature verification.

.PARAMETER Thumbprint
    Certificate SHA-1 thumbprint (from the local certificate store) to sign with.
    Omit to build unsigned (no-op signing).

.PARAMETER TimestampUrl
    RFC 3161 timestamp server URL. Defaults to DigiCert's public server.

.PARAMETER DryRun
    Print the build and (if applicable) signtool commands without running them.
    No build, no sign. Used to validate command construction.

.EXAMPLE
    ./scripts/build-installer.ps1
    Builds the installer, skips signing (no thumbprint given).

.EXAMPLE
    ./scripts/build-installer.ps1 -Thumbprint 0123ABCD...
    Builds and signs the installer.

.EXAMPLE
    ./scripts/build-installer.ps1 -Thumbprint 0123ABCD... -DryRun
    Prints the build + sign commands without executing anything.
#>
[CmdletBinding()]
param(
    [string]$Thumbprint,
    [string]$TimestampUrl = 'http://timestamp.digicert.com',
    [switch]$DryRun
)

$ErrorActionPreference = 'Stop'

$RepoRoot = Split-Path -Parent $PSScriptRoot
$AppDir = Join-Path $RepoRoot 'app'
$BundleRoot = Join-Path $AppDir 'src-tauri\target'

function Find-NsisInstaller {
    if (-not (Test-Path $BundleRoot)) {
        return @()
    }
    Get-ChildItem -Path $BundleRoot -Recurse -Filter '*.exe' -ErrorAction SilentlyContinue |
        Where-Object { $_.FullName -match '\\bundle\\nsis\\' }
}

$npmArgs = @('run', 'tauri', 'build', '--', '--bundles', 'nsis')
$buildCommandDisplay = "npm $($npmArgs -join ' ')"

Write-Host "Repo root : $RepoRoot"
Write-Host "App dir   : $AppDir"
Write-Host "Build cmd : $buildCommandDisplay (cwd: $AppDir)"

if ($DryRun) {
    Write-Host "[dry-run] Would run: $buildCommandDisplay"
} else {
    $buildStartUtc = (Get-Date).ToUniversalTime()
    Push-Location $AppDir
    try {
        & npm @npmArgs
        if ($LASTEXITCODE -ne 0) {
            throw "tauri build failed with exit code $LASTEXITCODE"
        }
    } finally {
        Pop-Location
    }
}

# --- Locate the installer deterministically ---------------------------------
$installer = $null
if (-not $DryRun) {
    $candidates = @(Find-NsisInstaller | Where-Object { $_.LastWriteTimeUtc -ge $buildStartUtc })
    if ($candidates.Count -eq 0) {
        throw "No NSIS installer produced by this build was found under $BundleRoot\**\bundle\nsis\*.exe (build started $buildStartUtc UTC)."
    } elseif ($candidates.Count -gt 1) {
        throw "Multiple NSIS installers produced by this build were found under $BundleRoot\**\bundle\nsis\*.exe — cannot select unambiguously: $($candidates.FullName -join ', ')"
    }
    $installer = $candidates[0]
    Write-Host "Installer : $($installer.FullName)"
} else {
    Write-Host "[dry-run] Would search: $BundleRoot\**\bundle\nsis\*.exe"
    $installer = [pscustomobject]@{ FullName = Join-Path $BundleRoot 'x86_64-pc-windows-msvc\release\bundle\nsis\FluxSlate_0.0.0_x64-setup.exe' }
}

# --- Signing (deliberate no-op unless a thumbprint is supplied) -------------
if (-not $Thumbprint) {
    if ($DryRun) {
        Write-Host '[dry-run] Would report UNSIGNED BUILD and write BUILD-INFO.json after building.'
        exit 0
    }
    Write-Host 'UNSIGNED BUILD: no code-signing certificate was used.'
    $signed = $false
} else {
    $signtool = Get-Command 'signtool.exe' -ErrorAction SilentlyContinue
    if (-not $signtool -and -not $DryRun) {
        throw "-Thumbprint was supplied but signtool.exe was not found on PATH. Install the Windows SDK signing tools."
    }

    $signArgs = @(
        'sign',
        '/sha1', $Thumbprint,
        '/fd', 'SHA256',
        '/td', 'SHA256',
        '/tr', $TimestampUrl,
        $installer.FullName
    )
    $signCommandDisplay = "signtool.exe $($signArgs -join ' ')"

    if ($DryRun) {
        Write-Host "[dry-run] Would run: $signCommandDisplay"
        Write-Host "[dry-run] Would run: signtool.exe verify /pa $($installer.FullName)"
        exit 0
    }

    Write-Host "Signing   : $signCommandDisplay"
    & $signtool.Source @signArgs
    if ($LASTEXITCODE -ne 0) {
        throw "signtool sign failed with exit code $LASTEXITCODE"
    }

    $verifyArgs = @('verify', '/pa', $installer.FullName)
    & $signtool.Source @verifyArgs
    if ($LASTEXITCODE -ne 0) {
        throw "signtool verify failed with exit code $LASTEXITCODE"
    }
    Write-Host "Signed    : $($installer.FullName)"
    $signed = $true
}

$tauriConfig = Join-Path $AppDir 'src-tauri\tauri.conf.json'
$config = Get-Content -Raw -Path $tauriConfig | ConvertFrom-Json
$installerHash = (Get-FileHash -Path $installer.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
$buildInfo = [ordered]@{
    app = 'FluxSlate'
    version = $config.version
    signed = $signed
    installer = [System.IO.Path]::GetFileName($installer.FullName)
    sha256 = $installerHash
}
$buildInfoPath = Join-Path (Split-Path -Parent $installer.FullName) 'BUILD-INFO.json'
$buildInfo | ConvertTo-Json | Set-Content -Path $buildInfoPath -Encoding utf8
Write-Host "Build info: $buildInfoPath"
