<!DOCTYPE html>
<html lang="pt-BR">
    <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="csrf-token" content="{{ csrf_token() }}" />
        <title inertia>{{ config('app.name', 'CoelhoPDV') }}</title>
        <meta name="theme-color" content="#1e1b4b" />
        <meta name="application-name" content="CoelhoPDV" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="CoelhoPDV" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
        <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="icon" type="image/x-icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" type="image/png" sizes="32x32" href="/images/coelhopdv-favicon-32.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/images/coelhopdv-favicon-180.png" />
        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.tsx'])
        @inertiaHead
    </head>
    <body class="bg-violet-50 text-slate-900 antialiased selection:bg-violet-500/20 selection:text-violet-950">
        @inertia
        @if(app()->environment('production'))
            <script>
                if ('serviceWorker' in navigator) {
                    window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js'));
                }
            </script>
        @endif
    </body>
</html>
