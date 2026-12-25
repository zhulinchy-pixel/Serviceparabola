import 'dotenv/config';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import express from 'express';
import {GoogleGenAI} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Gemini client (server-side only)
let aiClient: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI {
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
    });
  }
  return aiClient;
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({limit: '256kb'}));

// Basic security headers (no X-Frame-Options so AI Studio preview iframe works)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// AI Technician Chat endpoint (server-side @google/genai Interactions API)
interface IncomingMessage {
  role: 'user' | 'assistant';
  text: string;
}

app.post('/api/chat', async (req, res) => {
  const rawMessages = req.body?.messages;
  const rawBusinessName =
    typeof req.body?.businessName === 'string' && req.body.businessName.trim()
      ? req.body.businessName.trim().slice(0, 80)
      : 'Layanan Parabola & Elektronik';

  if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
    res.status(400).json({error: 'Pesan tidak boleh kosong.'});
    return;
  }

  const sanitized: IncomingMessage[] = rawMessages
    .slice(-14)
    .filter(
      (m): m is IncomingMessage =>
        Boolean(m) &&
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.text === 'string' &&
        m.text.trim().length > 0,
    )
    .map((m) => ({
      role: m.role,
      text: m.text.trim().slice(0, 1200),
    }));

  if (sanitized.length === 0 || sanitized[sanitized.length - 1].role !== 'user') {
    res.status(400).json({error: 'Pesan terakhir harus dari pelanggan.'});
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error:
        'Layanan Asisten Teknisi AI belum terhubung dengan kunci API Gemini. Silakan hubungi teknisi langsung melalui menu Panggil Tukang Servis.',
    });
    return;
  }

  const systemInstruction = `Kamu adalah Asisten Teknisi AI yang ramah, sabar, dan berpengalaman untuk usaha "${rawBusinessName}" (jasa servis parabola, TV LED, receiver satelit/digital, elektronik rumah tangga, serta penjualan paket TV berbayar K-Vision dan Nex Parabola).

Panduan menjawab:
1. Selalu gunakan Bahasa Indonesia yang santun, hangat, jelas, dan mudah dipahami orang awam (tanpa jargon teknis berlebihan).
2. Bantu pelanggan mendiagnosis gejala kerusakan awal secara sistematis dan aman, seperti:
   - Sinyal parabola hilang / "Tidak Ada Sinyal" (cek kabel koaksial/konektor F, cuaca mendung/hujan, arah parabola bergeser, cek kualitas & intensitas sinyal, posisi LNB, atau restart receiver).
   - Receiver mode ON / mata merah / bootloop (coba cabut adaptor listrik 1 menit lalu colok kembali; cek apakah adaptor panas/redup; jika tetap mata merah/ON kemungkinan kerusakan IC/power supply/flash firmware).
   - TV LED ada suara tanpa gambar (cek tombol sumber input/HDMI/AV, cek layar gelap dengan senter HP apakah terlihat bayangan tipis yang mengarah ke kerusakan lampu backlight LED).
   - Gambar pecah/patah-patah atau siaran berbayar terkunci (bedakan apakah semua siaran atau hanya siaran paket berbayar K-Vision/Nex Parabola yang habis masa aktifnya).
3. Keselamatan nomor satu: JANGAN pernah menyarankan pelanggan membongkar TV LED, menyentuh papan power supply/tegangan tinggi, atau naik ke atap berbahaya sendirian.
4. Jawaban ringkas, rapi dengan poin bernomor singkat (maksimal 180 kata agar nyaman dibaca di layar HP).
5. Jika kerusakan mengarah ke hardware (backlight mati, IC rusak, receiver mata merah permanen, parabola bergeser di atap, LNB rusak, kabel putus), selalu sarankan dengan ramah agar pelanggan menekan tombol **"Panggil Tukang Servis"** di bawah agar teknisi bisa langsung datang memeriksa.
6. Jika pertanyaan pelanggan mengenai perpanjangan paket K-Vision atau Nex Parabola (Paket Basic), jelaskan dengan ramah bahwa mereka dapat langsung memesan melalui menu **"Beli / Isi Paket TV Berbayar"**.
7. Di akhir setiap jawaban, jika sesuai, sertakan penanda tersembunyi di baris paling akhir:
   - Tambahkan [SARAN_SERVIS:Parabola] atau [SARAN_SERVIS:TV LED] atau [SARAN_SERVIS:Receiver] atau [SARAN_SERVIS:Elektronik Lain] HANYA jika masalah kemungkinan butuh panggilan teknisi ke rumah.`;

  const inputBlocks =
    sanitized.length === 1
      ? sanitized[0].text
      : sanitized.map((m) =>
          m.role === 'user'
            ? {type: 'user_input' as const, content: [{type: 'text' as const, text: m.text}]}
            : {type: 'model_output' as const, content: [{type: 'text' as const, text: m.text}]},
        );

  try {
    const ai = getAiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: inputBlocks,
      system_instruction: systemInstruction,
      generation_config: {thinking_level: 'low'},
      store: false,
    });

    const rawText = (interaction.output_text || '').trim();
    if (!rawText) {
      res.status(502).json({
        error: 'Maaf, asisten belum dapat memberikan jawaban saat ini. Silakan coba kirim ulang.',
      });
      return;
    }

    const markerMatch = rawText.match(/\[SARAN_SERVIS:(Parabola|TV LED|Receiver|Elektronik Lain)\]/i);
    const cleanedText = rawText
      .replace(/\[SARAN_SERVIS:(?:Parabola|TV LED|Receiver|Elektronik Lain)\]/gi, '')
      .trim();

    let detectedDevice: 'Parabola' | 'TV LED' | 'Receiver' | 'Elektronik Lain' | undefined;
    if (markerMatch) {
      const val = markerMatch[1].toLowerCase();
      if (val === 'parabola') detectedDevice = 'Parabola';
      else if (val === 'tv led') detectedDevice = 'TV LED';
      else if (val === 'receiver') detectedDevice = 'Receiver';
      else detectedDevice = 'Elektronik Lain';
    }

    res.json({
      reply: cleanedText,
      suggestService: Boolean(markerMatch),
      detectedDevice,
    });
  } catch (err: unknown) {
    const errorObj = err as {status?: number; message?: string};
    const status = typeof errorObj?.status === 'number' ? errorObj.status : 500;
    console.error('[AI Chat Error]', status, errorObj?.message || err);

    if (status === 429) {
      res.status(429).json({
        error:
          'Batas permintaan AI sedang penuh. Silakan coba lagi sebentar lagi atau panggil teknisi langsung.',
      });
      return;
    }
    if (status === 401 || status === 403) {
      res.status(503).json({
        error: 'Kunci API Gemini belum aktif atau tidak valid. Periksa pengaturan di Settings > Secrets.',
      });
      return;
    }
    res.status(502).json({
      error: 'Maaf, terjadi kendala saat menghubungi Asisten Teknisi AI. Silakan coba lagi.',
    });
  }
});

async function startServer(): Promise<void> {
  if (!IS_PROD) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server berjalan di http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server:', err);
  process.exit(1);
});
