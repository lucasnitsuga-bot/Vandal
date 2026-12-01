$destino = Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) 'VANDAL'
New-Item -ItemType Directory -Path $destino -Force | Out-Null
Copy-Item -LiteralPath 'C:\Users\Lucas\Documents\Codex\2026-11-29\new-chat\vandal\dist\gallery.js' -Destination $destino -ErrorAction Stop
explorer.exe $destino