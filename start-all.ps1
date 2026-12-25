$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$py = "$env:LOCALAPPDATA\Programs\Python312\python.exe"
$mvn = "$env:LOCALAPPDATA\Programs\apache-maven-3.9.9\bin\mvn.cmd"
$nodeBin = "$env:LOCALAPPDATA\Programs\node-v22.14.0-win-x64"

Write-Host "Starting RAILGUARD 2.0 ML Service on port 8001..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\ml-service'; & '$py' -m uvicorn app:app --host 0.0.0.0 --port 8001"

Write-Host "Starting RAILGUARD 2.0 Spring Boot Backend on port 8080..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\backend'; & '$mvn' spring-boot:run"

Write-Host "Starting RAILGUARD 2.0 React Frontend on port 5173..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$env:PATH = '$nodeBin;' + `$env:PATH; Set-Location '$root\frontend'; npm.cmd run dev"

Write-Host "All three services launched. Open http://localhost:5173 once started." -ForegroundColor Green
