/* Web2App APK Factory - project generator driver (Node, runs in GitHub Actions).
   Reuses the exact proven generators.js from Web2App Studio. */
'use strict';
const fs = require('fs');
const path = require('path');
const W2AGen = require('./generators.js');

const envB = (k, d) => String(process.env[k] || d || 'false') === 'true';

const cfg = {
    url: process.env.INPUT_URL || 'https://example.com',
    appName: process.env.INPUT_APP_NAME || 'My App',
    shortName: process.env.INPUT_APP_NAME || 'My App',
    description: 'تطبيق ' + (process.env.INPUT_APP_NAME || 'My App'),
    packageId: process.env.INPUT_PACKAGE_ID || 'com.example.myapp',
    versionName: process.env.INPUT_VERSION_NAME || '1.0.0',
    versionCode: parseInt(process.env.INPUT_VERSION_CODE || '1', 10) || 1,
    appLang: 'ar',
    appDir: 'rtl',
    theme: {
        bg: process.env.INPUT_BG_COLOR || '#0b0d12',
        accent: process.env.INPUT_ACCENT_COLOR || '#6c5ce7',
        display: process.env.INPUT_DISPLAY || 'standalone',
        orientation: process.env.INPUT_ORIENTATION || 'any',
        splashMs: 1200,
        statusbar: 'dark'
    },
    perms: {
        location: envB('INPUT_PERM_LOCATION'),
        camera: envB('INPUT_PERM_CAMERA'),
        mic: envB('INPUT_PERM_MIC'),
        notifications: envB('INPUT_PERM_NOTIFICATIONS')
    },
    features: {
        js: true, dom: true, zoom: false,
        fileUpload: envB('INPUT_FEAT_FILE_UPLOAD', 'true'),
        downloads: envB('INPUT_FEAT_DOWNLOADS', 'true'),
        pullRefresh: envB('INPUT_FEAT_PULL_REFRESH', 'true'),
        offlinePage: true,
        backConfirm: envB('INPUT_FEAT_BACK_CONFIRM'),
        injectCss: false, injectJs: false, customUA: false,
        cleartext: envB('INPUT_FEAT_CLEARTEXT'),
        externalPolicy: 'browser'
    },
    css: '', js: '', uaSuffix: '', pwaCache: 'cache-first'
};

function walk(dir, prefix, out) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p, prefix + e.name + '/', out);
        else out.push({ path: prefix + e.name, bytes: fs.readFileSync(p) });
    }
}

const iconFiles = [];
walk(path.join(__dirname, 'project-icons'), '', iconFiles);
console.log('Icons collected: ' + iconFiles.length);

const files = W2AGen.generateAndroid(cfg, iconFiles);
fs.rmSync(path.join(__dirname, 'project'), { recursive: true, force: true });
for (const f of files) {
    const dest = path.join(__dirname, 'project', f.name || f.path);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, f.data || f.bytes);
}
console.log('Project generated: ' + files.length + ' files');
