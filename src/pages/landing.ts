/**
 * BarberOps app shell (single page). Renders the mobile-first PWA shell; the
 * client script in /static/app.js handles routing, auth, and API calls.
 */
export function landingPage(): string {
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="theme-color" content="#1f2937" />
  <title>BarberOps — Buny Barber Shop</title>
  <link rel="manifest" href="/static/manifest.webmanifest" />
  <link rel="stylesheet" href="/static/style.css" />
  <link rel="icon" href="/static/icon.svg" type="image/svg+xml" />
</head>
<body>
  <div id="app" class="app-root" aria-live="polite">
    <div class="boot">
      <div class="boot-mark">BarberOps</div>
      <p class="muted">Memuat…</p>
    </div>
  </div>
  <noscript>BarberOps membutuhkan JavaScript untuk berjalan.</noscript>
  <script src="/static/app.js" defer></script>
</body>
</html>`
}
