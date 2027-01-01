# Puts PC Link on this PC (Windows 10 or newer). No admin rights, and nothing outside your own folders.
# Run it again to update. To take it away:  & ([scriptblock]::Create((irm https://pclink.adityamaurya.dev/install.ps1))) remove
& {
  param([string]$What)
  $ErrorActionPreference = 'Stop'
  $ProgressPreference = 'SilentlyContinue' # the progress bar makes downloads many times slower
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
  $package = if ($env:PCLINK_PACKAGE) { $env:PCLINK_PACKAGE } else { 'https://github.com/iamadityamaurya/pc-link/releases/latest/download/pc-link.tgz' }
  $nodeFrom = 'https://nodejs.org/dist/latest-v24.x'
  $root = Join-Path $env:LOCALAPPDATA 'pc-link'
  $main = Join-Path $root 'app\node_modules\pc-link\src\main.js'
  $node = Join-Path $root 'node\node.exe'

  if ($What -eq 'remove') {
    if (-not (Test-Path $main)) { throw 'PC Link is not installed here.' }
    & $node $main remove
    if ($LASTEXITCODE) { throw 'PC Link could not be removed. The lines above say why.' }
    Start-Sleep 1
    Remove-Item -Recurse -Force $root
    Write-Host 'PC Link is gone. Your paired phones and settings are kept, in case you come back.'
    return
  }
  if (-not [Environment]::Is64BitOperatingSystem) { throw 'PC Link needs a 64-bit PC.' }

  $tmp = Join-Path $root ('new.' + [IO.Path]::GetRandomFileName())
  New-Item -ItemType Directory -Force $tmp | Out-Null
  try {
    Write-Host 'Getting PC Link (about 40 MB)...'
    $sums = (Invoke-WebRequest -UseBasicParsing "$nodeFrom/SHASUMS256.txt").Content
    if ($sums -isnot [string]) { $sums = [Text.Encoding]::UTF8.GetString($sums) }
    if ($sums -notmatch '([0-9a-f]{64})\s+(node-v[\d.]+-win-x64)\.zip') { throw 'There is no Node.js for this PC.' }
    $sum = $Matches[1]; $name = $Matches[2]
    $mark = Join-Path $root 'node\.sum'
    $fresh = -not ((Test-Path $mark) -and ((Get-Content $mark) -eq $sum))
    $use = Join-Path $root 'node'
    if ($fresh) {
      Invoke-WebRequest -UseBasicParsing "$nodeFrom/$name.zip" -OutFile "$tmp\node.zip"
      $file = [IO.File]::OpenRead("$tmp\node.zip")
      try { $got = [BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($file)).Replace('-', '') } finally { $file.Dispose() }
      if ($got -ne $sum) { throw 'The download is damaged. Please try again.' }
      & "$env:SystemRoot\System32\tar.exe" -xf "$tmp\node.zip" -C $tmp
      if ($LASTEXITCODE) { throw 'The download could not be unpacked.' }
      $use = Join-Path $tmp $name
      Set-Content (Join-Path $use '.sum') $sum
    }

    Write-Host 'Setting up...'
    Invoke-WebRequest -UseBasicParsing $package -OutFile "$tmp\pc-link.tgz"
    New-Item -ItemType Directory "$tmp\app" | Out-Null
    $path = $env:PATH
    $env:PATH = "$use;$path"
    $ErrorActionPreference = 'Continue' # npm writes notes to the error output
    $log = & "$use\node.exe" "$use\node_modules\npm\bin\npm-cli.js" install --prefix "$tmp\app" --cache "$tmp\cache" --no-audit --no-fund --loglevel=error "$tmp\pc-link.tgz" 2>&1
    $bad = $LASTEXITCODE
    $ErrorActionPreference = 'Stop'
    $env:PATH = $path
    if ($bad) { $log | Out-Host; throw 'That did not work. The lines above say why.' }

    if (Test-Path $main) { & $node $main stop; Start-Sleep 1 }
    if ($fresh) { if (Test-Path "$root\node") { Remove-Item -Recurse -Force "$root\node" }; Move-Item $use "$root\node" }
    if (Test-Path "$root\app") { Remove-Item -Recurse -Force "$root\app" }
    Move-Item "$tmp\app" "$root\app"
    if ($env:PCLINK_QUIET) { & $node $main setup --no-open } else { & $node $main setup }
    if ($LASTEXITCODE) { throw 'PC Link could not start. The lines above say why.' }
    Write-Host ''
    Write-Host 'PC Link is on, and starts with your computer. You can close this window.'
    Write-Host 'Scan the code in your browser with the phone app. Later, open PC Link from the Start menu.'
  } finally { Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue }
} @args
