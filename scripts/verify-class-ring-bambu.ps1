$ErrorActionPreference = 'Stop'
$ringRoot = Split-Path -Parent $PSScriptRoot
$ringArtifacts = Join-Path $ringRoot 'artifacts\class-ring'
$ringExecutable = 'C:\Program Files\Bambu Studio\bambu-studio.exe'
if (-not (Test-Path -LiteralPath $ringExecutable)) { throw 'Install Bambu Studio or adjust the executable path in this verification script.' }
Push-Location $ringRoot
try {
    node scripts/class-ring-bambu-profile.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Profile preparation failed.' }
    $ringProfiles = Join-Path $ringArtifacts 'bambu-fine-profile'
    function Invoke-RingSlice([string]$InputFile, [string]$OutputName, [bool]$LoadProfiles) {
        $ringSliceDirectory = Join-Path $ringArtifacts $OutputName
        New-Item -ItemType Directory -Path $ringSliceDirectory -Force | Out-Null
        $ringArguments = @()
        if ($LoadProfiles) {
            $ringArguments += @('--load-settings', ((Join-Path $ringProfiles 'machine.json') + ';' + (Join-Path $ringProfiles 'process.json')))
            $ringFilament = Join-Path $ringProfiles 'filament.json'
            $ringArguments += @('--load-filaments', "$ringFilament;$ringFilament;$ringFilament")
        }
        $ringArguments += @('--curr-bed-type', '"Textured PEI Plate"', '--allow-multicolor-oneplate', '--arrange', '1', '--orient', '0', '--slice', '0', '--debug', '2', '--outputdir', $ringSliceDirectory, '--export-3mf', 'sliced.3mf', $InputFile)
        # Quote path arguments for Windows CreateProcess without interpreting shell text.
        $ringArguments = $ringArguments | ForEach-Object { if ($_ -match '\s' -and -not $_.StartsWith('"')) { '"' + $_ + '"' } else { $_ } }
        $ringChild = Start-Process -FilePath $ringExecutable -WindowStyle Hidden -ArgumentList $ringArguments -WorkingDirectory $ringArtifacts -PassThru -Wait
        if ($ringChild.ExitCode -ne 0) { throw "Bambu $OutputName failed: $($ringChild.ExitCode). Inspect its result.json." }
        Write-Output "${OutputName}: slice passed."
    }
    Invoke-RingSlice (Join-Path $ringArtifacts 'verification-core.3mf') 'bambu-v2-native' $true
    node scripts/prepare-class-ring-3mf.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Native color assignment failed.' }
    Invoke-RingSlice (Join-Path $ringArtifacts 'release\2019-class-ring-AMS.3mf') 'bambu-v2-colors' $false
    Invoke-RingSlice (Join-Path $ringArtifacts 'release\size-12-test-band.stl') 'bambu-v2-band-fine' $true
    node scripts/audit-class-ring-slice.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Sliced geometry audit failed.' }
    Copy-Item -LiteralPath (Join-Path $ringArtifacts 'bambu-v2-colors\result.json') -Destination (Join-Path $ringArtifacts 'release\bambu-slice-result.json')
} finally { Pop-Location }
