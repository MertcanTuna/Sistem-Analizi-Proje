'use strict';

/**
 * İsteğe bağlı sıfır-bağımlılıklı yerel test sunucusu (http://localhost:3000).
 * Canlı sitede (Vercel) bu dosya kullanılmaz; Vercel public/ ve api/ klasörlerini doğrudan çalıştırır.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const API_DIR = path.join(ROOT, 'api');
const PORT = Number(process.env.PORT) || 3000;

function loadEnvFile(filename) {
    const full = path.join(ROOT, filename);
    if (!fs.existsSync(full)) return;
    const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eq = trimmed.indexOf('=');
        if (eq === -1) continue;
        const key = trimmed.slice(0, eq).trim();
        let val = trimmed.slice(eq + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.slice(1, -1);
        }
        if (key && !process.env[key]) {
            process.env[key] = val;
        }
    }
}

loadEnvFile('.env.local');
loadEnvFile('.env');

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.ico': 'image/x-icon'
};

const ALLOWED_API = new Set(['auth', 'shell', 'sync', 'urunler', 'stok', 'talepler', 'personeller', 'raflar', 'karantina', 'rapor']);

const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = reqUrl.pathname;

    if (pathname.startsWith('/api/')) {
        const endpoint = pathname.slice('/api/'.length).replace(/\/+$/, '');
        if (!ALLOWED_API.has(endpoint)) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ error: 'API uç noktası bulunamadı.' }));
            return;
        }
        try {
            const handlerPath = path.join(API_DIR, `${endpoint}.js`);
            const handler = require(handlerPath);
            await handler(req, res);
        } catch (err) {
            console.error('[LOCAL API ERROR]', err);
            if (!res.writableEnded) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({ error: 'Yerel API çalışma hatası.' }));
            }
        }
        return;
    }

    const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const safePath = path.normalize(path.join(PUBLIC_DIR, rel));
    if (!safePath.startsWith(PUBLIC_DIR) || !fs.existsSync(safePath) || fs.statSync(safePath).isDirectory()) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.end('404 - Dosya bulunamadı');
        return;
    }

    const ext = path.extname(safePath).toLowerCase();
    res.statusCode = 200;
    res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    fs.createReadStream(safePath).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
    console.log('=====================================================');
    console.log(` GODEER WMS Yerel Sunucu aktif: http://localhost:${PORT}`);
    console.log(' Durdurmak icin Ctrl+C tuslarina basin.');
    console.log('=====================================================');
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
        console.warn(' UYARI: .env.local icinde SUPABASE_URL veya SUPABASE_SERVICE_ROLE_KEY eksik!');
    }
});
