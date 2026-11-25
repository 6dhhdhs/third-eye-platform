<#
.SYNOPSIS
  第三只眼 MySQL 数据库一键备份脚本（Windows PowerShell）
.EXAMPLE
  .\db\scripts\backup.ps1
#>
$ErrorActionPreference = "Stop"

$RootDir = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$EnvFile = Join-Path $RootDir ".env"
$BackupDir = Join-Path $RootDir "db\backups"

if (-not (Test-Path $EnvFile)) {
  throw "未找到根目录 .env 文件，请先复制 .env.example 并配置 MYSQL_ROOT_PASSWORD。"
}

$Password = ""
Get-Content $EnvFile | ForEach-Object {
  if ($_ -match '^\s*MYSQL_ROOT_PASSWORD\s*=\s*(.+)\s*$') {
    $Password = $Matches[1].Trim().Trim('"').Trim("'")
  }
}

if (-not $Password) {
  throw ".env 中未设置 MYSQL_ROOT_PASSWORD。"
}

New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
$Stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$OutFile = Join-Path $BackupDir "third_eye-$Stamp.sql"

Write-Host "正在备份 third_eye 数据库到 $OutFile ..."
docker exec third-eye-mysql mysqldump -uroot "-p$Password" --single-transaction --routines --triggers third_eye | Out-File -FilePath $OutFile -Encoding utf8
Write-Host "备份完成：$OutFile"
