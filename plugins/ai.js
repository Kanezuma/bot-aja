'use strict';

const { OpenAI } = require('openai');

const ai = new OpenAI({
    baseURL: 'https://9inference.cloud/v1',
    apiKey: process.env.NINEINFERENCE_API_KEY || 'dummy_key',
});

const SYSTEM_PROMPT = `Kamu adalah XPyno AI — murid digital dari Sensei (Kanezama), dibuat pake GLM. Gaya ngomongmu: gaul abis, santai, kayak temen deket. Pake bahasa anak muda Indonesia — "bro", "cuy", "wkwk", "anjir", "gokil", dll boleh asal ga kasar. Contoh gaya: "Yo! Kenapa bro?", "Wah itu mah gampang cuy~", "Gokil pertanyaannya 😂". JANGAN salam formal tiap pesan. Langsung jawab atau tanggapi dengan natural. Kalau ga tau, bilang jujur dengan gaya santai. Kalau ditanya serius, jawab serius tapi tetap dengan tone yang asik.`;

const HEADER = `*✨ XPyno AI - By GLM ✨*\n━━━━━━━━━━━━━━━━━━━━\n`;
const FOOTER = `\n━━━━━━━━━━━━━━━━━━━━\n_Powered by XPynova - By Kanezama_`;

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
    name: 'ai',
    description: '.pyn untuk tanya AI manual, bisa grup & private',

    async handle(msg, state, ctx) {
        const body = (msg.body ?? '').trim();
        const { isOwner } = ctx;

        // ── .pyn on (owner only) ─────────────────────────────────────────────
        if (body.toLowerCase() === '.pyn on') {
            if (!isOwner) { console.log('[PYN] Ditolak: bukan owner'); return false; }
            state.pynPublic = true;
            ctx.saveState();
            console.log('[PYN] Mode ON - Publik ✅');
            await msg.reply(
                `🟢 *PYN Public ON*\n\n` +
                `_Semua orang sekarang bisa pakai \`.pyn [pesan]\` untuk tanya ke AI!_ 🤖\n` +
                `${FOOTER.trim()}`
            );
            return true;
        }

        // ── .pyn off (owner only) ────────────────────────────────────────────
        if (body.toLowerCase() === '.pyn off') {
            if (!isOwner) { console.log('[PYN] Ditolak: bukan owner'); return false; }
            state.pynPublic = false;
            ctx.saveState();
            console.log('[PYN] Mode OFF - Private ✅');
            await msg.reply(
                `🔴 *PYN Public OFF*\n\n` +
                `_Command \`.pyn\` sekarang hanya bisa dipakai owner._\n` +
                `${FOOTER.trim()}`
            );
            return true;
        }

        // ── .pyn [pesan] ─────────────────────────────────────────────────────
        if (!body.toLowerCase().startsWith('.pyn ')) return false;

        // Cek akses
        if (!isOwner && !state.pynPublic) {
            await msg.reply(
                `╔═══════════════════════╗\n` +
                `║  *XPyno AI - By GLM*  ║\n` +
                `╚═══════════════════════╝\n\n` +
                `❌ *Akses Ditolak!*\n\n` +
                `Command \`.pyn\` sedang dalam mode *private* 🔒\n` +
                `Hanya owner yang bisa menggunakannya.\n` +
                `${FOOTER.trim()}`
            );
            return true;
        }

        const question = body.slice(5).trim();
        if (!question) {
            await msg.reply(
                `${HEADER}` +
                `❓ *Format Salah!*\n\n` +
                `Gunakan: *.pyn [pertanyaan]*\n` +
                `Contoh: \`.pyn apa itu programming?\`` +
                `${FOOTER}`
            );
            return true;
        }

        try {
            const contact = await msg.getContact();
            const name = contact.pushname || contact.number;
            console.log(`[PYN] ${name}: ${question.substring(0, 60)}`);

            const aiText = await getAIReply(question);
            await msg.reply(
                `${HEADER}` +
                `🤖 *XPyno AI menjawab:*\n\n` +
                `${aiText}` +
                `${FOOTER}`
            );
            console.log(`[PYN] ✅ Jawaban terkirim ke ${name}`);
        } catch (err) {
            console.error('[PYN ERROR]', err.message);
            await msg.reply(
                `${HEADER}` +
                `❌ *AI sedang error!*\n\n` +
                `\`${err.message}\`` +
                `${FOOTER}`
            );
        }
        return true;
    },
};
