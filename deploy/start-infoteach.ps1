$ErrorActionPreference = "Continue"
$Host.UI.RawUI.WindowTitle = "信师通（InfoTeach）一键启动器"

$appDir      = Split-Path -Parent $PSScriptRoot
$backendDir  = Join-Path $appDir "backend"
$frontendDir = Join-Path $appDir "prototype"

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  信师通（InfoTeach）· 大学生信息技术教资智能备考平台" -ForegroundColor White
Write-Host "  正在为您一键启动前后端服务，请稍候..." -ForegroundColor Gray
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""

# 1. 定位 Node.js
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if ($nodeCmd) {
    $nodeExe = $nodeCmd.Source
} elseif (Test-Path "D:\新建文件夹\node.exe") {
    $nodeExe = "D:\新建文件夹\node.exe"
} else {
    Write-Host "[错误] 未检测到 Node.js，请先安装 Node.js 后重试。" -ForegroundColor Red
    if ($env:INFOTEACH_NO_PAUSE -ne "1") { Read-Host "按回车键退出" }
    exit 1
}

# 2. 检查 MySQL (3306)
$mysqlReady = Get-NetTCPConnection -LocalPort 3306 -State Listen -ErrorAction SilentlyContinue
if (-not $mysqlReady) {
    Write-Host "[提示] 检测到 3306 数据库端口暂未就绪，尝试启动 Docker 数据库容器..." -ForegroundColor Yellow
    if (Get-Command docker -ErrorAction SilentlyContinue) {
        docker start third-eye-mysql 2>$null | Out-Null
        Start-Sleep -Seconds 2
    }
}

# 3. 启动后端 API（端口 3000）
$apiListening = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
if (-not $apiListening) {
    Write-Host "[1/2] 正在启动后端 API 服务（端口 3000）..." -ForegroundColor Cyan
    Start-Process -FilePath $nodeExe -ArgumentList "src\server.js" -WorkingDirectory $backendDir -WindowStyle Minimized
} else {
    Write-Host "[1/2] 后端 API 服务（端口 3000）已在运行，跳过重复启动。" -ForegroundColor Green
}

# 4. 启动前端站点（端口 4173）
$webListening = Get-NetTCPConnection -LocalPort 4173 -State Listen -ErrorAction SilentlyContinue
if (-not $webListening) {
    Write-Host "[2/2] 正在启动前端站点服务（端口 4173）..." -ForegroundColor Cyan
    Start-Process -FilePath $nodeExe -ArgumentList "serve.mjs" -WorkingDirectory $frontendDir -WindowStyle Minimized
} else {
    Write-Host "[2/2] 前端站点服务（端口 4173）已在运行，跳过重复启动。" -ForegroundColor Green
}

# 5. 等待前后端就绪
Write-Host ""
Write-Host "正在等待前后端健康检查通过..." -ForegroundColor Gray
$okApi = $false
$okWeb = $false
for ($i = 0; $i -lt 30; $i++) {
    if (-not $okApi) {
        try {
            $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 "http://127.0.0.1:3000/api/health"
            if ($r.StatusCode -eq 200) { $okApi = $true }
        } catch {}
    }
    if (-not $okWeb) {
        try {
            $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 "http://127.0.0.1:4173/pages/login.html"
            if ($r.StatusCode -eq 200) { $okWeb = $true }
        } catch {}
    }
    if ($okApi -and $okWeb) { break }
    Start-Sleep -Milliseconds 500
}

Write-Host ""
if ($okApi -and $okWeb) {
    Write-Host "============================================================" -ForegroundColor Green
    Write-Host "  信师通平台已启动成功！" -ForegroundColor Green
    Write-Host ""
    Write-Host "  前端访问地址：http://localhost:4173/pages/login.html" -ForegroundColor White
    Write-Host "  后端健康检查：http://127.0.0.1:3000/api/health" -ForegroundColor Gray
    Write-Host ""
    Write-Host "  三角色演示账号（登录页可直接一键填入）：" -ForegroundColor Cyan
    Write-Host "    - 备考考生：student@infoteach.edu.cn / demo1234"
    Write-Host "    - 指导教师：teacher@infoteach.edu.cn / teacher1234"
    Write-Host "    - 管理员  ：admin@infoteach.edu.cn   / admin1234"
    Write-Host ""
    Write-Host "  提示：后台服务已最小化运行；不用时双击「一键停止_信师通平台.bat」即可关闭。" -ForegroundColor DarkGray
    Write-Host "============================================================" -ForegroundColor Green
} else {
    if (-not $okApi) { Write-Host "[警告] 后端 API（3000）暂未就绪，请确认 Docker Desktop / MySQL 已启动。" -ForegroundColor Yellow }
    if (-not $okWeb) { Write-Host "[警告] 前端站点（4173）暂未就绪。" -ForegroundColor Yellow }
}

if ($env:INFOTEACH_NO_BROWSER -ne "1") {
    Start-Process "http://localhost:4173/pages/login.html"
}

if ($env:INFOTEACH_NO_PAUSE -ne "1") {
    Write-Host ""
    Read-Host "按回车键关闭此启动提示窗（平台服务将继续在后台运行）"
}