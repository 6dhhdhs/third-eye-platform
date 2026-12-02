$Host.UI.RawUI.WindowTitle = "信师通（InfoTeach）一键停止器"
Write-Host "正在停止信师通前后端服务（端口 3000 与 4173）..." -ForegroundColor Cyan

$stopped = @()
foreach ($p in @(3000, 4173)) {
    $conns = Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue
    foreach ($c in $conns) {
        try {
            Stop-Process -Id $c.OwningProcess -Force -ErrorAction Stop
            $stopped += ("端口 " + $p + " (PID " + $c.OwningProcess + ")")
        } catch {}
    }
}

if ($stopped.Count -gt 0) {
    Write-Host ("已停止：" + ($stopped -join "、")) -ForegroundColor Green
} else {
    Write-Host "当前没有运行中的信师通服务。" -ForegroundColor Yellow
}

if ($env:INFOTEACH_NO_PAUSE -ne "1") {
    Write-Host ""
    Read-Host "按回车键关闭窗口"
}