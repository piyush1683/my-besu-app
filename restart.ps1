# PowerShell version of restart.sh for Windows
# Copyright 2018 ConsenSys AG.

Write-Host "Restarting network..." -ForegroundColor Cyan
Write-Host "----------------------------------" -ForegroundColor Cyan

# Stop the network
Write-Host "`nStep 1: Stopping network..." -ForegroundColor Yellow
& .\stop.ps1

# Wait for containers to stop
Write-Host "`nWaiting 30 seconds for containers to stop..." -ForegroundColor Yellow
Start-Sleep -Seconds 30

# Resume the network
Write-Host "`nStep 2: Resuming network..." -ForegroundColor Yellow
& .\resume.ps1

Write-Host "`nNetwork restarted successfully!" -ForegroundColor Green

