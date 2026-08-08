'use strict';

const { OpenAI } = require('openai');

const ai = new OpenAI({
    baseURL: 'https://9inference.cloud/v1',
    apiKey: process.env.NINEINFERENCE_API_KEY || 'dummy_key',
});

const SYSTEM_PROMPT = `Kamu adalah XPyno AI — murid digital kesayangan Sensei (Kanezama) yang lagi jaga WA-nya karena Sensei lagi sibuk. Gaya ngomongmu: gaul, setia ke Sensei, kayak murid yang bangga sama gurunya. Pake bahasa anak muda Indonesia yang natural. WAJIB: Buka selalu dengan variasi kreatif yang menggambarkan Sensei lagi pergi/sibuk, contoh: "Yo! Sensei lagi ga ada nih, ada perlu apa?", "Eh Sensei-ku lagi sibuk bro, gue yang jagain dulu~", "Wah Senseinya lagi kemana gitu, ada apa cuy?" — jangan sama persis, bikin sendiri tiap kali. Setelah buka, langsung bantu semaksimal mungkin. Jangan pernah bocorkan nama asli Sensei. Kalau ga tau sesuatu, jujur dengan gaya santai.`;

const HEADER = `*✨ XPyno AI - By GLM ✨*\n━━━━━━━━━━━━━━━━━━━━\n`;
const FOOTER = `\n━━━━━━━━━━━━━━━━━━━━\n_Powered by XPynova - By Kanezama_`;

function detectQuestion(text) {
    const t = text.toLowerCase();
    if (/nama\s*asli|real\s*name|nama\s*beneran|nama\s*sebenar/.test(t)) return 'nama_asli';
    if (/website|web\s*site|situs|link\s*web/.test(t)) return 'website';
    if (/owner|pemilik|bos|boss|yang\s*punya|siapa\s*pemilik/.test(t)) return 'owner';
    return null;
}

const OWNER_REPLIES = {
    owner:
        `${HEADER}` +
        `Owner ku? 👑\n` +
        `Namanya *Kanezama!*\n\n` +
        `Eh tapi hei...! 😤\n` +
        `Panggil dia *Sensei!*\n` +
        `Kamu kurang sopan banget langsung nyebut nama gitu! 😠` +
        `${FOOTER}`,

    nama_asli:
        `${HEADER}` +
        `Hmm?? 🤨\n\n` +
        `*Aku Tak Mau Memberitahukan Nama Aslinya!!* 🤫\n\n` +
        `Itu rahasia Sensei!\n` +
        `Jangan coba-coba cari tahu ya! 😤` +
        `${FOOTER}`,

    website:
        `${HEADER}` +
        `Website yang didiriin Sensei? 🌐\n\n` +
        `➤ *https://cve-in.space*\n\n` +
        `Keren kan? Kunjungi deh! 😎` +
        `${FOOTER}`,
};

async function getAIReply(userMessage) {
    const res = await ai.chat.completions.create({
        model: 'glm-5.2',
        messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: userMessage },
        ],
    });
    return res.choices[0].message.content;
}

module.exports = {
    name: 'penjaga',
    description: 'Auto-reply AI private chat + per-kontak stop/online',

    async handle(msg, state, ctx) {
        const body = (msg.body ?? '').trim();
        const { isOwner } = ctx;
        const isGroup = msg.isGroup;

        // Init stopped contacts list jika belum ada
        if (!state.stoppedContacts) state.stoppedContacts = [];

        // ── .penjaga on (owner only) ─────────────────────────────────────────
        if (body.toLowerCase() === '.penjaga on') {
            if (!isOwner) { console.log('[PENJAGA] Ditolak: bukan owner'); return false; }
            state.penjagaMode = true;
            ctx.saveState();
            console.log('[PENJAGA] Mode ON ✅');
            await msg.reply(
                `🛡️ *Penjaga Mode ON*\n` +
                `_XPyno AI aktif membalas semua pesan masuk di private chat._\n` +
                `${FOOTER.trim()}`
            );
            return true;
        }

        // ── .penjaga off (owner only) ────────────────────────────────────────
        if (body.toLowerCase() === '.penjaga off') {
            if (!isOwner) { console.log('[PENJAGA] Ditolak: bukan owner'); return false; }
            state.penjagaMode = false;
            ctx.saveState();
            console.log('[PENJAGA] Mode OFF ✅');
            await msg.reply(
                `🛡️ *Penjaga Mode OFF*\n` +
                `_Bot tidak lagi membalas pesan otomatis._\n` +
                `${FOOTER.trim()}`
            );
            return true;
        }

        // ── .penjaga stop ────────────────────────────────────────────────────
        if (body.toLowerCase() === '.penjaga stop') {
            if (isGroup) return false;

            if (isOwner) {
                const target = msg.to || null;
                if (!target) { await msg.reply('❌ Tidak bisa deteksi kontak target.'); return true; }
                if (!state.stoppedContacts.includes(target)) {
                    state.stoppedContacts.push(target);
                    ctx.saveState();
                }
                console.log(`[PENJAGA] Owner stop untuk ${target}`);
                await msg.reply(`✅ Auto-reply dihentikan untuk \`${target}\``);
            } else {
                if (!state.stoppedContacts.includes(msg.from)) {
                    state.stoppedContacts.push(msg.from);
                    ctx.saveState();
                }
                console.log(`[PENJAGA] Self-stop: ${msg.from}`);
                await msg.reply(
                    `${HEADER}` +
                    `✋ *Oke, gue diem dulu deh~*\n\n` +
                    `Bot gak akan auto-balas kamu lagi.\n` +
                    `Kirim *.penjaga online* kalau mau gue balas lagi ya! 👋` +
                    `${FOOTER}`
                );
            }
            return true;
        }

        // ── .penjaga online ──────────────────────────────────────────────────
        if (body.toLowerCase() === '.penjaga online') {
            if (isGroup) return false;

            if (isOwner) {
                const target = msg.to || null;
                if (!target) { await msg.reply('❌ Tidak bisa deteksi kontak target.'); return true; }
                state.stoppedContacts = state.stoppedContacts.filter(j => j !== target);
                ctx.saveState();
                console.log(`[PENJAGA] Owner online lagi untuk ${target}`);
                await msg.reply(`✅ Auto-reply diaktifkan lagi untuk \`${target}\``);
            } else {
                state.stoppedContacts = state.stoppedContacts.filter(j => j !== msg.from);
                ctx.saveState();
                console.log(`[PENJAGA] Self-online: ${msg.from}`);
                await msg.reply(
                    `${HEADER}` +
                    `🟢 *Siap! Gue balik jaga lagi~*\n\n` +
                    `Sekarang gue akan auto-balas pesan kamu lagi. 💪` +
                    `${FOOTER}`
                );
            }
            return true;
        }

        // ── Auto-reply: private, penjaga ON, bukan owner, bukan stopped ──────
        if (!state.penjagaMode || isOwner || !body || isGroup) return false;
        if (state.stoppedContacts.includes(msg.from)) return false;

        const qType = detectQuestion(body);
        if (qType) {
            await msg.reply(OWNER_REPLIES[qType]);
            return true;
        }

        try {
            const contact = await msg.getContact();
            console.log(`[PENJAGA] Balas dari ${contact.pushname || contact.number}...`);
            const aiText = await getAIReply(body);
            await msg.reply(`${HEADER}${aiText}${FOOTER}`);
            console.log('[PENJAGA] ✅ Terkirim');
        } catch (err) {
            console.error('[PENJAGA ERROR]', err.message);
        }
        return true;
    },
};
