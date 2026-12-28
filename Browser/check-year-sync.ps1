# Exercise the optional playtest mirror with an isolated, disposable session.
$ErrorActionPreference = 'Stop'
$id = [guid]::NewGuid()
$uri = "http://127.0.0.1:5180/api/year/$id"
$path = Join-Path $PSScriptRoot ("../artifacts/browser/years/" + $id.ToString('N') + '.json')
$client = [System.Net.Http.HttpClient]::new()
function Submit-SeasonRevision([int]$Revision, [int]$Time = 0) {
    $body = [ordered]@{ id=$id.ToString(); revision=$Revision; time=$Time; trace=@{} } | ConvertTo-Json -Compress
    $content = [System.Net.Http.StringContent]::new($body, [Text.Encoding]::UTF8, 'application/json')
    return $client.PostAsync($uri, $content)
}
function Assert-SeasonReply($Request, [int]$Expected) {
    $response = $Request.GetAwaiter().GetResult()
    try {
        if ([int]$response.StatusCode -ne $Expected) { throw "Expected $Expected, got $($response.StatusCode)" }
    } finally { $response.Dispose() }
}
try {
    Assert-SeasonReply (Submit-SeasonRevision 1) 204
    $handle = [IO.File]::Open($path, 'Open', 'Read', 'Read')
    try {
        $waiting = Submit-SeasonRevision 2
        Start-Sleep -Milliseconds 220
        if ($waiting.IsCompleted) { throw 'Replacement failed to wait on a locked journal' }
    } finally { $handle.Dispose() }
    Assert-SeasonReply $waiting 204
    $handle = [IO.File]::Open($path, 'Open', 'Read', 'Read')
    try { Assert-SeasonReply (Submit-SeasonRevision 3) 503 } finally { $handle.Dispose() }
    Assert-SeasonReply (Submit-SeasonRevision 4) 204
    Assert-SeasonReply (Submit-SeasonRevision 4) 204
    Assert-SeasonReply (Submit-SeasonRevision 3) 409
    Assert-SeasonReply (Submit-SeasonRevision 4 -Time 1) 409
    $latest = Get-Content -Raw -LiteralPath $path | ConvertFrom-Json
    if ($latest.revision -ne 4 -or $latest.time -ne 0) { throw 'Journal lost a newer write' }
    Write-Output 'PASS temporary lock, persistent lock, recovery, exact retry and conflicting revisions'
} finally {
    $client.Dispose()
    foreach ($file in @($path, "$path.tmp")) {
        if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file }
    }
}
