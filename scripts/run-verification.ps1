$vite = Start-Process -FilePath "npx.cmd" -ArgumentList "vite", "preview", "--port", "4173", "--strictPort" -PassThru
Start-Sleep -Seconds 3
$chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
$proc = Start-Process -FilePath $chrome -ArgumentList "--headless=new", "--remote-debugging-port=9222", "--window-size=1280,720", "http://localhost:4173/" -PassThru
Start-Sleep -Seconds 4
$exitCode = 1
try {
    node scripts/verify-gameplay.js
    $exitCode = $LASTEXITCODE
} finally {
    Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
    Stop-Process -Id $vite.Id -Force -ErrorAction SilentlyContinue
}
exit $exitCode
