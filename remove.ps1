# PowerShell version of remove.sh for Windows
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
Write-Host "Stop and remove network..." -ForegroundColor Cyan
Write-Host "----------------------------------" -ForegroundColor Cyan

Write-Host "Stopping and removing network containers and volumes..." -ForegroundColor Yellow
docker compose down -v
docker compose rm -sfv

# Stop and remove dependencies if docker-compose-deps.yml exists
if (Test-Path "docker-compose-deps.yml") {
    Write-Host "Stopping and removing dependencies..." -ForegroundColor Yellow
    docker compose -f docker-compose-deps.yml down -v
    docker compose rm -sfv
}

# Remove pet shop dapp if it exists
$petShopContainer = docker ps -a | Select-String "quorum-dev-quickstart_pet_shop"
if ($petShopContainer) {
    Write-Host "Removing pet shop dapp..." -ForegroundColor Yellow
    docker stop quorum-dev-quickstart_pet_shop 2>$null
    docker rm quorum-dev-quickstart_pet_shop 2>$null
    $petShopImage = docker images | Select-String "quorum-dev-quickstart_pet_shop"
    if ($petShopImage) {
        docker image rm quorum-dev-quickstart_pet_shop 2>$null
    }
}

# Remove ELK stack images if kibana is in docker-compose.yml
$kibanaInCompose = Select-String -Path "docker-compose.yml" -Pattern "kibana:" -Quiet
if ($kibanaInCompose) {
    Write-Host "Removing ELK stack images..." -ForegroundColor Yellow
    docker image rm iob-besu-network_elasticsearch 2>$null
    docker image rm iob-besu-network_logstash 2>$null
    docker image rm iob-besu-network_filebeat 2>$null
    docker image rm iob-besu-network_metricbeat 2>$null
}

# Remove lock file
if (Test-Path $env:LOCK_FILE) {
    Remove-Item $env:LOCK_FILE -Force
    Write-Host "Lock file $env:LOCK_FILE removed" -ForegroundColor Green
}

Write-Host "`nNetwork removed successfully!" -ForegroundColor Green

