# PowerShell version of run.sh for Windows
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
if (-not $env:BESU_VERSION) { $env:BESU_VERSION = "latest" }
if (-not $env:QUORUM_EXPLORER_VERSION) { $env:QUORUM_EXPLORER_VERSION = "latest" }

# Check if Docker is installed and running
try {
    docker --version | Out-Null
    docker compose version | Out-Null
    docker info | Out-Null
} catch {
    Write-Host "Error: Docker is not installed or not running. Please install Docker Desktop and ensure it's running." -ForegroundColor Red
    exit 1
}

# Check if network is already running
if (Test-Path $env:LOCK_FILE) {
    Write-Host "Network already in use ($env:LOCK_FILE present)." -ForegroundColor Yellow
    Write-Host "Restart with ./resume.sh or remove with ./remove.sh before running again." -ForegroundColor Yellow
    exit 1
}

# Create log folders
New-Item -ItemType Directory -Force -Path "logs\besu" | Out-Null
New-Item -ItemType Directory -Force -Path "logs\quorum" | Out-Null

# Create lock file
"docker-compose.yml" | Set-Content -Path $env:LOCK_FILE

Write-Host "*************************************" -ForegroundColor Cyan
Write-Host "Iob Besu Network Quickstart" -ForegroundColor Cyan
Write-Host "*************************************" -ForegroundColor Cyan
Write-Host "Start network" -ForegroundColor Cyan
Write-Host "--------------------" -ForegroundColor Cyan

# Start dependencies if docker-compose-deps.yml exists
if (Test-Path "docker-compose-deps.yml") {
    Write-Host "Starting dependencies..." -ForegroundColor Yellow
    docker compose -f docker-compose-deps.yml up --detach
    Start-Sleep -Seconds 60
}

Write-Host "Starting network..." -ForegroundColor Yellow
docker compose build --pull
docker compose up --detach

# List services and endpoints
Write-Host "`n*************************************" -ForegroundColor Cyan
Write-Host "Iob Besu Network Quickstart" -ForegroundColor Cyan
Write-Host "*************************************" -ForegroundColor Cyan
Write-Host "----------------------------------" -ForegroundColor Cyan
Write-Host "List endpoints and services" -ForegroundColor Cyan
Write-Host "----------------------------------" -ForegroundColor Cyan

$HOST = "localhost"

Write-Host "JSON-RPC HTTP service endpoint                 : http://${HOST}:8545" -ForegroundColor Green
Write-Host "JSON-RPC WebSocket service endpoint            : ws://${HOST}:8546" -ForegroundColor Green
Write-Host "Web block explorer address                     : http://${HOST}:25000/explorer/nodes" -ForegroundColor Green

# Check for additional services
$chainlensRunning = docker compose -f docker-compose.yml ps -q chainlensapi 2>$null
if ($chainlensRunning) {
    Write-Host "Chainlens address                              : http://${HOST}:8081/" -ForegroundColor Green
}

$blockscoutRunning = docker compose -f docker-compose.yml ps -q blockscout 2>$null
if ($blockscoutRunning) {
    Write-Host "Blockscout address                             : http://${HOST}:26000/" -ForegroundColor Green
}

$prometheusRunning = docker compose -f docker-compose.yml ps -q prometheus 2>$null
if ($prometheusRunning) {
    Write-Host "Prometheus address                             : http://${HOST}:9090/graph" -ForegroundColor Green
}

$grafanaRunning = docker compose -f docker-compose.yml ps -q grafana 2>$null
if ($grafanaRunning) {
    $besuNodes = docker ps -q --filter "label=consensus=besu" 2>$null
    if ($besuNodes) {
        Write-Host "Grafana address                                : http://${HOST}:3000/d/XE4V0WGZz/besu-overview?orgId=1&refresh=10s&from=now-30m&to=now&var-system=All" -ForegroundColor Green
        Write-Host "Collated logs using Grafana and Loki           : http://${HOST}:3000/d/Ak6eXLsPxFemKYKEXfcH/quorum-logs-loki?orgId=1&var-app=besu&var-search=" -ForegroundColor Green
    } else {
        Write-Host "Grafana address                                : http://${HOST}:3000/d/a1lVy7ycin9Yv/goquorum-overview?orgId=1&refresh=10s&from=now-30m&to=now&var-system=All" -ForegroundColor Green
        Write-Host "Collated logs using Grafana and Loki           : http://${HOST}:3000/d/Ak6eXLsPxFemKYKEXfcH/quorum-logs-loki?orgId=1&var-app=quorum&var-search=" -ForegroundColor Green
    }
}

$kibanaRunning = docker compose -f docker-compose.yml ps -q kibana 2>$null
if ($kibanaRunning) {
    Write-Host "Collated logs using Kibana endpoint            : http://${HOST}:5601/app/kibana#/discover" -ForegroundColor Green
}

$splunkRunning = docker compose -f docker-compose.yml ps -q splunk 2>$null
if ($splunkRunning) {
    Write-Host "Logs, traces and metrics using Splunk endpoint : http://${HOST}:8000/" -ForegroundColor Green
}

Write-Host ""
Write-Host "For more information on the endpoints and services, refer to README.md in the installation directory." -ForegroundColor Yellow
Write-Host "****************************************************************" -ForegroundColor Cyan

