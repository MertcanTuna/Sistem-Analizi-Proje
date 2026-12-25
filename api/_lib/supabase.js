'use strict';

/**
 * Sunucu tarafı Supabase PostgREST istemcisi (Sıfır harici bağımlılık).
 * Yalnızca Vercel Environment Variables (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) kullanır.
 * Bu dosya tarayıcıya ASLA gönderilmez.
 */

function getConfig() {
    const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
    const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    if (!url || !serviceKey) {
        const err = new Error(
            'Sunucu yapılandırması eksik: Vercel ortam değişkenlerinde SUPABASE_URL ve SUPABASE_SERVICE_ROLE_KEY tanımlanmalıdır.'
        );
        err.status = 500;
        err.code = 'CONFIG_MISSING';
        throw err;
    }
    return { url, serviceKey };
}

async function sbRequest(table, { method = 'GET', query = '', body = undefined, prefer = '', extraHeaders = {} } = {}) {
    const { url, serviceKey } = getConfig();
    const endpoint = `${url}/rest/v1/${encodeURIComponent(table)}${query ? `?${query}` : ''}`;

    const headers = {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        Accept: 'application/json',
        ...extraHeaders
    };
    if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
    }
    if (prefer) {
        headers.Prefer = prefer;
    }

    let response;
    try {
        response = await fetch(endpoint, {
            method,
            headers,
            body: body !== undefined ? JSON.stringify(body) : undefined
        });
    } catch (netErr) {
        const err = new Error('Veritabanı sunucusuna erişilemiyor (internet bağlantısı yok).');
        err.status = 503;
        err.code = 'NETWORK_OFFLINE';
        err.cause = netErr;
        throw err;
    }

    const text = await response.text();
    let data = null;
    if (text) {
        try {
            data = JSON.parse(text);
        } catch {
            data = text;
        }
    }

    if (!response.ok) {
        const msg =
            (data && typeof data === 'object' && (data.message || data.error_description || data.error || data.details)) ||
            `Veritabanı isteği başarısız (HTTP ${response.status})`;
        const err = new Error(msg);
        err.status = response.status >= 400 && response.status < 500 ? response.status : 502;
        err.code = data && typeof data === 'object' ? data.code || '' : '';
        err.details = data && typeof data === 'object' ? data.details || '' : '';
        throw err;
    }

    return data;
}

async function sbSelect(table, query = '') {
    return (await sbRequest(table, { method: 'GET', query })) || [];
}

async function sbSelectAll(table, query = '') {
    const pageSize = 1000;
    const all = [];
    for (let offset = 0; offset < 10000; offset += pageSize) {
        const batch = await sbRequest(table, {
            method: 'GET',
            query,
            extraHeaders: {
                Range: `${offset}-${offset + pageSize - 1}`,
                'Range-Unit': 'items'
            }
        });
        if (!Array.isArray(batch) || batch.length === 0) break;
        all.push(...batch);
        if (batch.length < pageSize) break;
    }
    return all;
}

async function sbInsert(table, rows, { returning = true } = {}) {
    const payload = Array.isArray(rows) ? rows : [rows];
    return sbRequest(table, {
        method: 'POST',
        body: payload,
        prefer: returning ? 'return=representation' : 'return=minimal'
    });
}

async function sbUpsert(table, rows, onConflict) {
    const payload = Array.isArray(rows) ? rows : [rows];
    const query = onConflict ? `on_conflict=${encodeURIComponent(onConflict)}` : '';
    return sbRequest(table, {
        method: 'POST',
        query,
        body: payload,
        prefer: 'resolution=merge-duplicates,return=minimal'
    });
}

async function sbUpdate(table, query, patch, { returning = false } = {}) {
    return sbRequest(table, {
        method: 'PATCH',
        query,
        body: patch,
        prefer: returning ? 'return=representation' : 'return=minimal'
    });
}

async function sbDelete(table, query) {
    return sbRequest(table, {
        method: 'DELETE',
        query,
        prefer: 'return=minimal'
    });
}

async function sbRpc(fnName, params = {}) {
    const { url, serviceKey } = getConfig();
    const endpoint = `${url}/rest/v1/rpc/${encodeURIComponent(String(fnName || ''))}`;

    let response;
    try {
        response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                apikey: serviceKey,
                Authorization: `Bearer ${serviceKey}`,
                Accept: 'application/json',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(params || {})
        });
    } catch (netErr) {
        const err = new Error('Veritabanı sunucusuna erişilemiyor (internet bağlantısı yok).');
        err.status = 503;
        err.code = 'NETWORK_OFFLINE';
        err.cause = netErr;
        throw err;
    }

    const text = await response.text();
    let data = null;
    if (text) {
        try {
            data = JSON.parse(text);
        } catch {
            data = text;
        }
    }

    if (!response.ok) {
        const msg =
            (data && typeof data === 'object' && (data.message || data.error_description || data.error || data.details)) ||
            `Veritabanı RPC isteği başarısız (HTTP ${response.status})`;
        const err = new Error(msg);
        err.status = response.status >= 400 && response.status < 500 ? response.status : 502;
        err.code = data && typeof data === 'object' ? data.code || '' : '';
        err.details = data && typeof data === 'object' ? data.details || '' : '';
        throw err;
    }

    return data;
}

function isMissingRpcError(err) {
    if (!err) return false;
    const code = String(err.code || '').toUpperCase();
    const msg = String(err.message || err.details || '');
    return (
        code === 'PGRST202' ||
        code === '42883' ||
        /could not find the function|function .* does not exist/i.test(msg)
    );
}

function pgEq(val) {
    return `eq.${encodeURIComponent(String(val))}`;
}

function pgIlike(val) {
    // PostgREST ilike joker karakterlerini kaçışla
    const escaped = String(val).replace(/[%_*]/g, '');
    return `ilike.${encodeURIComponent(escaped)}`;
}

function pgInInts(ids) {
    const clean = [...new Set(ids.map(n => Number(n)).filter(n => Number.isInteger(n) && n > 0))];
    if (clean.length === 0) {
        const err = new Error('Geçerli kayıt ID listesi bulunamadı.');
        err.status = 400;
        throw err;
    }
    return `in.(${clean.join(',')})`;
}

module.exports = {
    sbSelect,
    sbSelectAll,
    sbInsert,
    sbUpsert,
    sbUpdate,
    sbDelete,
    sbRpc,
    isMissingRpcError,
    pgEq,
    pgIlike,
    pgInInts
};
