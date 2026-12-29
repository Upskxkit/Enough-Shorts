# Builds dist\enough-shorts-<version>.zip for the Chrome Web Store.
# Only the files listed here are shipped: add new extension files to the list.
$ErrorActionPreference = 'Stop'
$projectFolder = Split-Path $PSScriptRoot -Parent
$files = @(
  'manifest.json', 'background.js', 'content.js', 'logic.js', 'pin.js',
  'options.html', 'options.css', 'options.js', 'overlay.css', 'icons'
)

$manifest = Get-Content (Join-Path $projectFolder 'manifest.json') -Raw | ConvertFrom-Json
$outputFolder = Join-Path $projectFolder 'dist'
$zipPath = Join-Path $outputFolder "enough-shorts-$($manifest.version).zip"
New-Item -ItemType Directory -Force $outputFolder | Out-Null

# Windows' own tar: Compress-Archive in PowerShell 5.1 can write broken folder paths.
& "$env:SystemRoot\System32\tar.exe" -a -c -f $zipPath -C $projectFolder $files
if ($LASTEXITCODE -ne 0) { throw 'Packaging failed.' }
Write-Output "Created $zipPath"
