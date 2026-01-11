# PowerShell version of resume.sh for Windows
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

# Check if lock file exists
if (-not (Test-Path $env:LOCK_FILE)) {
    Write-Host "Network is not running ($env:LOCK_FILE not present)." -ForegroundColor Yellow
    Write-Host "Run it with ./run.ps1 first" -ForegroundColor Yellow
    exit 1
}

# Check if Docker is installed and running
try {
    docker --version | Out-Null
    docker compose version | Out-Null
    docker info | Out-Null
} catch {
    Write-Host "Error: Docker is not installed or not running. Please install Docker Desktop and ensure it's running." -ForegroundColor Red
    exit 1
}

Write-Host "*************************************" -ForegroundColor Cyan
Write-Host "Iob Besu Network Quickstart" -ForegroundColor Cyan
Write-Host "*************************************" -ForegroundColor Cyan
Write-Host "Resuming network..." -ForegroundColor Cyan
Write-Host "----------------------------------" -ForegroundColor Cyan

# Start dependencies if docker-compose-deps.yml exists
if (Test-Path "docker-compose-deps.yml") {
    Write-Host "Starting dependencies..." -ForegroundColor Yellow
    docker compose -f docker-compose-deps.yml start
    Start-Sleep -Seconds 60
}

Write-Host "Starting network..." -ForegroundColor Yellow
docker compose start

Write-Host "`nNetwork resumed successfully!" -ForegroundColor Green
Write-Host "JSON-RPC HTTP service endpoint: http://localhost:8545" -ForegroundColor Green
Write-Host "JSON-RPC WebSocket service endpoint: ws://localhost:8546" -ForegroundColor Green
Write-Host "Web block explorer address: http://localhost:25000/explorer/nodes" -ForegroundColor Green

