'use strict';

module.exports = {
    name: 'sw',
    description: 'Post teks ke WhatsApp Status sendiri',

    async handle(msg, state, ctx) {
        const body = (msg.body ?? '').trim();
        const { isOwner, sock } = ctx;

        if (!body.toLowerCase().startsWith('.sw ')) return false;

        // .sw selalu owner only (status milik owner)
        if (!isOwner) {
            await msg.reply(
                `❌ *Akses Ditolak!*\n` +
                `_Command ini hanya untuk owner._`
            );
            return true;
        }

        const statusText = body.slice(4).trim();
        if (!statusText) {
            await msg.reply(
                `❌ *Format Salah!*\n` +
                `Gunakan: *.sw [pesan status]*\n` +
                `Contoh: \`.sw Halo semua! 👋\``
            );
            return true;
        }

        try {
            const statusJid = 'status@broadcast';
            await sock.sendMessage(statusJid, { text: statusText });
            const preview = statusText.length > 60
                ? statusText.substring(0, 60) + '...'
                : statusText;
            await msg.reply(
                `✅ *Status berhasil diposting!*\n\n` +
                `📢 _"${preview}"_`
            );
        } catch (err) {
            await msg.reply(`❌ *Gagal posting status!*\n\`${err.message}\``);
        }
        return true;
    },
};
