$base = 'http://localhost:5000'
$email = "copilot_check_$(Get-Random -Maximum 100000)@example.com"
$password = 'TestPass123!'
$jsonReg = @{ name = 'Copilot Tester'; email = $email; password = $password } | ConvertTo-Json
$jsonLogin = @{ email = $email; password = $password } | ConvertTo-Json
function show($label, $scriptBlock) {
  Write-Host "--- $label ---"
  try {
    $res = & $scriptBlock
    Write-Host ($res | ConvertTo-Json -Depth 5)
    return $res
  } catch {
    Write-Host 'ERROR:' $_.Exception.Message
    if ($_.Exception.Response -and $_.Exception.Response.Content) {
      try {
        $body = $_.Exception.Response.Content | ConvertFrom-Json
        Write-Host ($body | ConvertTo-Json -Depth 5)
      } catch {
        Write-Host $_.Exception.Response.Content
      }
    }
    return $null
  }
}
$reg = show 'POST /api/auth/register' { Invoke-RestMethod "$base/api/auth/register" -Method Post -Headers @{ 'Content-Type' = 'application/json' } -Body $jsonReg }
$login = show 'POST /api/auth/login' { Invoke-RestMethod "$base/api/auth/login" -Method Post -Headers @{ 'Content-Type' = 'application/json' } -Body $jsonLogin }
if ($login -and $login.token) {
  show 'AUTHORIZED GET /api/auth/me' { Invoke-RestMethod "$base/api/auth/me" -Method Get -Headers @{ Authorization = "Bearer $($login.token)" } }
  show 'AUTHORIZED GET /api/analyse/history' { Invoke-RestMethod "$base/api/analyse/history" -Method Get -Headers @{ Authorization = "Bearer $($login.token)" } }
  show 'AUTHORIZED GET /api/analyse/stats/overview' { Invoke-RestMethod "$base/api/analyse/stats/overview" -Method Get -Headers @{ Authorization = "Bearer $($login.token)" } }
} else {
  Write-Host 'No token received; skipping authorized endpoint checks.'
}
