$ErrorActionPreference = 'Stop'

$packageRoot = Split-Path -Parent $PSScriptRoot
$requiredFiles = @(
  'index.html',
  'favicon.svg',
  'styles.css',
  'app.js',
  'start.cmd',
  'README.md',
  'LICENSE',
  'PRIVACY.md',
  'SECURITY.md',
  'VALIDATION.md',
  'CHANGELOG.md'
)

foreach ($relativePath in $requiredFiles) {
  $fullPath = Join-Path $packageRoot $relativePath
  if (-not (Test-Path -LiteralPath $fullPath -PathType Leaf)) {
    throw "Missing required file: $relativePath"
  }
}

node --check (Join-Path $packageRoot 'app.js')
if ($LASTEXITCODE -ne 0) {
  throw 'JavaScript syntax validation failed.'
}

$html = Get-Content -LiteralPath (Join-Path $packageRoot 'index.html') -Raw -Encoding utf8
foreach ($asset in @('./styles.css', './app.js')) {
  if (-not $html.Contains($asset)) {
    throw "index.html does not reference $asset"
  }
}

$publicFiles = Get-ChildItem -LiteralPath $packageRoot -Recurse -File |
  Where-Object { $_.FullName -notmatch '[\\/]\.git[\\/]' }
$contentFiles = $publicFiles |
  Where-Object { $_.FullName -notmatch '[\\/]tests[\\/]' }
$privatePattern = 'C:\\Users\\|knowledge-vault|Gwarket'
$publicRepositoryUrls = @(
  'https://github.com/Gwarket-aaron/project-cockpit/actions/workflows/validate.yml',
  'https://github.com/Gwarket-aaron/project-cockpit/releases/latest',
  'https://img.shields.io/github/v/release/Gwarket-aaron/project-cockpit'
)
$privateHits = $contentFiles | Select-String -Pattern $privatePattern -Encoding utf8 |
  Where-Object {
    $sanitizedLine = $_.Line
    foreach ($publicUrl in $publicRepositoryUrls) {
      $sanitizedLine = $sanitizedLine.Replace($publicUrl, '')
    }
    $sanitizedLine -match $privatePattern
  }
if ($privateHits) {
  $privateHits | ForEach-Object { Write-Error "$($_.Path):$($_.LineNumber): private source term found" }
  throw 'Private source terms were found in the public package.'
}

$codeFiles = $contentFiles | Where-Object { $_.Extension -in @('.js', '.html') }
$networkHits = $codeFiles | Select-String -Pattern 'fetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon' -Encoding utf8
if ($networkHits) {
  $networkHits | ForEach-Object { Write-Error "$($_.Path):$($_.LineNumber): network API found" }
  throw 'Unexpected network behavior was found.'
}

Write-Output 'PASS: Project Cockpit public package validation completed.'
