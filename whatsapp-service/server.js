import express from 'express';
import makeWASocket, {
    useMultiFileAuthState,
    DisconnectReason,
    fetchLatestBaileysVersion,
} from '@whiskeysockets/baileys';
import QRCode from 'qrcode';
import pino from 'pino';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

// Exit on fatal errors so PM2 can restart the process in a clean state.
process.on('uncaughtException', (err) => {
    console.error('[WhatsApp] Uncaught Exception:', err);
    process.exit(1);
});

process.on('unhandledRejection', (reason) => {
    console.error('[WhatsApp] Unhandled Rejection:', reason);
    process.exit(1);
});

const app = express();
app.use(express.json({ limit: '8kb' }));

const PORT = process.env.WHATSAPP_PORT || 3010;
const MAX_SESSIONS = readPositiveInteger(process.env.WHATSAPP_MAX_SESSIONS, 40);
const MAX_RSS_MB = readPositiveInteger(process.env.WHATSAPP_MAX_RSS_MB, 512);
const MAX_INBOUND_CONCURRENCY = readPositiveInteger(process.env.WHATSAPP_MAX_INBOUND_CONCURRENCY, 4);
const MAX_OUTBOUND_CONCURRENCY = readPositiveInteger(process.env.WHATSAPP_MAX_OUTBOUND_CONCURRENCY, 4);
const MAX_MESSAGE_LENGTH = readPositiveInteger(process.env.WHATSAPP_MAX_MESSAGE_LENGTH, 2000);
const SESSIONS_DIR = path.resolve('./sessions');
const LARAVEL_WEBHOOK_URL = process.env.LARAVEL_WEBHOOK_URL || 'https://coelhopdv.coelhovps.com.br/whatsapp/webhook';

if (!fs.existsSync(SESSIONS_DIR)) {
    fs.mkdirSync(SESSIONS_DIR, { recursive: true });
}

const logger = pino({ level: 'silent' });

/**
 * In-memory map of sessionKey -> { sock, status, qr, phone, connecting, reconnectTimer }
 */
const sessions = new Map();
const rateLimits = new Map();
let activeInboundMessages = 0;
let activeOutboundMessages = 0;

function readPositiveInteger(value, fallback) {
    const parsed = Number.parseInt(value, 10);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function isBelowMemoryLimit() {
    return process.memoryUsage().rss < MAX_RSS_MB * 1024 * 1024;
}

function allowWithinRateLimit(key, limit, windowMs) {
    const now = Date.now();
    let entry = rateLimits.get(key);

    if (!entry || now - entry.startedAt >= windowMs) {
        if (rateLimits.size >= 5000) {
            for (const [storedKey, storedEntry] of rateLimits) {
                if (now - storedEntry.startedAt >= windowMs) {
                    rateLimits.delete(storedKey);
                }
            }
        }

        if (rateLimits.size >= 5000 && !entry) {
            return false;
        }

        entry = { startedAt: now, count: 0 };
        rateLimits.set(key, entry);
    }

    if (entry.count >= limit) {
        return false;
    }

    entry.count += 1;
    return true;
}

function normalizeSessionKey(rawKey) {
    const clean = String(rawKey || 'default').trim().toLowerCase().slice(0, 128);
    return crypto.createHash('sha256').update(clean).digest('hex').slice(0, 24);
}

function getSessionState(sessionKey) {
    if (!sessions.has(sessionKey)) {
        if (sessions.size >= MAX_SESSIONS) {
            return null;
        }

        sessions.set(sessionKey, {
            sock: null,
            status: 'disconnected',
            qr: null,
            phone: null,
            connecting: false,
            reconnectTimer: null,
            reconnectAttempts: 0,
        });
    }
    return sessions.get(sessionKey);
}

function scheduleReconnect(sessionKey, stateObj) {
    if (stateObj.reconnectTimer || !isBelowMemoryLimit()) {
        return;
    }

    const delay = Math.min(3000 * (2 ** Math.min(stateObj.reconnectAttempts, 5)), 60000);
    stateObj.reconnectAttempts += 1;
    stateObj.reconnectTimer = setTimeout(() => {
        stateObj.reconnectTimer = null;
        startSocket(sessionKey);
    }, delay);
}

async function startSocket(sessionKey) {
    const stateObj = getSessionState(sessionKey);

    if (!stateObj || !isBelowMemoryLimit()) {
        return false;
    }

    if (stateObj.connecting) {
        return false;
    }

    if (stateObj.reconnectTimer) {
        clearTimeout(stateObj.reconnectTimer);
        stateObj.reconnectTimer = null;
    }

    stateObj.connecting = true;
    stateObj.status = 'connecting';
    stateObj.qr = null;

    const sessionPath = path.join(SESSIONS_DIR, `session_${sessionKey}`);
    if (!fs.existsSync(sessionPath)) {
        fs.mkdirSync(sessionPath, { recursive: true });
    }

    try {
        const { state, saveCreds } = await useMultiFileAuthState(sessionPath);
        const { version } = await fetchLatestBaileysVersion();

        const sock = makeWASocket({
            version,
            auth: state,
            logger,
            printQRInTerminal: false,
            browser: ['CoelhoPDV', 'Chrome', '1.0.0'],
            connectTimeoutMs: 60000,
            defaultQueryTimeoutMs: 60000,
            keepAliveIntervalMs: 30000,
        });

        stateObj.sock = sock;

        sock.ev.on('creds.update', saveCreds);

        sock.ev.on('messages.upsert', async ({ messages, type }) => {
            if (type !== 'notify' || !Array.isArray(messages)) return;

                    for (const msg of messages) {
                        if (activeInboundMessages >= MAX_INBOUND_CONCURRENCY || !isBelowMemoryLimit()) {
                            continue;
                        }

                        const remoteJid = msg.key?.remoteJid || '';
                        const senderKey = `${sessionKey}:${remoteJid}`;
                        if (!allowWithinRateLimit(`inbound:${senderKey}`, 10, 60000)) {
                            continue;
                        }

                        activeInboundMessages += 1;
                try {
                    if (!msg.message || msg.key?.fromMe) continue;

                    if (!remoteJid || remoteJid.endsWith('@g.us') || remoteJid === 'status@broadcast') {
                        continue;
                    }

                    let senderJid = remoteJid;
                    if (senderJid.endsWith('@lid')) {
                        if (msg.key?.remoteJidAlt && msg.key.remoteJidAlt.endsWith('@s.whatsapp.net')) {
                            senderJid = msg.key.remoteJidAlt;
                        } else if (sock.signalRepository?.lidMapping?.getPNForLID) {
                            try {
                                const pnJid = await sock.signalRepository.lidMapping.getPNForLID(senderJid);
                                if (pnJid) {
                                    senderJid = pnJid;
                                }
                            } catch (_) {
                                // fallback to remoteJid if LID mapping is unavailable
                            }
                        }
                    }

                    const text = (
                        msg.message.conversation ||
                        msg.message.extendedTextMessage?.text ||
                        msg.message.imageMessage?.caption ||
                        msg.message.videoMessage?.caption ||
                        ''
                    ).trim();

                            if (!text || text.length > MAX_MESSAGE_LENGTH) continue;

                    const response = await fetch(LARAVEL_WEBHOOK_URL, {
                        method: 'POST',
                                signal: AbortSignal.timeout(10000),
                        headers: {
                            'Content-Type': 'application/json',
                            'Accept': 'application/json',
                        },
                        body: JSON.stringify({
                            sessionKeyHash: sessionKey,
                            from: senderJid,
                            message: text,
                        }),
                    });

                    if (!response.ok) continue;

                    const data = await response.json();
                    if (data?.reply) {
                        await sock.sendMessage(remoteJid, { text: String(data.reply) });
                    }
                } catch (err) {
                    console.error('[WhatsApp] Error handling incoming message:', err);
                        } finally {
                            activeInboundMessages -= 1;
                }
            }
        });

        sock.ev.on('connection.update', async (update) => {
            const { connection, lastDisconnect, qr } = update;

            if (qr) {
                try {
                    stateObj.qr = await QRCode.toDataURL(qr);
                    stateObj.status = 'connecting';
                } catch (err) {
                    console.error('[WhatsApp] QR generation error:', err);
                }
            }

            if (connection === 'open') {
                console.log(`[WhatsApp] Connected session ${sessionKey} (${sock.user?.id || 'unknown'})`);
                stateObj.status = 'connected';
                stateObj.qr = null;
                stateObj.connecting = false;
                stateObj.reconnectAttempts = 0;
                stateObj.phone = sock.user?.id ? sock.user.id.split(':')[0] : null;
            }

            if (connection === 'close') {
                stateObj.connecting = false;
                const statusCode = lastDisconnect?.error?.output?.statusCode;
                const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
                console.log(`[WhatsApp] Closed session ${sessionKey}: statusCode=${statusCode}, shouldReconnect=${shouldReconnect}, error=${lastDisconnect?.error?.message || 'none'}`);

                if (shouldReconnect) {
                    stateObj.status = 'connecting';
                    scheduleReconnect(sessionKey, stateObj);
                } else {
                    stateObj.status = 'disconnected';
                    stateObj.qr = null;
                    stateObj.phone = null;
                    stateObj.sock = null;
                    if (fs.existsSync(sessionPath)) {
                        fs.rmSync(sessionPath, { recursive: true, force: true });
                    }
                }
            }
        });
    } catch (err) {
        console.error(`[WhatsApp] Error starting socket for ${sessionKey}:`, err);
        stateObj.connecting = false;
        stateObj.status = 'disconnected';
        scheduleReconnect(sessionKey, stateObj);
    }
}

function formatPhoneToJid(phone) {
    let digits = String(phone || '').replace(/\D/g, '');
    if (!digits || digits.length > 15) return null;

    if (digits.length === 10 || digits.length === 11) {
        digits = '55' + digits;
    }

    return `${digits}@s.whatsapp.net`;
}

// Restore existing sessions on startup
function restoreExistingSessions() {
    try {
        const entries = fs.readdirSync(SESSIONS_DIR, { withFileTypes: true });
        let restoreDelayMs = 0;

        for (const entry of entries) {
            if (entry.isDirectory() && entry.name.startsWith('session_')) {
                if (sessions.size >= MAX_SESSIONS || !isBelowMemoryLimit()) {
                    console.warn('[WhatsApp] Session restoration stopped by resource limit.');
                    break;
                }

                const sessionKey = entry.name.replace(/^session_/, '');
                const credsFile = path.join(SESSIONS_DIR, entry.name, 'creds.json');
                if (fs.existsSync(credsFile)) {
                    if (!getSessionState(sessionKey)) {
                        break;
                    }

                    setTimeout(() => startSocket(sessionKey), restoreDelayMs);
                    restoreDelayMs += 1000;
                }
            }
        }
    } catch (err) {
        console.error('[WhatsApp] Failed to restore sessions:', err);
    }
}

app.get('/health', (_req, res) => {
    res.json({
        ok: true,
        activeSessions: sessions.size,
        memoryUsageMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
    });
});

app.get('/status', async (req, res) => {
    const sessionKey = normalizeSessionKey(req.query.sessionKey || req.query.storeId);
    const stateObj = getSessionState(sessionKey);

    if (!stateObj) {
        return res.status(429).json({ error: 'Limite de sessões WhatsApp atingido.' });
    }

    if (stateObj.status === 'disconnected' && !stateObj.sock && !stateObj.connecting) {
        await startSocket(sessionKey);
    }

    res.json({
        status: stateObj.status,
        qr: stateObj.qr,
        phone: stateObj.phone,
    });
});

app.post('/refresh-qr', async (req, res) => {
    const sessionKey = normalizeSessionKey(req.body?.sessionKey || req.body?.storeId);
    if (!allowWithinRateLimit(`refresh:${sessionKey}`, 3, 300000)) {
        return res.status(429).json({ error: 'Aguarde antes de solicitar outro QR Code.' });
    }

    const stateObj = getSessionState(sessionKey);
    if (!stateObj) {
        return res.status(429).json({ error: 'Limite de sessões WhatsApp atingido.' });
    }

    if (!isBelowMemoryLimit()) {
        return res.status(503).json({ error: 'Serviço temporariamente limitado por uso de memória.' });
    }

    if (stateObj.connecting) {
        return res.json({ status: stateObj.status, qr: stateObj.qr, phone: stateObj.phone });
    }

    if (stateObj.reconnectTimer) {
        clearTimeout(stateObj.reconnectTimer);
        stateObj.reconnectTimer = null;
    }

    if (stateObj.sock) {
        try {
            stateObj.sock.end(undefined);
        } catch {
            // ignore
        }
        stateObj.sock = null;
    }

    stateObj.connecting = false;
    stateObj.qr = null;
    stateObj.status = 'connecting';

    await startSocket(sessionKey);

    res.json({
        status: stateObj.status,
        qr: stateObj.qr,
        phone: stateObj.phone,
    });
});

app.post('/disconnect', async (req, res) => {
    const sessionKey = normalizeSessionKey(req.body?.sessionKey || req.body?.storeId);
    const stateObj = getSessionState(sessionKey);
    if (!stateObj) {
        return res.status(404).json({ status: 'disconnected' });
    }
    const sessionPath = path.join(SESSIONS_DIR, `session_${sessionKey}`);

    if (stateObj.reconnectTimer) {
        clearTimeout(stateObj.reconnectTimer);
        stateObj.reconnectTimer = null;
    }

    if (stateObj.sock) {
        try {
            await stateObj.sock.logout();
        } catch {
            try {
                stateObj.sock.end(undefined);
            } catch {
                // ignore
            }
        }
        stateObj.sock = null;
    }

    if (fs.existsSync(sessionPath)) {
        fs.rmSync(sessionPath, { recursive: true, force: true });
    }

    stateObj.status = 'disconnected';
    stateObj.qr = null;
    stateObj.phone = null;
    stateObj.connecting = false;

    res.json({
        status: 'disconnected',
        qr: null,
        phone: null,
    });
});

app.post('/send-message', async (req, res) => {
    const { sessionKey: rawKey, storeId, phone, message } = req.body || {};
    const sessionKey = normalizeSessionKey(rawKey || storeId);
    const stateObj = getSessionState(sessionKey);

    if (!stateObj) {
        return res.status(429).json({ success: false, error: 'Limite de sessões WhatsApp atingido.' });
    }

    if (!isBelowMemoryLimit()) {
        return res.status(503).json({ success: false, error: 'Serviço temporariamente limitado por uso de memória.' });
    }

    if (!allowWithinRateLimit(`send:${sessionKey}`, 30, 60000)) {
        return res.status(429).json({ success: false, error: 'Limite de mensagens por minuto atingido.' });
    }

    if (activeOutboundMessages >= MAX_OUTBOUND_CONCURRENCY) {
        return res.status(503).json({ success: false, error: 'Fila de envio ocupada; tente novamente em instantes.' });
    }

    if (stateObj.status !== 'connected' || !stateObj.sock) {
        return res.status(400).json({
            success: false,
            error: 'WhatsApp não está conectado.',
        });
    }

    const jid = formatPhoneToJid(phone);
    if (!jid) {
        return res.status(400).json({
            success: false,
            error: 'Número de telefone inválido.',
        });
    }

    if (typeof message !== 'string' || message.trim() === '' || message.length > 4000) {
        return res.status(422).json({ success: false, error: 'Mensagem inválida ou acima do limite de 4000 caracteres.' });
    }

    activeOutboundMessages += 1;
    try {
        const cleanDigits = String(phone || '').replace(/\D/g, '');
        let targetJid = jid;

        if (cleanDigits) {
            const normalizedDigits = (cleanDigits.length === 10 || cleanDigits.length === 11)
                ? '55' + cleanDigits
                : cleanDigits;

            const [waResult] = await stateObj.sock.onWhatsApp(normalizedDigits);
            if (waResult?.exists && waResult?.jid) {
                targetJid = waResult.jid;
            } else if (normalizedDigits.length === 13 && normalizedDigits.startsWith('55') && normalizedDigits[4] === '9') {
                // Fallback for Brazilian numbers registered on WhatsApp without the 9th digit
                const withoutNinth = normalizedDigits.slice(0, 4) + normalizedDigits.slice(5);
                const [waFallback] = await stateObj.sock.onWhatsApp(withoutNinth);
                if (waFallback?.exists && waFallback?.jid) {
                    targetJid = waFallback.jid;
                }
            }
        }

        console.log(`[WhatsApp] Sending message to ${targetJid}`);
        await stateObj.sock.sendMessage(targetJid, { text: message });
        return res.json({ success: true, jid: targetJid });
    } catch (err) {
        console.error('[WhatsApp] Error sending message:', err);
        return res.status(500).json({
            success: false,
            error: 'Falha ao enviar mensagem pelo WhatsApp.',
        });
    } finally {
        activeOutboundMessages -= 1;
    }
});

const server = app.listen(PORT, '127.0.0.1', () => {
    console.log(`WhatsApp Baileys service running on http://127.0.0.1:${PORT}`);
    restoreExistingSessions();
});

server.requestTimeout = 10000;
server.headersTimeout = 12000;
server.keepAliveTimeout = 5000;
server.maxRequestsPerSocket = 100;
