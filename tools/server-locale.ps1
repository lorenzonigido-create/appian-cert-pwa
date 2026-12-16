# KP Academy - piccolo server web locale per Windows, senza installare nulla (usa PowerShell).
# Serve la cartella dell'app su http://localhost:<porta>/ e apre il browser.
# Lo avvia avvia-demo.bat (doppio click). Per fermarlo: chiudere la finestra o premere Ctrl+C.
# Accetta richieste solo da questo PC (localhost).
param(
  [int]$Port = 3456,
  [string]$Open = '?demo'
)
$ErrorActionPreference = 'Stop'
$root = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$mime = @{
  '.html' = 'text/html; charset=utf-8'; '.js' = 'application/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'; '.webmanifest' = 'application/manifest+json'; '.md' = 'text/plain; charset=utf-8'
  '.png' = 'image/png'; '.svg' = 'image/svg+xml'; '.ico' = 'image/x-icon'; '.woff2' = 'font/woff2'; '.txt' = 'text/plain; charset=utf-8'
}

# Prima porta libera a partire da quella richiesta
$listener = $null
for ($p = $Port; $p -lt $Port + 20; $p++) {
  $l = New-Object System.Net.HttpListener
  $l.Prefixes.Add("http://localhost:$p/")
  try { $l.Start(); $listener = $l; $Port = $p; break } catch { $l.Close() }
}
if (-not $listener) { Write-Host "Nessuna porta libera tra $Port e $($Port + 19)."; exit 1 }

$url = "http://localhost:$Port/$Open"
Write-Host ''
Write-Host '  KP Academy - server locale avviato' -ForegroundColor Green
Write-Host "  App:    $url"
Write-Host '  Admin:  nell''app, accedendo come Giulia Rossi (amministratrice)'
Write-Host ''
Write-Host '  Lascia aperta questa finestra mentre usi l''app. Per fermare: chiudila o premi Ctrl+C.'
Write-Host ''
try { Start-Process $url } catch { Write-Host "  Apri nel browser: $url" }

try {
  while ($listener.IsListening) {
    $task = $listener.GetContextAsync()
    while (-not $task.AsyncWaitHandle.WaitOne(500)) { }   # attesa interrompibile con Ctrl+C
    $ctx = $task.GetAwaiter().GetResult()
    $req = $ctx.Request; $res = $ctx.Response
    try {
      $rel = [System.Uri]::UnescapeDataString($req.Url.AbsolutePath)
      if ($rel.EndsWith('/')) { $rel += 'index.html' }
      $path = [System.IO.Path]::GetFullPath((Join-Path $root ($rel.TrimStart('/').Replace('/', [string][System.IO.Path]::DirectorySeparatorChar))))
      $inside = $path.StartsWith($root + [System.IO.Path]::DirectorySeparatorChar, [System.StringComparison]::OrdinalIgnoreCase)
      if (-not $inside) {
        $res.StatusCode = 403
      } elseif (Test-Path -LiteralPath $path -PathType Container) {
        # cartella senza la barra finale (es. /admin): reindirizza a /admin/
        $res.StatusCode = 301; $res.RedirectLocation = $req.Url.AbsolutePath + '/' + $req.Url.Query
      } elseif (Test-Path -LiteralPath $path -PathType Leaf) {
        $bytes = [System.IO.File]::ReadAllBytes($path)
        $ext = [System.IO.Path]::GetExtension($path).ToLowerInvariant()
        $res.ContentType = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { 'application/octet-stream' }
        $res.AddHeader('Cache-Control', 'no-cache')
        $res.ContentLength64 = $bytes.Length
        if ($req.HttpMethod -ne 'HEAD') { $res.OutputStream.Write($bytes, 0, $bytes.Length) }
      } else {
        $res.StatusCode = 404
      }
      Write-Host ("  {0} {1} {2}" -f $res.StatusCode, $req.HttpMethod, $req.Url.AbsolutePath)
    } catch {
      try { $res.StatusCode = 500 } catch { }
    } finally {
      try { $res.Close() } catch { }
    }
  }
} finally {
  $listener.Stop(); $listener.Close()
}
