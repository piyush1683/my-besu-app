# PowerShell version of restart.sh for Windows
# Copyright 2018 ConsenSys AG.

Write-Host "Restarting network..." -ForegroundColor Cyan
Write-Host "----------------------------------" -ForegroundColor Cyan

# Stop the network# PowerShell version of restart.sh for Windows
# Copyright 2018 ConsenSys AG.

# Load environment variables from .env file
if (Test-Path .env) {
    Get-Content .env | ForEach-Object {
        if ($_ -match '^([^#][^=]+)=(.*)$') {
            [System.Environment]::SetEnvironmentVariable($matches[1], $matches[2], "Process")
        }
    }
}

# Set default values if not in .env
if (-not $env:LOCK_FILE) { $env:LOCK_FILE = ".lock" }

Write-Host "Restarting network..." -ForegroundColor Cyan
Write-Host "----------------------------------" -ForegroundColor Cyan

# Step 1: Stop all running containers
Write-Host "`nStep 1: Stopping all containers..." -ForegroundColor Yellow
docker compose stop

# Stop dependencies if they exist
if (Test-Path "docker-compose-deps.yml") {
    Write-Host "Stopping dependencies..." -ForegroundColor Yellow
    docker compose -f docker-compose-deps.yml stop
}

# Wait for containers to stop
Write-Host "`nWaiting 10 seconds for containers to stop completely..." -ForegroundColor Yellow
Start-Sleep -Seconds 10

# Step 2: Delete lock file
Write-Host "`nStep 2: Deleting lock file..." -ForegroundColor Yellow
if (Test-Path $env:LOCK_FILE) {
    Remove-Item $env:LOCK_FILE -Force
    Write-Host "Lock file $env:LOCK_FILE deleted" -ForegroundColor Green
} else {
    Write-Host "Lock file $env:LOCK_FILE not found (already deleted or not created)" -ForegroundColor Gray
}

# Step 3: Delete container data directories
Write-Host "`nStep 3: Deleting container data directories..." -ForegroundColor Yellow

$dataDirectories = @(
    "data\execution1",
    "data\execution2",
    "data\validator1",
    "data\validator2",
    "data\validator3",
    "data\validator4"
)

foreach ($dir in $dataDirectories) {
    if (Test-Path $dir) {
        Write-Host "Deleting $dir..." -ForegroundColor Gray
        # Remove all contents including hidden files and metadata
        Get-ChildItem -Path $dir -Recurse -Force -ErrorAction SilentlyContinue | Remove-Item -Force -Recurse -ErrorAction SilentlyContinue
        Remove-Item -Path $dir -Force -ErrorAction SilentlyContinue
        Write-Host "  [OK] $dir deleted" -ForegroundColor Green
    } else {
        Write-Host "  - $dir does not exist (skipping)" -ForegroundColor Gray
    }
}

# Also clean up any remaining metadata files that might cause issues
Write-Host "`nCleaning up any remaining metadata files..." -ForegroundColor Yellow
$metadataFiles = @(
    "data\execution1\DATABASE_METADATA.json",
    "data\execution1\VERSION_METADATA.json",
    "data\execution2\DATABASE_METADATA.json",
    "data\execution2\VERSION_METADATA.json",
    "data\validator1\DATABASE_METADATA.json",
    "data\validator1\VERSION_METADATA.json",
    "data\validator2\DATABASE_METADATA.json",
    "data\validator2\VERSION_METADATA.json",
    "data\validator3\DATABASE_METADATA.json",
    "data\validator3\VERSION_METADATA.json",
    "data\validator4\DATABASE_METADATA.json",
    "data\validator4\VERSION_METADATA.json"
)

foreach ($file in $metadataFiles) {
    if (Test-Path $file) {
        Remove-Item -Path $file -Force -ErrorAction SilentlyContinue
    }
}

# Wait a bit before starting
Write-Host "`nWaiting 5 seconds before starting network..." -ForegroundColor Yellow
Start-Sleep -Seconds 5

# Step 4: Start the network fresh
Write-Host "`nStep 4: Starting network..." -ForegroundColor Yellow

# Create log folders
New-Item -ItemType Directory -Force -Path "logs\besu" | Out-Null
New-Item -ItemType Directory -Force -Path "logs\quorum" | Out-Null

# Create lock file
"docker-compose.yml" | Set-Content -Path $env:LOCK_FILE

# Start dependencies if they exist
if (Test-Path "docker-compose-deps.yml") {
    Write-Host "Starting dependencies..." -ForegroundColor Yellow
    docker compose -f docker-compose-deps.yml up --detach
    Start-Sleep -Seconds 60
}

Write-Host "Starting network containers..." -ForegroundColor Yellow
docker compose build --pull
docker compose up --detach

Write-Host "`nNetwork restarted successfully with fresh data!" -ForegroundColor Green
Write-Host "All container data has been cleared and containers are starting fresh." -ForegroundColor Green



Write-Host "`nStep 1: Stopping network..." -ForegroundColor Yellow
& .\stop.ps1

# Wait for containers to stop
Write-Host "`nWaiting 30 seconds for containers to stop..." -ForegroundColor Yellow
Start-Sleep -Seconds 30

# Resume the network
Write-Host "`nStep 2: Resuming network..." -ForegroundColor Yellow
& .\resume.ps1

Write-Host "`nNetwork restarted successfully!" -ForegroundColor Green

