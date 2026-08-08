# XPynova WhatsApp Bot (bot-aja) 🤖✨
_By Kanezama_

Bot WhatsApp pintar berbasis **@whiskeysockets/baileys** dilengkapi dengan AI (XPyno AI - GLM) dan fitur Penjaga Otomatis.

## 🌟 Fitur Utama
- **Baileys Modern**: Menggunakan fitur Pairing Code (tanpa scan QR / tanpa Puppeteer).
- **XPyno AI (`.pyn`)**: Fitur tanya jawab AI gaul & pintar.
- **Mode Penjaga (`.penjaga`)**: Auto-reply AI di private chat saat owner sibuk.
- **Status Post (`.sw`)**: Post teks langsung ke WhatsApp Status.
- **Control Public/Private**: Pengaturan akses publik untuk seluruh perintah bot.

## 🚀 Cara Install & Jalankan

1. Clone repositori ini:
   ```bash
   git clone https://github.com/Kanezuma/bot-aja.git
   cd bot-aja
   ```

2. Install dependensi:
   ```bash
   npm install --no-bin-links
   ```

3. Buat file `.env` untuk API Key OpenAI / 9Inference:
   ```env
   NINEINFERENCE_API_KEY=your_api_key_here
   ```

4. Jalankan bot:
   ```bash
   node index.js
   ```

5. Masukkan nomor HP kamu di terminal dan masukkan kode pairing yang didapat ke WhatsApp HP (Perangkat Tertaut ➔ Tautkan dengan Kode).
