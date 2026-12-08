$chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
$proc = Start-Process -FilePath $chrome -ArgumentList "--headless=new", "--remote-debugging-port=9222", "http://localhost:3000/" -PassThru
Start-Sleep -Seconds 3
node scripts/extended-benchmark.js
Stop-Process -Id $proc.Id -Force
