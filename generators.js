/* ============================================================
   Web2App Studio - Project Generators (pure JS, no dependencies)
   Generates real, complete project files:
   - A standards-compliant installable PWA (manifest + SW + shell)
   - A complete Android Studio WebView project (Gradle + Java)
   Everything is generated client-side. Nothing is simulated.
   ============================================================ */
(function (root, factory) {
    const api = factory();
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.W2AGen = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
    'use strict';

    /* ---------- helpers ---------- */

    function escHtml(s) {
        return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function javaString(s) {
        /* encode as base64 so arbitrary user CSS/JS never breaks the Java source */
        const bytes = new TextEncoder().encode(String(s));
        let bin = '';
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        return btoa(bin);
    }

    function btoaPolyfill(bin) {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
        let out = '';
        for (let i = 0; i < bin.length; i += 3) {
            const a = bin.charCodeAt(i), b = bin.charCodeAt(i + 1), c = bin.charCodeAt(i + 2);
            out += chars[a >> 2] + chars[((a & 3) << 4) | ((b || 0) >> 4)];
            out += (i + 1 < bin.length) ? chars[((b & 15) << 2) | ((c || 0) >> 6)] : '=';
            out += (i + 2 < bin.length) ? chars[c & 63] : '=';
        }
        return out;
    }
    if (typeof btoa === 'undefined') { globalThis.btoa = btoaPolyfill; }

    function hostOf(url) {
        try { return new URL(url).hostname; } catch (e) { return 'example.com'; }
    }

    function sanitizePackageId(input, fallbackUrl) {
        let pkg = String(input || '').trim().toLowerCase();
        if (!/^[a-z][a-z0-9]*(\.[a-z][a-z0-9_]*)+$/i.test(pkg)) {
            const host = hostOf(fallbackUrl || 'example.com').replace(/^www\./, '');
            const parts = host.split('.').reverse().map(p => p.replace(/[^a-z0-9]/g, ''));
            pkg = 'com.' + parts.filter(Boolean).join('.');
            if (!/^([a-z][a-z0-9]*)(\.[a-z][a-z0-9_]*)+$/.test(pkg)) pkg = 'com.myapp.web';
        }
        return pkg;
    }

    function packageToPath(pkg) { return pkg.replace(/\./g, '/'); }

    function appSlug(name) {
        const s = String(name || 'my-app').trim().toLowerCase()
            .replace(/[\s_]+/g, '-').replace(/[^a-z0-9\u0600-\u06FF-]/g, '').replace(/-+/g, '-');
        return s || 'my-app';
    }

    function normalizeUrl(u) {
        u = String(u || '').trim();
        if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
        return u;
    }

    /* ---------- PWA generator ---------- */

    function pwaManifest(cfg) {
        const icons = [];
        for (const size of [72, 96, 128, 144, 152, 192, 384, 512]) {
            icons.push({ src: 'icons/icon-' + size + '.png', sizes: size + 'x' + size, type: 'image/png', purpose: 'any' });
        }
        icons.push({ src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' });
        icons.push({ src: 'icons/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' });
        return JSON.stringify({
            name: cfg.appName,
            short_name: cfg.shortName || cfg.appName,
            description: cfg.description || ('تطبيق ' + cfg.appName),
            id: './',
            start_url: './index.html',
            scope: './',
            display: cfg.theme.display === 'fullscreen' ? 'fullscreen' : 'standalone',
            orientation: cfg.theme.orientation === 'any' ? 'any' : cfg.theme.orientation,
            theme_color: cfg.theme.accent,
            background_color: cfg.theme.bg,
            lang: cfg.appLang || 'ar',
            dir: cfg.appDir || 'rtl',
            categories: ['utilities', 'productivity'],
            icons: icons
        }, null, 2);
    }

    function pwaShellHtml(cfg) {
        const url = normalizeUrl(cfg.url);
        return '<!DOCTYPE html>\n' +
'<html lang="' + (cfg.appLang || 'ar') + '" dir="' + (cfg.appDir || 'rtl') + '">\n' +
'<head>\n' +
'    <meta charset="UTF-8" />\n' +
'    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />\n' +
'    <title>' + escHtml(cfg.appName) + '</title>\n' +
'    <meta name="description" content="' + escHtml(cfg.description || ('تطبيق ' + cfg.appName)) + '" />\n' +
'    <meta name="theme-color" content="' + cfg.theme.accent + '" />\n' +
'    <link rel="manifest" href="manifest.json" />\n' +
'    <link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png" />\n' +
'    <link rel="apple-touch-icon" href="icons/icon-192.png" />\n' +
'    <meta name="apple-mobile-web-app-capable" content="yes" />\n' +
'    <meta name="apple-mobile-web-app-status-bar-style" content="' + (cfg.theme.statusbar === 'light' ? 'default' : 'black-translucent') + '" />\n' +
'    <meta name="apple-mobile-web-app-title" content="' + escHtml(cfg.shortName || cfg.appName) + '" />\n' +
'    <style>\n' +
'        * { margin:0; padding:0; box-sizing:border-box; }\n' +
'        html, body { height:100%; overflow:hidden; background:' + cfg.theme.bg + '; font-family:system-ui, "Cairo", sans-serif; }\n' +
'        #splash { position:fixed; inset:0; z-index:50; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:22px;\n' +
'            background:' + cfg.theme.bg + '; transition:opacity .45s ease, visibility .45s; }\n' +
'        #splash.hide { opacity:0; visibility:hidden; }\n' +
'        #splash img { width:96px; height:96px; border-radius:24px; box-shadow:0 12px 40px rgba(0,0,0,.35); animation:pop .6s cubic-bezier(.2,1.4,.4,1); }\n' +
'        @keyframes pop { from { transform:scale(.6); opacity:0; } }\n' +
'        #splash h1 { color:#fff; font-size:1.3rem; font-weight:700; }\n' +
'        .spinner { width:34px; height:34px; border-radius:50%; border:3px solid rgba(255,255,255,.15);\n' +
'            border-top-color:' + cfg.theme.accent + '; animation:spin 1s linear infinite; }\n' +
'        @keyframes spin { to { transform:rotate(360deg); } }\n' +
'        #frame { position:fixed; inset:0; width:100%; height:100%; border:0; background:#fff; }\n' +
'        #offline { position:fixed; inset:0; z-index:60; display:none; flex-direction:column; align-items:center; justify-content:center;\n' +
'            gap:18px; text-align:center; padding:32px; background:' + cfg.theme.bg + '; color:#fff; }\n' +
'        #offline.show { display:flex; }\n' +
'        #offline img { width:84px; height:84px; border-radius:20px; opacity:.9; }\n' +
'        #offline h2 { font-size:1.2rem; }\n' +
'        #offline p { color:rgba(255,255,255,.65); line-height:1.8; max-width:340px; }\n' +
'        #offline button, #offline a { border:0; cursor:pointer; padding:12px 34px; border-radius:14px; font-size:1rem; font-weight:700;\n' +
'            font-family:inherit; color:#fff; background:' + cfg.theme.accent + '; text-decoration:none; transition:transform .2s; }\n' +
'        #offline button:active, #offline a:active { transform:scale(.96); }\n' +
'        #offline .row { display:flex; gap:12px; flex-wrap:wrap; justify-content:center; }\n' +
'    </style>\n' +
'</head>\n' +
'<body>\n' +
'    <div id="splash">\n' +
'        <img src="icons/icon-192.png" alt="' + escHtml(cfg.appName) + '" />\n' +
'        <h1>' + escHtml(cfg.appName) + '</h1>\n' +
'        <div class="spinner"></div>\n' +
'    </div>\n' +
'    <div id="offline">\n' +
'        <img src="icons/icon-192.png" alt="" />\n' +
'        <h2>' + (cfg.appDir === 'ltr' ? 'No connection' : 'لا يوجد اتصال') + '</h2>\n' +
'        <p>' + (cfg.appDir === 'ltr'
            ? 'The page could not be loaded. Check your internet connection, or open the site directly in the browser.'
            : 'تعذر تحميل الصفحة داخل التطبيق. تحقق من اتصالك بالإنترنت، أو افتح الموقع مباشرة في المتصفح.') + '</p>\n' +
'        <div class="row">\n' +
'            <button id="retryBtn">' + (cfg.appDir === 'ltr' ? 'Retry' : 'إعادة المحاولة') + '</button>\n' +
'            <a id="openExternal" href="' + escHtml(url) + '" target="_blank" rel="noopener">' + (cfg.appDir === 'ltr' ? 'Open in browser' : 'فتح في المتصفح') + '</a>\n' +
'        </div>\n' +
'    </div>\n' +
'    <iframe id="frame" title="' + escHtml(cfg.appName) + '" allow="geolocation; camera; microphone; clipboard-write"></iframe>\n' +
'    <script>\n' +
'        var FRAME_URL = ' + JSON.stringify(url) + ';\n' +
'        var splash = document.getElementById("splash");\n' +
'        var frame = document.getElementById("frame");\n' +
'        var offline = document.getElementById("offline");\n' +
'        var splashMs = ' + (cfg.theme.splashMs || 1200) + ';\n' +
'        var startedAt = Date.now();\n' +
'        function hideSplash() {\n' +
'            var wait = Math.max(0, splashMs - (Date.now() - startedAt));\n' +
'            setTimeout(function () { splash.classList.add("hide"); }, wait);\n' +
'        }\n' +
'        function showOffline() { hideSplash(); offline.classList.add("show"); frame.style.visibility = "hidden"; }\n' +
'        function loadFrame() {\n' +
'            offline.classList.remove("show"); frame.style.visibility = "visible";\n' +
'            splash.classList.remove("hide"); startedAt = Date.now();\n' +
'            if (!navigator.onLine) { showOffline(); return; }\n' +
'            frame.src = FRAME_URL;\n' +
'        }\n' +
'        frame.addEventListener("load", hideSplash);\n' +
'        frame.addEventListener("error", showOffline);\n' +
'        document.getElementById("retryBtn").addEventListener("click", loadFrame);\n' +
'        window.addEventListener("offline", showOffline);\n' +
'        loadFrame();\n' +
'        setTimeout(hideSplash, splashMs + 6000); /* never trap the user on the splash */\n' +
'        if ("serviceWorker" in navigator) {\n' +
'            navigator.serviceWorker.register("sw.js").catch(function () {});\n' +
'        }\n' +
'    </' + 'script>\n' +
'</body>\n' +
'</html>\n';
    }

    function pwaServiceWorker(cfg) {
        const strategy = cfg.pwaCache === 'network-first' ? 'network-first' : 'cache-first';
        return '/* ' + cfg.appName + ' - Service Worker (generated by Web2App Studio) */\n' +
'var CACHE = "' + appSlug(cfg.appName) + '-v' + (cfg.versionCode || 1) + '";\n' +
'var SHELL = [\n' +
'    "./",\n' +
'    "./index.html",\n' +
'    "./manifest.json",\n' +
'    "./icons/icon-192.png",\n' +
'    "./icons/icon-512.png",\n' +
'    "./icons/icon-maskable-192.png",\n' +
'    "./icons/icon-maskable-512.png"\n' +
'];\n' +
'\n' +
'self.addEventListener("install", function (event) {\n' +
'    event.waitUntil(\n' +
'        caches.open(CACHE).then(function (cache) { return cache.addAll(SHELL); })\n' +
'            .then(function () { return self.skipWaiting(); })\n' +
'    );\n' +
'});\n' +
'\n' +
'self.addEventListener("activate", function (event) {\n' +
'    event.waitUntil(\n' +
'        caches.keys().then(function (keys) {\n' +
'            return Promise.all(keys.map(function (k) { return k === CACHE ? null : caches.delete(k); }));\n' +
'        }).then(function () { return self.clients.claim(); })\n' +
'    );\n' +
'});\n' +
'\n' +
'/* Strategy: ' + strategy + ' (same-origin shell assets only) */\n' +
'self.addEventListener("fetch", function (event) {\n' +
'    var url = new URL(event.request.url);\n' +
'    if (event.request.method !== "GET" || url.origin !== self.location.origin) return;\n' +
(strategy === 'network-first'
? '    event.respondWith(\n' +
'        fetch(event.request).then(function (res) {\n' +
'            var copy = res.clone();\n' +
'            caches.open(CACHE).then(function (c) { c.put(event.request, copy); });\n' +
'            return res;\n' +
'        }).catch(function () {\n' +
'            return caches.match(event.request).then(function (hit) {\n' +
'                return hit || caches.match("./index.html");\n' +
'            });\n' +
'        })\n' +
'    );\n'
: '    event.respondWith(\n' +
'        caches.match(event.request).then(function (hit) {\n' +
'            return hit || fetch(event.request).then(function (res) {\n' +
'                var copy = res.clone();\n' +
'                caches.open(CACHE).then(function (c) { c.put(event.request, copy); });\n' +
'                return res;\n' +
'            }).catch(function () { return caches.match("./index.html"); });\n' +
'        })\n' +
'    );\n') +
'});\n';
    }

    function pwaReadme(cfg) {
        const url = normalizeUrl(cfg.url);
        return '# ' + cfg.appName + ' (PWA)\n\n' +
'تطبيق ويب تقدمي (PWA) قابل للتثبيت، تم توليده بواسطة **Web2App Studio**.\n\n' +
'- الموقع المستهدف: ' + url + '\n' +
'- الإصدار: ' + (cfg.versionName || '1.0.0') + '\n\n' +
'## التشغيل والتثبيت\n\n' +
'1. ارفع محتويات هذا المجلد على أي استضافة ثابتة تعمل بـ HTTPS\n' +
'   (GitHub Pages أو Netlify أو Vercel أو أي سيرفر عندك).\n' +
'2. افتح الرابط في متصفح الهاتف.\n' +
'3. من قائمة المتصفح اختر **"إضافة إلى الشاشة الرئيسية" / Add to Home screen**.\n' +
'   سيظهر التطبيق بأيقونته ويعمل بملء الشاشة مثل أي تطبيق.\n\n' +
'## الحصول على ملف APK / AAB حقيقي\n\n' +
'أسهل طريقة بدون تثبيت أي برامج:\n\n' +
'1. بعد نشر الـ PWA على رابط HTTPS عام، افتح موقع **pwabuilder.com**.\n' +
'2. الصق رابط تطبيقك واضغط Start. الموقع يفحص الـ manifest والـ service worker\n' +
'   (هذا المشروع يجتاز الفحص لأنه يحتوي كل المتطلبات).\n' +
'3. اختر حزمة **Android** وحمّل ملف APK/AAB موقّع وجاهز للنشر على Google Play.\n\n' +
'## محتويات المشروع\n\n' +
'| الملف | الوظيفة |\n' +
'| --- | --- |\n' +
'| `index.html` | غلاف التطبيق: شاشة افتتاحية + عرض الموقع + صفحة عدم اتصال |\n' +
'| `manifest.json` | بيانات التثبيت (الاسم، الأيقونات، الألوان، وضع العرض) |\n' +
'| `sw.js` | Service worker للتخزين المؤقت وسرعة الفتح |\n' +
'| `icons/` | كل أحجام الأيقونات المطلوبة بما فيها maskable |\n\n' +
'## ملاحظة مهمة\n\n' +
'بعض المواقع تمنع فتحها داخل إطار (X-Frame-Options). في هذه الحالة سيعرض التطبيق\n' +
'صفحة بديلة فيها زر لفتح الموقع مباشرة. الحل الكامل لهذه المواقع هو مشروع أندرويد\n' +
'WebView الذي يولده Web2App Studio أيضا.\n';
    }

    function generatePWA(cfg, iconFiles) {
        const files = [];
        files.push({ name: 'index.html', data: pwaShellHtml(cfg) });
        files.push({ name: 'manifest.json', data: pwaManifest(cfg) });
        files.push({ name: 'sw.js', data: pwaServiceWorker(cfg) });
        files.push({ name: 'README.md', data: pwaReadme(cfg) });
        for (const f of iconFiles) {
            if (f.path.startsWith('icons/')) files.push({ name: f.path, data: f.bytes });
        }
        return files;
    }

    /* ---------- Android project generator ---------- */

    function androidManifest(cfg) {
        const p = cfg.perms;
        const uses = ['<uses-permission android:name="android.permission.INTERNET" />',
            '<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />'];
        if (p.location) {
            uses.push('<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />');
            uses.push('<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />');
        }
        if (p.camera) uses.push('<uses-permission android:name="android.permission.CAMERA" />');
        if (p.mic) uses.push('<uses-permission android:name="android.permission.RECORD_AUDIO" />');
        if (p.notifications) uses.push('<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />');
        if (p.camera) uses.push('<uses-feature android:name="android.hardware.camera" android:required="false" />');
        if (p.mic) uses.push('<uses-feature android:name="android.hardware.microphone" android:required="false" />');
        return '<?xml version="1.0" encoding="utf-8"?>\n' +
'<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n\n' +
'    ' + uses.join('\n    ') + '\n\n' +
'    <application\n' +
'        android:allowBackup="true"\n' +
'        android:icon="@mipmap/ic_launcher"\n' +
'        android:roundIcon="@mipmap/ic_launcher_round"\n' +
'        android:label="@string/app_name"\n' +
'        android:supportsRtl="true"\n' +
'        android:usesCleartextTraffic="' + (cfg.features.cleartext ? 'true' : 'false') + '"\n' +
'        android:hardwareAccelerated="true"\n' +
'        android:theme="@style/Theme.App">\n' +
'        <activity\n' +
'            android:name=".MainActivity"\n' +
'            android:exported="true"\n' +
'            android:launchMode="singleTask"\n' +
'            android:configChanges="orientation|screenSize|keyboardHidden|uiMode"\n' +
'            android:screenOrientation="' + (cfg.theme.orientation === 'portrait' ? 'portrait' : cfg.theme.orientation === 'landscape' ? 'landscape' : 'fullUser') + '">\n' +
'            <intent-filter>\n' +
'                <action android:name="android.intent.action.MAIN" />\n' +
'                <category android:name="android.intent.category.LAUNCHER" />\n' +
'            </intent-filter>\n' +
'        </activity>\n' +
'    </application>\n\n' +
'</manifest>\n';
    }

    function mainActivity(cfg) {
        const pkg = sanitizePackageId(cfg.packageId, cfg.url);
        const url = normalizeUrl(cfg.url);
        const f = cfg.features;
        const host = hostOf(url);
        const injectCss = f.injectCss && cfg.css && cfg.css.trim();
        const injectJs = f.injectJs && cfg.js && cfg.js.trim();
        const L = [];
        L.push('package ' + pkg + ';');
        L.push('');
        L.push('import android.Manifest;');
        L.push('import android.app.Activity;');
        L.push('import android.app.AlertDialog;');
        L.push('import android.app.DownloadManager;');
        L.push('import android.content.Context;');
        L.push('import android.content.Intent;');
        L.push('import android.content.pm.PackageManager;');
        L.push('import android.graphics.Bitmap;');
        L.push('import android.net.Uri;');
        L.push('import android.net.ConnectivityManager;');
        L.push('import android.net.NetworkInfo;');
        L.push('import android.os.Build;');
        L.push('import android.os.Bundle;');
        L.push('import android.os.Environment;');
        L.push('import android.util.Base64;');
        L.push('import android.view.View;');
        L.push('import android.view.Window;');
        L.push('import android.view.WindowInsets;');
        L.push('import android.view.WindowInsetsController;');
        L.push('import android.webkit.CookieManager;');
        L.push('import android.webkit.DownloadListener;');
        L.push('import android.webkit.GeolocationPermissions;');
        L.push('import android.webkit.JavascriptInterface;');
        L.push('import android.webkit.PermissionRequest;');
        L.push('import android.webkit.URLUtil;');
        L.push('import android.webkit.ValueCallback;');
        L.push('import android.webkit.WebChromeClient;');
        L.push('import android.webkit.WebResourceRequest;');
        L.push('import android.webkit.WebSettings;');
        L.push('import android.webkit.WebView;');
        L.push('import android.webkit.WebViewClient;');
        L.push('import android.widget.FrameLayout;');
        L.push('import android.widget.ProgressBar;');
        L.push('import android.view.ViewGroup;');
        L.push('import android.graphics.Color;');
        if (f.pullRefresh) L.push('import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;');
        L.push('');
        L.push('/**');
        L.push(' * ' + cfg.appName + ' - WebView app generated by Web2App Studio.');
        L.push(' * Target: ' + url);
        L.push(' */');
        L.push('public class MainActivity extends Activity {');
        L.push('');
        L.push('    private static final String START_URL = ' + javaToJavaString(url) + ';');
        L.push('    private WebView webView;');
        L.push('    private ProgressBar progressBar;');
        if (f.pullRefresh) L.push('    private SwipeRefreshLayout swipeRefresh;');
        if (f.fileUpload) {
            L.push('    private ValueCallback<Uri[]> filePathCallback;');
            L.push('    private static final int FILE_CHOOSER_REQUEST = 1001;');
        }
        if (cfg.perms.location || cfg.perms.camera || cfg.perms.mic || cfg.perms.notifications) {
            L.push('    private static final int PERMISSIONS_REQUEST = 1002;');
            L.push('    private PermissionRequest pendingPermissionRequest;');
            L.push('    private GeolocationPermissions.Callback pendingGeoCallback;');
            L.push('    private String pendingGeoOrigin;');
        }
        L.push('');
        L.push('    @Override');
        L.push('    protected void onCreate(Bundle savedInstanceState) {');
        L.push('        super.onCreate(savedInstanceState);');
        L.push('        getWindow().setStatusBarColor(Color.parseColor(' + javaToJavaString(cfg.theme.bg) + '));');
        L.push('        getWindow().setNavigationBarColor(Color.parseColor(' + javaToJavaString(cfg.theme.bg) + '));');
        if (cfg.theme.display === 'fullscreen') {
            L.push('        enterFullscreen();');
        }
        L.push('');
        L.push('        FrameLayout root = new FrameLayout(this);');
        L.push('        webView = new WebView(this);');
        L.push('        webView.setLayoutParams(new FrameLayout.LayoutParams(');
        L.push('                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));');
        if (f.pullRefresh) {
            L.push('        swipeRefresh = new SwipeRefreshLayout(this);');
            L.push('        swipeRefresh.addView(webView);');
            L.push('        swipeRefresh.setColorSchemeColors(Color.parseColor(' + javaToJavaString(cfg.theme.accent) + '));');
            L.push('        swipeRefresh.setOnRefreshListener(new SwipeRefreshLayout.OnRefreshListener() {');
            L.push('            @Override public void onRefresh() { webView.reload(); }');
            L.push('        });');
            L.push('        root.addView(swipeRefresh);');
        } else {
            L.push('        root.addView(webView);');
        }
        L.push('');
        L.push('        progressBar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);');
        L.push('        FrameLayout.LayoutParams pbParams = new FrameLayout.LayoutParams(');
        L.push('                ViewGroup.LayoutParams.MATCH_PARENT, 6);');
        L.push('        progressBar.setLayoutParams(pbParams);');
        L.push('        progressBar.setMax(100);');
        L.push('        progressBar.getProgressDrawable().setColorFilter(');
        L.push('                Color.parseColor(' + javaToJavaString(cfg.theme.accent) + '), android.graphics.PorterDuff.Mode.SRC_IN);');
        L.push('        root.addView(progressBar);');
        L.push('        setContentView(root);');
        L.push('');
        L.push('        setupWebView();');
        L.push('        webView.addJavascriptInterface(new NativeBridge(), "AndroidApp");');
        L.push('');
        L.push('        if (savedInstanceState != null) {');
        L.push('            webView.restoreState(savedInstanceState);');
        L.push('        } else {');
        L.push('            webView.loadUrl(START_URL);');
        L.push('        }');
        L.push('    }');
        L.push('');
        L.push('    private void setupWebView() {');
        L.push('        WebSettings s = webView.getSettings();');
        L.push('        s.setJavaScriptEnabled(' + (f.js ? 'true' : 'false') + ');');
        L.push('        s.setDomStorageEnabled(' + (f.dom ? 'true' : 'false') + ');');
        L.push('        s.setDatabaseEnabled(true);');
        L.push('        s.setLoadWithOverviewMode(true);');
        L.push('        s.setUseWideViewPort(true);');
        L.push('        s.setMediaPlaybackRequiresUserGesture(false);');
        L.push('        s.setAllowFileAccess(' + (f.fileUpload ? 'true' : 'false') + ');');
        L.push('        s.setAllowContentAccess(true);');
        if (f.zoom) {
            L.push('        s.setBuiltInZoomControls(true);');
            L.push('        s.setDisplayZoomControls(false);');
        }
        if (f.offlinePage) {
            L.push('        s.setCacheMode(WebSettings.LOAD_DEFAULT);');
        } else {
            L.push('        s.setCacheMode(WebSettings.LOAD_DEFAULT);');
        }
        if (f.customUA && cfg.uaSuffix && cfg.uaSuffix.trim()) {
            L.push('        s.setUserAgentString(s.getUserAgentString() + " " + ' + javaToJavaString(cfg.uaSuffix.trim()) + ');');
        }
        L.push('        CookieManager.getInstance().setAcceptCookie(true);');
        L.push('        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);');
        L.push('');
        L.push('        webView.setWebViewClient(new WebViewClient() {');
        L.push('            @Override');
        L.push('            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {');
        L.push('                Uri uri = request.getUrl();');
        L.push('                String scheme = uri.getScheme() == null ? "" : uri.getScheme();');
        L.push('                if (!scheme.equals("http") && !scheme.equals("https")) {');
        L.push('                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); } catch (Exception ignored) {}');
        L.push('                    return true;');
        L.push('                }');
        L.push('                String host = uri.getHost() == null ? "" : uri.getHost();');
        L.push('                if (host.equals(' + javaToJavaString(host) + ') || host.endsWith(' + javaToJavaString('.' + host) + ')) {');
        L.push('                    return false;');
        L.push('                }');
        if (f.externalPolicy === 'app') {
            L.push('                return false;');
        } else {
            L.push('                try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); } catch (Exception ignored) {}');
            L.push('                return true;');
        }
        L.push('            }');
        L.push('');
        L.push('            @Override');
        L.push('            public void onPageStarted(WebView view, String url, Bitmap favicon) {');
        L.push('                progressBar.setVisibility(View.VISIBLE);');
        L.push('                super.onPageStarted(view, url, favicon);');
        L.push('            }');
        L.push('');
        L.push('            @Override');
        L.push('            public void onPageFinished(WebView view, String url) {');
        L.push('                progressBar.setVisibility(View.GONE);');
        if (f.pullRefresh) L.push('                if (swipeRefresh != null) swipeRefresh.setRefreshing(false);');
        if (injectCss) {
            L.push('                injectCss(view);');
        }
        if (injectJs) {
            L.push('                injectJs(view);');
        }
        L.push('                super.onPageFinished(view, url);');
        L.push('            }');
        L.push('');
        if (f.offlinePage) {
            L.push('            @Override');
            L.push('            public void onReceivedError(WebView view, WebResourceRequest request,');
            L.push('                    android.webkit.WebResourceError error) {');
            L.push('                if (request.isForMainFrame() && !isOnline()) {');
            L.push('                    view.loadUrl("file:///android_asset/offline.html");');
            L.push('                }');
            L.push('            }');
            L.push('');
        }
        L.push('        });');
        L.push('');
        L.push('        webView.setWebChromeClient(new WebChromeClient() {');
        L.push('            @Override');
        L.push('            public void onProgressChanged(WebView view, int newProgress) {');
        L.push('                progressBar.setProgress(newProgress);');
        L.push('                if (newProgress >= 100) progressBar.setVisibility(View.GONE);');
        L.push('            }');
        if (f.fileUpload) {
            L.push('');
            L.push('            @Override');
            L.push('            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,');
            L.push('                    FileChooserParams params) {');
            L.push('                filePathCallback = callback;');
            L.push('                Intent intent = params.createIntent();');
            L.push('                try { startActivityForResult(intent, FILE_CHOOSER_REQUEST); }');
            L.push('                catch (Exception e) { filePathCallback = null; return false; }');
            L.push('                return true;');
            L.push('            }');
        }
        if (cfg.perms.location) {
            L.push('');
            L.push('            @Override');
            L.push('            public void onGeolocationPermissionsShowPrompt(String origin,');
            L.push('                    GeolocationPermissions.Callback callback) {');
            L.push('                if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) {');
            L.push('                    callback.invoke(origin, true, false);');
            L.push('                } else {');
            L.push('                    pendingGeoCallback = callback;');
            L.push('                    pendingGeoOrigin = origin;');
            L.push('                    requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,');
            L.push('                            Manifest.permission.ACCESS_COARSE_LOCATION}, PERMISSIONS_REQUEST);');
            L.push('                }');
            L.push('            }');
        }
        if (cfg.perms.camera || cfg.perms.mic) {
            L.push('');
            L.push('            @Override');
            L.push('            public void onPermissionRequest(final PermissionRequest request) {');
            L.push('                final java.util.List<String> needed = new java.util.ArrayList<>();');
            L.push('                for (String res : request.getResources()) {');
            L.push('                    if (res.equals(PermissionRequest.RESOURCE_VIDEO_CAPTURE) &&');
            L.push('                            checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {');
            L.push('                        needed.add(Manifest.permission.CAMERA);');
            L.push('                    }');
            L.push('                    if (res.equals(PermissionRequest.RESOURCE_AUDIO_CAPTURE) &&');
            L.push('                            checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {');
            L.push('                        needed.add(Manifest.permission.RECORD_AUDIO);');
            L.push('                    }');
            L.push('                }');
            L.push('                if (needed.isEmpty()) {');
            L.push('                    request.grant(request.getResources());');
            L.push('                } else {');
            L.push('                    pendingPermissionRequest = request;');
            L.push('                    requestPermissions(needed.toArray(new String[0]), PERMISSIONS_REQUEST);');
            L.push('                }');
            L.push('            }');
        }
        L.push('        });');
        if (f.downloads) {
            L.push('');
            L.push('        webView.setDownloadListener(new DownloadListener() {');
            L.push('            @Override');
            L.push('            public void onDownloadStart(String url, String userAgent, String contentDisposition,');
            L.push('                    String mimeType, long contentLength) {');
            L.push('                try {');
            L.push('                    DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));');
            L.push('                    req.setMimeType(mimeType);');
            L.push('                    req.addRequestHeader("User-Agent", userAgent);');
            L.push('                    req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);');
            L.push('                    req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,');
            L.push('                            URLUtil.guessFileName(url, contentDisposition, mimeType));');
            L.push('                    DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);');
            L.push('                    if (dm != null) dm.enqueue(req);');
            L.push('                } catch (Exception ignored) {}');
            L.push('            }');
            L.push('        });');
        }
        if (cfg.perms.notifications) {
            L.push('');
            L.push('        if (Build.VERSION.SDK_INT >= 33 &&');
            L.push('                checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {');
            L.push('            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, PERMISSIONS_REQUEST);');
            L.push('        }');
        }
        L.push('    }');
        L.push('');
        if (injectCss) {
            L.push('    private void injectCss(WebView view) {');
            L.push('        String css = new String(Base64.decode(' + javaToJavaString(javaString(cfg.css)) + ', Base64.DEFAULT));');
            L.push('        String escaped = css.replace("\\\\", "\\\\\\\\").replace("\'", "\\\\\'")');
            L.push('                .replace("\\n", "\\\\n").replace("\\r", "");');
            L.push('        String js = "var st=document.createElement(\'style\');st.textContent=\'" + escaped');
            L.push('                + "\';document.head.appendChild(st);";');
            L.push('        view.evaluateJavascript(js, null);');
            L.push('    }');
            L.push('');
        }
        if (injectJs) {
            L.push('    private void injectJs(WebView view) {');
            L.push('        String code = new String(Base64.decode(' + javaToJavaString(javaString(cfg.js)) + ', Base64.DEFAULT));');
            L.push('        view.evaluateJavascript(code, null);');
            L.push('    }');
            L.push('');
        }
        L.push('    private boolean isOnline() {');
        L.push('        ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);');
        L.push('        NetworkInfo info = cm == null ? null : cm.getActiveNetworkInfo();');
        L.push('        return info != null && info.isConnected();');
        L.push('    }');
        L.push('');
        L.push('    public class NativeBridge {');
        L.push('        @JavascriptInterface');
        L.push('        public void reload() {');
        L.push('            runOnUiThread(new Runnable() { @Override public void run() { webView.loadUrl(START_URL); } });');
        L.push('        }');
        L.push('        @JavascriptInterface');
        L.push('        public void openExternal(String url) {');
        L.push('            try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception ignored) {}');
        L.push('        }');
        L.push('    }');
        L.push('');
        if (cfg.theme.display === 'fullscreen') {
            L.push('    private void enterFullscreen() {');
            L.push('        if (Build.VERSION.SDK_INT >= 30) {');
            L.push('            getWindow().setDecorFitsSystemWindows(false);');
            L.push('            WindowInsetsController c = getWindow().getInsetsController();');
            L.push('            if (c != null) {');
            L.push('                c.hide(WindowInsets.Type.systemBars());');
            L.push('                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);');
            L.push('            }');
            L.push('        } else {');
            L.push('            getWindow().getDecorView().setSystemUiVisibility(');
            L.push('                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN');
            L.push('                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE');
            L.push('                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);');
            L.push('        }');
            L.push('    }');
            L.push('');
        }
        if (f.fileUpload) {
            L.push('    @Override');
            L.push('    protected void onActivityResult(int requestCode, int resultCode, Intent data) {');
            L.push('        super.onActivityResult(requestCode, resultCode, data);');
            L.push('        if (requestCode == FILE_CHOOSER_REQUEST && filePathCallback != null) {');
            L.push('            Uri[] results = WebChromeClient.FileChooserParams.parseResult(resultCode, data);');
            L.push('            filePathCallback.onReceiveValue(results);');
            L.push('            filePathCallback = null;');
            L.push('        }');
            L.push('    }');
            L.push('');
        }
        if (cfg.perms.location || cfg.perms.camera || cfg.perms.mic) {
            L.push('    @Override');
            L.push('    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {');
            L.push('        super.onRequestPermissionsResult(requestCode, permissions, grantResults);');
            L.push('        if (requestCode != PERMISSIONS_REQUEST) return;');
            L.push('        boolean granted = true;');
            L.push('        for (int r : grantResults) if (r != PackageManager.PERMISSION_GRANTED) granted = false;');
            if (cfg.perms.location) {
                L.push('        if (pendingGeoCallback != null) {');
                L.push('            pendingGeoCallback.invoke(pendingGeoOrigin, granted, false);');
                L.push('            pendingGeoCallback = null;');
                L.push('        }');
            }
            if (cfg.perms.camera || cfg.perms.mic) {
                L.push('        if (pendingPermissionRequest != null) {');
                L.push('            if (granted) pendingPermissionRequest.grant(pendingPermissionRequest.getResources());');
                L.push('            else pendingPermissionRequest.deny();');
                L.push('            pendingPermissionRequest = null;');
                L.push('        }');
            }
            L.push('    }');
            L.push('');
        }
        L.push('    @Override');
        L.push('    public void onBackPressed() {');
        L.push('        if (webView != null && webView.canGoBack()) {');
        L.push('            webView.goBack();');
        if (f.backConfirm) {
            L.push('        } else {');
            L.push('            new AlertDialog.Builder(this)');
            L.push('                    .setMessage(' + javaToJavaString(cfg.appDir === 'ltr' ? 'Exit the app?' : 'هل تريد الخروج من التطبيق؟') + ')');
            L.push('                    .setPositiveButton(' + javaToJavaString(cfg.appDir === 'ltr' ? 'Exit' : 'خروج') + ', (d, w) -> finish())');
            L.push('                    .setNegativeButton(' + javaToJavaString(cfg.appDir === 'ltr' ? 'Stay' : 'بقاء') + ', null)');
            L.push('                    .show();');
        }
        L.push('        } else {');
        L.push('            super.onBackPressed();');
        L.push('        }');
        L.push('    }');
        L.push('');
        L.push('    @Override');
        L.push('    protected void onSaveInstanceState(Bundle outState) {');
        L.push('        super.onSaveInstanceState(outState);');
        L.push('        webView.saveState(outState);');
        L.push('    }');
        L.push('');
        L.push('    @Override');
        L.push('    protected void onDestroy() {');
        L.push('        if (webView != null) {');
        L.push('            webView.destroy();');
        L.push('        }');
        L.push('        super.onDestroy();');
        L.push('    }');
        L.push('}');
        L.push('');
        return L.join('\n');
    }

    function javaToJavaString(s) {
        return '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '') + '"';
    }

    function androidOfflineHtml(cfg) {
        return '<!DOCTYPE html>\n<html lang="' + (cfg.appLang || 'ar') + '" dir="' + (cfg.appDir || 'rtl') + '">\n<head>\n' +
'<meta charset="UTF-8" />\n<meta name="viewport" content="width=device-width, initial-scale=1.0" />\n' +
'<title>' + escHtml(cfg.appName) + '</title>\n<style>\n' +
'body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;' +
'background:' + cfg.theme.bg + ';color:#fff;font-family:system-ui,sans-serif;text-align:center;padding:32px;}\n' +
'h2{font-size:1.25rem;margin:0;}p{color:rgba(255,255,255,.65);line-height:1.8;margin:0;max-width:320px;}\n' +
'button{border:0;padding:13px 38px;border-radius:14px;font-size:1rem;font-weight:700;color:#fff;background:' + cfg.theme.accent + ';}\n' +
'</style>\n</head>\n<body>\n' +
'<h2>' + (cfg.appDir === 'ltr' ? 'No internet connection' : 'لا يوجد اتصال بالإنترنت') + '</h2>\n' +
'<p>' + (cfg.appDir === 'ltr' ? 'Check your connection and try again.' : 'تحقق من اتصالك بالإنترنت ثم حاول مرة أخرى.') + '</p>\n' +
'<button onclick="AndroidApp.reload()">' + (cfg.appDir === 'ltr' ? 'Retry' : 'إعادة المحاولة') + '</button>\n' +
'</body>\n</html>\n';
    }

    function androidBuildFiles(cfg) {
        const pkg = sanitizePackageId(cfg.packageId, cfg.url);
        const files = [];
        files.push({ name: 'settings.gradle', data:
            'pluginManagement {\n    repositories {\n        google()\n        mavenCentral()\n        gradlePluginPortal()\n    }\n}\n' +
            'dependencyResolutionManagement {\n    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)\n' +
            '    repositories {\n        google()\n        mavenCentral()\n    }\n}\n' +
            'rootProject.name = ' + groovyString(appSlug(cfg.appName)) + '\ninclude \':app\'\n' });
        files.push({ name: 'build.gradle', data:
            '// Top-level build file (generated by Web2App Studio)\n' +
            'plugins {\n    id \'com.android.application\' version \'8.5.2\' apply false\n}\n' });
        files.push({ name: 'gradle.properties', data:
            'org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8\n' +
            'android.useAndroidX=true\nandroid.nonTransitiveRClass=true\n' });
        files.push({ name: 'gradle/wrapper/gradle-wrapper.properties', data:
            'distributionBase=GRADLE_USER_HOME\ndistributionPath=wrapper/dists\n' +
            'distributionUrl=https\\://services.gradle.org/distributions/gradle-8.9-bin.zip\n' +
            'networkTimeout=10000\nvalidateDistributionUrl=true\nzipStoreBase=GRADLE_USER_HOME\nzipStorePath=wrapper/dists\n' });
        files.push({ name: 'app/build.gradle', data:
            'plugins {\n    id \'com.android.application\'\n}\n\n' +
            'android {\n' +
            '    namespace ' + groovyString(pkg) + '\n' +
            '    compileSdk 34\n\n' +
            '    defaultConfig {\n' +
            '        applicationId ' + groovyString(pkg) + '\n' +
            '        minSdk 24\n' +
            '        targetSdk 34\n' +
            '        versionCode ' + (parseInt(cfg.versionCode, 10) || 1) + '\n' +
            '        versionName ' + groovyString(cfg.versionName || '1.0.0') + '\n' +
            '    }\n\n' +
            '    buildTypes {\n        release {\n            minifyEnabled true\n            shrinkResources true\n            proguardFiles getDefaultProguardFile(\'proguard-android-optimize.txt\'), \'proguard-rules.pro\'\n' +
            '        }\n        debug {\n            minifyEnabled false\n        }\n    }\n\n' +
            '    compileOptions {\n        sourceCompatibility JavaVersion.VERSION_17\n        targetCompatibility JavaVersion.VERSION_17\n    }\n}\n\n' +
            'dependencies {\n' + (cfg.features.pullRefresh ?
            '    implementation \'androidx.swiperefreshlayout:swiperefreshlayout:1.1.0\'\n' : '') +
            '}\n' });
        files.push({ name: 'app/proguard-rules.pro', data:
            '# Keep the JavaScript bridge\n' +
            '-keepclassmembers class ' + pkg + '.MainActivity$NativeBridge {\n    public *;\n}\n' +
            '-keepattributes JavascriptInterface\n' });
        files.push({ name: '.gitignore', data:
            '*.iml\n.gradle/\n/local.properties\n/.idea/\n.DS_Store\n/build/\n/app/build/\n/captures\n.externalNativeBuild\n.cxx\n' });
        return files;
    }

    function groovyString(s) { return '"' + String(s).replace(/"/g, '\\"') + '"'; }

    function androidResFiles(cfg) {
        const files = [];
        files.push({ name: 'app/src/main/res/values/strings.xml', data:
            '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n' +
            '    <string name="app_name">' + escXml(cfg.appName) + '</string>\n</resources>\n' });
        files.push({ name: 'app/src/main/res/values/colors.xml', data:
            '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n' +
            '    <color name="app_bg">' + cfg.theme.bg + '</color>\n' +
            '    <color name="app_accent">' + cfg.theme.accent + '</color>\n' +
            '    <color name="ic_launcher_background">' + cfg.theme.bg + '</color>\n</resources>\n' });
        files.push({ name: 'app/src/main/res/values/themes.xml', data:
            '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n' +
            '    <style name="Theme.App" parent="android:Theme.Material.Light.NoActionBar">\n' +
            '        <item name="android:windowBackground">@drawable/splash_bg</item>\n' +
            '        <item name="android:statusBarColor">@color/app_bg</item>\n' +
            '        <item name="android:navigationBarColor">@color/app_bg</item>\n' +
            '        <item name="android:windowLightStatusBar">' + (cfg.theme.statusbar === 'light' ? 'true' : 'false') + '</item>\n' +
            '    </style>\n</resources>\n' });
        files.push({ name: 'app/src/main/res/drawable/splash_bg.xml', data:
            '<?xml version="1.0" encoding="utf-8"?>\n' +
            '<layer-list xmlns:android="http://schemas.android.com/apk/res/android">\n' +
            '    <item android:drawable="@color/app_bg" />\n' +
            '    <item>\n' +
            '        <bitmap android:src="@mipmap/ic_launcher" android:gravity="center" />\n' +
            '    </item>\n' +
            '</layer-list>\n' });
        files.push({ name: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml', data:
            '<?xml version="1.0" encoding="utf-8"?>\n' +
            '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n' +
            '    <background android:drawable="@color/ic_launcher_background" />\n' +
            '    <foreground android:drawable="@mipmap/ic_launcher_foreground" />\n' +
            '</adaptive-icon>\n' });
        files.push({ name: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml', data:
            '<?xml version="1.0" encoding="utf-8"?>\n' +
            '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n' +
            '    <background android:drawable="@color/ic_launcher_background" />\n' +
            '    <foreground android:drawable="@mipmap/ic_launcher_foreground" />\n' +
            '</adaptive-icon>\n' });
        return files;
    }

    function escXml(s) {
        return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/'/g, '&apos;').replace(/"/g, '&quot;');
    }

    function androidReadme(cfg) {
        const pkg = sanitizePackageId(cfg.packageId, cfg.url);
        const url = normalizeUrl(cfg.url);
        return '# ' + cfg.appName + ' - تطبيق أندرويد\n\n' +
'مشروع Android Studio كامل (WebView) تم توليده بواسطة **Web2App Studio**.\n\n' +
'- الموقع: ' + url + '\n' +
'- الحزمة: `' + pkg + '`\n' +
'- الإصدار: ' + (cfg.versionName || '1.0.0') + ' (' + (parseInt(cfg.versionCode, 10) || 1) + ')\n\n' +
'## بناء ملف APK (خطوتان)\n\n' +
'1. افتح هذا المجلد في **Android Studio** (تحميل مجاني من developer.android.com/studio).\n' +
'   عند أول فتح سيقوم بتنزيل Gradle تلقائيا، انتظر انتهاء المزامنة.\n' +
'2. من القائمة: **Build > Build App Bundle(s) / APK(s) > Build APK(s)**.\n' +
'   ستجد الملف النهائي في `app/build/outputs/apk/debug/app-debug.apk` جاهزا للتثبيت.\n\n' +
'للنشر على Google Play استخدم **Build > Generate Signed App Bundle / APK**\n' +
'وأنشئ ملف توقيع خاصا بك (مجانا من داخل Android Studio).\n\n' +
'## بدون تثبيت أي برامج؟\n\n' +
'ولّد من Web2App Studio حزمة **PWA**، ارفعها على أي استضافة HTTPS،\n' +
'ثم افتح **pwabuilder.com** والصق الرابط لتحصل على APK/AAB موقّع خلال دقائق.\n\n' +
'## مميزات هذا المشروع\n\n' +
'- شاشة افتتاحية بألوان التطبيق وأيقونته\n' +
'- شريط تقدم أثناء تحميل الصفحات\n' +
'- التنقل يبقى داخل التطبيق، والروابط الخارجية تفتح في المتصفح\n' +
(cfg.features.pullRefresh ? '- سحب للأسفل لتحديث الصفحة\n' : '') +
(cfg.features.downloads ? '- تنزيل الملفات عبر مدير التنزيلات\n' : '') +
(cfg.features.fileUpload ? '- دعم رفع الملفات من داخل الموقع\n' : '') +
(cfg.perms.location ? '- دعم تحديد الموقع الجغرافي (مع طلب الإذن)\n' : '') +
(cfg.perms.camera || cfg.perms.mic ? '- دعم الكاميرا والميكروفون داخل الصفحات (مع طلب الإذن)\n' : '') +
(cfg.features.offlinePage ? '- صفحة "لا يوجد اتصال" مخصصة مع زر إعادة المحاولة\n' : '') +
(cfg.features.backConfirm ? '- تأكيد قبل الخروج عند زر الرجوع\n' : '') +
(cfg.features.injectCss ? '- حقن CSS مخصص داخل الصفحات\n' : '') +
(cfg.features.injectJs ? '- حقن JavaScript مخصص داخل الصفحات\n' : '') +
'- أيقونات متكيفة (Adaptive icons) بكل الكثافات\n';
    }

    function generateAndroid(cfg, iconFiles) {
        const pkg = sanitizePackageId(cfg.packageId, cfg.url);
        const javaPath = 'app/src/main/java/' + packageToPath(pkg) + '/MainActivity.java';
        const files = [];
        files.push({ name: 'README.md', data: androidReadme(cfg) });
        files.push({ name: 'app/src/main/AndroidManifest.xml', data: androidManifest(cfg) });
        files.push({ name: javaPath, data: mainActivity(cfg) });
        for (const f of androidResFiles(cfg)) files.push(f);
        for (const f of androidBuildFiles(cfg)) files.push(f);
        if (cfg.features.offlinePage) {
            files.push({ name: 'app/src/main/assets/offline.html', data: androidOfflineHtml(cfg) });
        }
        for (const f of iconFiles) {
            if (f.path.startsWith('app/')) files.push({ name: f.path, data: f.bytes });
        }
        return files;
    }

    return {
        generatePWA: generatePWA,
        generateAndroid: generateAndroid,
        pwaManifest: pwaManifest,
        sanitizePackageId: sanitizePackageId,
        normalizeUrl: normalizeUrl,
        hostOf: hostOf,
        appSlug: appSlug,
        escHtml: escHtml
    };
});
