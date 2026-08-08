'use strict';

require('dotenv').config();
const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    fetchLatestBaileysVersion,
    makeCacheableSignalKeyStore,
    jidNormalizedUser,
    Browsers,
} = require('@whiskeysockets/baileys');
const pino = require('pino');
const path = require('path');
const fs = require('fs');
const readline = require('readline');
const { Boom } = require('@hapi/boom');

// ─── Owner ────────────────────────────────────────────────────────────────────
const OWNER_RAW    = '085695450203';
const OWNER_NUMBER = '62' + OWNER_RAW.slice(1); // 6285695450203
const OWNER_JID    = `${OWNER_NUMBER}@s.whatsapp.net`;

// ─── State persist ────────────────────────────────────────────────────────────
const STATE_FILE     = path.join(__dirname, 'state.json');
const OWNER_LID_FILE = path.join(__dirname, 'owner_lid.json');

function loadState() {
    try {
        if (fs.existsSync(STATE_FILE)) {
            const s = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
            console.log('[STATE] Loaded:', JSON.stringify(s));
            return s;
        }
    } catch (e) { console.error('[STATE] Load error:', e.message); }
    return { penjagaMode: false, botPublic: true, pynPublic: false, stoppedContacts: [] };
}

function saveState() {
    try {
        fs.writeFileSync(STATE_FILE, JSON.stringify({
            penjagaMode:     state.penjagaMode,
            botPublic:       state.botPublic,
            pynPublic:       state.pynPublic,
            stoppedContacts: state.stoppedContacts || [],
        }, null, 2));
    } catch (e) { console.error('[STATE] Save error:', e.message); }
}

function loadOwnerLid() {
    try {
        if (fs.existsSync(OWNER_LID_FILE)) {
            const d = JSON.parse(fs.readFileSync(OWNER_LID_FILE, 'utf8'));
            if (d.lid) { console.log('[OWNER] LID loaded:', d.lid); return d.lid; }
        }
    } catch (e) {}
    return OWNER_JID;
}

function saveOwnerLid(lid) {
    try { fs.writeFileSync(OWNER_LID_FILE, JSON.stringify({ lid }, null, 2)); } catch (e) {}
}

const saved = loadState();
const state = { ...saved, ownerNumber: OWNER_NUMBER, ownerJid: OWNER_JID };
let ownerJidResolved = loadOwnerLid();

// ─── Load Plugins ─────────────────────────────────────────────────────────────
const plugins = [];
const pluginsDir  = path.join(__dirname, 'plugins');
if (fs.existsSync(pluginsDir)) {
    const pluginFiles = fs.readdirSync(pluginsDir).filter(f => f.endsWith('.js'));
    for (const file of pluginFiles) {
        try {
            plugins.push(require(path.join(pluginsDir, file)));
        } catch (e) {
            console.error(`[PLUGIN LOAD ERROR] ${file}:`, e.message);
        }
    }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function extractText(message) {
    if (!message) return '';
    if (message.ephemeralMessage) return extractText(message.ephemeralMessage.message);
    if (message.viewOnceMessage) return extractText(message.viewOnceMessage.message);
    if (message.viewOnceMessageV2) return extractText(message.viewOnceMessageV2.message);
    if (message.documentWithCaptionMessage) return extractText(message.documentWithCaptionMessage.message);

    return message.conversation ||
           message.extendedTextMessage?.text ||
           message.imageMessage?.caption ||
           message.videoMessage?.caption ||
           message.templateButtonReplyMessage?.selectedId ||
           message.buttonsResponseMessage?.selectedButtonId ||
           '';
}

function isOwner(msg) {
    if (msg.fromMe) return true;
    const sender = jidNormalizedUser(msg.from || '');
    const author = jidNormalizedUser(msg.author || '');
    const lid = ownerJidResolved ? jidNormalizedUser(ownerJidResolved) : '';

    if (sender === lid || author === lid) return true;
    if (sender === OWNER_JID || author === OWNER_JID) return true;
    if (sender.includes(OWNER_NUMBER) || author.includes(OWNER_NUMBER)) return true;

    // Auto-learn LID owner jika pesan berasal dari dari akun owner sendiri
    if ((sender.endsWith('@lid') || author.endsWith('@lid')) && (sender.includes(OWNER_NUMBER) || author.includes(OWNER_NUMBER))) {
        ownerJidResolved = author.endsWith('@lid') ? author : sender;
        saveOwnerLid(ownerJidResolved);
        return true;
    }

    return false;
}

function canUse(msg) { return state.botPublic || isOwner(msg); }

function getMenu() {
    const P = state.penjagaMode ? '🟢 ON' : '🔴 OFF';
    const B = state.botPublic   ? '🟢 ON' : '🔴 OFF';
    const Y = state.pynPublic   ? '🟢 ON' : '🔴 OFF';
    return [
        `🌟 *XPynova Bot* 🌟`,
        `_By Kanezama_`,
        `✨ _XPyno AI · By GLM_ ✨`,
        `━━━━━━━━━━━━━━━━━━━━━━`,
        ``,
        `🛡️ *PENJAGA* — [${P}]`,
        `› \`.penjaga on\` — Aktifkan auto-reply AI`,
        `› \`.penjaga off\` — Matikan auto-reply AI`,
        `_Hanya private chat, bukan grup_`,
        ``,
        `🤖 *TANYA AI* — [${Y}]`,
        `› \`.pyn [pesan]\` — Tanya AI (grup & private)`,
        `› \`.pyn on\` — Izinkan publik pakai .pyn`,
        `› \`.pyn off\` — Kunci hanya owner`,
        ``,
        `📢 *STATUS WA* — _[Owner Only]_`,
        `› \`.sw [pesan]\` — Post ke Status WA`,
        ``,
        `⚙️ *PENGATURAN* — _[Owner Only]_`,
        `› \`.botpublic on\` — Izinkan semua pakai bot`,
        `› \`.botpublic off\` — Kunci owner [${B}]`,
        ``,
        `📋 *LAINNYA*`,
        `› \`.menu\` — Tampilkan menu ini`,
        ``,
        `━━━━━━━━━━━━━━━━━━━━━━`,
        `✨ *XPyno AI - By GLM*`,
        `_XPynova - By Kanezama_`,
    ].join('\n');
}

function promptQuestion(query) {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
    });
    return new Promise(resolve => rl.question(query, ans => {
        rl.close();
        resolve(ans);
    }));
}

// ─── Main Connection Function ──────────────────────────────────────────────────
async function startBot() {
    const sessionDir = path.join(__dirname, 'session');
    const { state: authState, saveCreds } = await useMultiFileAuthState(sessionDir);
    const { version } = await fetchLatestBaileysVersion();

    const logger = pino({ level: 'fatal' });

    const sock = makeWASocket({
        version,
        logger,
        printQRInTerminal: false,
        auth: {
            creds: authState.creds,
            keys: makeCacheableSignalKeyStore(authState.keys, logger),
        },
        browser: Browsers.ubuntu('Chrome'),
        syncFullHistory: false,
        markOnlineOnConnect: true,
        connectTimeoutMs: 60000,
        defaultQueryTimeoutMs: undefined,
        keepAliveIntervalMs: 10000,
        getMessage: async () => { return { conversation: '' }; }
    });

    sock.ev.on('creds.update', saveCreds);

    // ─── Pairing Code Prompt jika belum terdaftar ────────────────────────────────
    if (!sock.authState.creds.registered) {
        console.log('\n╔══════════════════════════════════════════════╗');
        console.log('║           XPynova - By Kanezama              ║');
        console.log('║        Proses Pair Kode WhatsApp             ║');
        console.log('╚══════════════════════════════════════════════╝\n');

        let phoneNumber = await promptQuestion('Input Nomor (+62xxx) : ');
        phoneNumber = phoneNumber.replace(/[^0-9]/g, '');

        if (phoneNumber.startsWith('0')) {
            phoneNumber = '62' + phoneNumber.slice(1);
        }

        if (!phoneNumber) {
            console.log('❌ Nomor tidak valid!');
            process.exit(1);
        }

        setTimeout(async () => {
            try {
                let code = await sock.requestPairingCode(phoneNumber);
                code = code?.match(/.{1,4}/g)?.join('-') || code;
                console.log('\n======================================================');
                console.log(` 🔑 KODE PAIRING WHATSAPP KAMU SAAT INI:`);
                console.log(` 👉   \x1b[32m\x1b[1m${code}\x1b[0m   👈`);
                console.log('======================================================');
                console.log('📌 PERHATIAN: Masukkan kode di atas pada WhatsApp HP kamu!');
                console.log('📌 Langkah: WhatsApp HP > Perangkat Tertaut > Tautkan Perangkat > Tautkan dengan Kode');
                console.log('📌 Kode berlaku terbatas (~2 menit). Jika expired, jalankan ulang bot.\n');
            } catch (err) {
                console.error('❌ Gagal meminta pairing code:', err.message);
            }
        }, 3000);
    }

    // ─── Connection Events ───────────────────────────────────────────────────────
    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === 'close') {
            const statusCode = lastDisconnect?.error?.output?.statusCode;
            const isLoggedOut = statusCode === DisconnectReason.loggedOut || statusCode === 401;

            if (isLoggedOut) {
                console.log('\n[⚠️ SESSION EXPIRED] Sesi tidak valid / kedaluwarsa (Error 401). Membersihkan sesi...');
                try {
                    if (fs.existsSync(sessionDir)) {
                        fs.rmSync(sessionDir, { recursive: true, force: true });
                        console.log('[🧹 SESSION CLEANED] Sesi lama berhasil dihapus.');
                    }
                } catch (e) {
                    console.error('[SESSION CLEAN ERROR]', e.message);
                }
                console.log('🔄 Memulai ulang bot untuk meminta nomor & kode pairing baru...\n');
                setTimeout(() => startBot(), 2000);
            } else {
                console.log('[❌ DISCONNECTED] Terputus. Menghubungkan ulang...', lastDisconnect?.error?.message || '');
                setTimeout(() => startBot(), 3000);
            }
        } else if (connection === 'open') {
            console.log('\n╔══════════════════════════════════╗');
            console.log('║      XPynova - By Kanezama       ║');
            console.log('║      ✅ Bot siap digunakan!      ║');
            console.log('╚══════════════════════════════════╝');
            console.log(`\nPlugins   : ${plugins.map(p => p.name).join(', ')}`);
            console.log(`Penjaga   : ${state.penjagaMode ? 'ON 🟢' : 'OFF 🔴'}`);
            console.log(`BotPublic : ${state.botPublic ? 'ON 🟢' : 'OFF 🔴'}`);
            console.log(`PynPublic : ${state.pynPublic ? 'ON 🟢' : 'OFF 🔴'}`);
            console.log(`Owner JID : ${ownerJidResolved}\n`);
        }
    });

    // ─── Incoming Messages Event ─────────────────────────────────────────────────
    sock.ev.on('messages.upsert', async (m) => {
        if (m.type !== 'notify') return;

        for (const rawMsg of m.messages) {
            if (!rawMsg.message) continue;
            if (rawMsg.key.remoteJid === 'status@broadcast') continue;

            const from = rawMsg.key.remoteJid;
            const isGroup = from.endsWith('@g.us');
            const fromMe = rawMsg.key.fromMe;
            const author = rawMsg.key.participant || from;

            // Extract message body
            const body = extractText(rawMsg.message).trim();
            if (!body) continue;

            const pushName = rawMsg.pushName || 'User';

            // Custom wrapper agar kompatibel dengan plugin
            const msgWrapper = {
                raw: rawMsg,
                body,
                from,
                to: fromMe ? from : sock.user?.id,
                author,
                fromMe,
                isGroup,
                pushName,
                async reply(text) {
                    return await sock.sendMessage(from, { text }, { quoted: rawMsg });
                },
                async getContact() {
                    const num = from.split('@')[0];
                    return { pushname: pushName, number: num, id: { user: num } };
                }
            };

            const owner = isOwner(msgWrapper);
            const canuse = canUse(msgWrapper);

            console.log(`[MSG] from=${from} | fromMe=${fromMe} | isOwner=${owner} | "${body.substring(0, 40)}"`);

            // ── .ownerid — register owner LID/JID manual ─────────────────────────────
            if (body.toLowerCase() === '.ownerid') {
                if (fromMe) continue;
                if (from.includes(OWNER_NUMBER) || author.includes(OWNER_NUMBER)) {
                    ownerJidResolved = jidNormalizedUser(author || from);
                    saveOwnerLid(ownerJidResolved);
                    await msgWrapper.reply(`✅ *Owner JID tersimpan!*\n\`${ownerJidResolved}\`\n_Kamu sekarang dikenali sebagai owner._`);
                    console.log(`[OWNER] ✅ Manual register: ${ownerJidResolved}`);
                } else {
                    await msgWrapper.reply(`❌ Nomor kamu bukan owner.`);
                }
                continue;
            }

            // ── .menu ─────────────────────────────────────────────────────────────────
            if (body.toLowerCase() === '.menu') {
                if (!canuse) { console.log('[MENU] Ditolak'); continue; }
                await msgWrapper.reply(getMenu());
                continue;
            }

            // ── .botpublic on ─────────────────────────────────────────────────────────
            if (body.toLowerCase() === '.botpublic on') {
                if (!owner) { console.log('[BOTPUBLIC] Ditolak'); continue; }
                state.botPublic = true;
                saveState();
                await msgWrapper.reply(`🟢 *Bot Public ON*\n_Semua orang bisa menggunakan command bot._\n_Powered by XPynova - By Kanezama_`);
                continue;
            }

            // ── .botpublic off ────────────────────────────────────────────────────────
            if (body.toLowerCase() === '.botpublic off') {
                if (!owner) { console.log('[BOTPUBLIC] Ditolak'); continue; }
                state.botPublic = false;
                saveState();
                await msgWrapper.reply(`🔴 *Bot Public OFF*\n_Hanya owner yang bisa menggunakan command bot._\n_Powered by XPynova - By Kanezama_`);
                continue;
            }

            // ── Route ke plugins ──────────────────────────────────────────────────────
            const ctx = { isOwner: owner, canUse: canuse, sock, client: sock, saveState };
            for (const plugin of plugins) {
                try {
                    const handled = await plugin.handle(msgWrapper, state, ctx);
                    if (handled) break;
                } catch (err) {
                    console.error(`[PLUGIN:${plugin.name} ERROR]`, err.message);
                }
            }
        }
    });
}

// ─── Start ────────────────────────────────────────────────────────────────────
console.log('╔══════════════════════════════════╗');
console.log('║      XPynova - By Kanezama       ║');
console.log('║        Memulai bot...            ║');
console.log('╚══════════════════════════════════╝\n');

startBot().catch(err => console.error('[FATAL ERROR]', err));
