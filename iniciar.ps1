$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

if (!(Test-Path "node_modules")) {
    Write-Host "Instalando dependencias..." -ForegroundColor Cyan
    npm install
}

if (!(Test-Path "web\dist\index.html")) {
    Write-Host "Compilando la interfaz..." -ForegroundColor Cyan
    npm run build
}

Write-Host "Iniciando MiBodegaControl en http://localhost:4000" -ForegroundColor Green
Start-Process "http://localhost:4000"
npm start
