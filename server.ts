import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { Ytdl, Quality, type VideoFormat } from '@distube/ytdl-core';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const yt = new Ytdl();

app.use(express.json());

// Helper: Extract YouTube Video ID
function extractVideoId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtu.be')) {
      return parsed.pathname.slice(1).split('?')[0];
    }
    if (parsed.hostname.includes('youtube.com')) {
      if (parsed.pathname.startsWith('/shorts/')) {
        return parsed.pathname.split('/shorts/')[1].split('?')[0];
      }
      return parsed.searchParams.get('v');
    }
  } catch {
    if (/^[a-zA-Z0-9_-]{11}$/.test(url.trim())) {
      return url.trim();
    }
  }
  return null;
}

// Helper: Format seconds into MM:SS or HH:MM:SS
function formatDuration(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

// API: YouTube Video Info
app.get('/api/youtube/info', async (req: Request, res: Response) => {
  const url = req.query.url as string;
  if (!url) {
    return res.status(400).json({ error: 'URL do YouTube é obrigatória' });
  }

  const videoId = extractVideoId(url);
  if (!videoId) {
    return res.status(400).json({ error: 'Link do YouTube inválido. Ex: https://www.youtube.com/watch?v=...' });
  }

  const standardUrl = `https://www.youtube.com/watch?v=${videoId}`;

  try {
    let title = 'Vídeo do YouTube';
    let author = 'Canal do YouTube';
    let thumbnail = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
    let duration = 0;

    // 1. Quick and reliable metadata fetch via YouTube oEmbed
    try {
      const oembedRes = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(standardUrl)}&format=json`
      );
      if (oembedRes.ok) {
        const oembedData = (await oembedRes.json()) as { title?: string; author_name?: string };
        if (oembedData.title) title = oembedData.title;
        if (oembedData.author_name) author = oembedData.author_name;
      }
    } catch {
      // Non-fatal
    }

    thumbnail = `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`;

    // 2. Try fetching deep format data via ytdl
    try {
      const info = await yt.getInfo(standardUrl);
      if (info && info.videoDetails) {
        if (info.videoDetails.title) title = info.videoDetails.title;
        if (info.videoDetails.author?.name) author = info.videoDetails.author.name;
        duration = Number(info.videoDetails.lengthSeconds) || 0;
        if (info.videoDetails.thumbnails?.length) {
          thumbnail = info.videoDetails.thumbnails[info.videoDetails.thumbnails.length - 1].url;
        }
      }
    } catch {
      // ytdl fallback if IP rate limited
    }

    const formats = [
      { type: 'video', format: 'mp4', quality: '1080p', label: '1080p Full HD' },
      { type: 'video', format: 'mp4', quality: '720p', label: '720p HD (Recomendado)' },
      { type: 'video', format: 'mp4', quality: '480p', label: '480p SD' },
      { type: 'video', format: 'mp4', quality: '360p', label: '360p Compacto' },
      { type: 'audio', format: 'mp3', quality: '320kbps', label: 'MP3 Áudio 320 kbps (Mais popular)' },
      { type: 'audio', format: 'wav', quality: 'Lossless', label: 'WAV Sem Perdas (Qualidade Estúdio)' },
      { type: 'audio', format: 'm4a', quality: '128kbps', label: 'M4A / AAC Áudio' },
    ];

    return res.json({
      id: videoId,
      url: standardUrl,
      title,
      author,
      thumbnail,
      duration,
      formattedDuration: duration > 0 ? formatDuration(duration) : 'Vídeo Online',
      formats,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Falha ao buscar informações do vídeo';
    return res.status(500).json({ error: message });
  }
});

// API: YouTube Video / Audio Download Stream
app.get('/api/youtube/download', async (req: Request, res: Response) => {
  const url = req.query.url as string;
  const type = (req.query.type as string) || 'video';
  const format = (req.query.format as string) || (type === 'audio' ? 'mp3' : 'mp4');
  const quality = (req.query.quality as string) || '720p';
  const rawTitle = (req.query.title as string) || 'video';

  if (!url) {
    return res.status(400).send('URL é obrigatória');
  }

  const videoId = extractVideoId(url);
  if (!videoId) {
    return res.status(400).send('ID do vídeo inválido');
  }

  const standardUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const sanitizedTitle = rawTitle.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 80);
  const filename = `${sanitizedTitle}.${format}`;

  try {
    const info = await yt.getInfo(standardUrl);
    if (!info || !info.formats || info.formats.length === 0) {
      return res.status(404).send('Nenhum formato disponível para este vídeo.');
    }

    if (type === 'audio') {
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Type', format === 'mp3' ? 'audio/mpeg' : format === 'wav' ? 'audio/wav' : 'audio/mp4');

      // Find best audio format
      let chosenFormat: VideoFormat | undefined;
      const audioFormats = info.formats.filter((f) => f.hasAudio && !f.hasVideo);
      if (audioFormats.length > 0) {
        audioFormats.sort((a, b) => (b.audioBitrate || 0) - (a.audioBitrate || 0));
        chosenFormat = audioFormats[0];
      } else {
        const anyAudio = info.formats.filter((f) => f.hasAudio);
        if (anyAudio.length > 0) {
          anyAudio.sort((a, b) => (b.audioBitrate || 0) - (a.audioBitrate || 0));
          chosenFormat = anyAudio[0];
        }
      }

      if (!chosenFormat) {
        return res.status(404).send('Nenhum formato de áudio disponível para este vídeo');
      }

      const stream = yt.download(info, { format: chosenFormat });

      stream.on('error', (err: unknown) => {
        const errMsg = err instanceof Error ? err.message : 'Erro na stream';
        console.error('ytdl stream error:', errMsg);
        if (!res.headersSent) {
          res.status(500).send('Erro ao processar stream de áudio');
        }
      });

      return stream.pipe(res);
    } else {
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Type', 'video/mp4');

      // Find best video format
      // First, check progressive formats (containing both audio and video)
      const progressiveFormats = info.formats.filter((f) => f.hasVideo && f.hasAudio);
      let chosenFormat: VideoFormat | undefined;

      if (progressiveFormats.length > 0) {
        // Sort highest resolution first
        progressiveFormats.sort((a, b) => (b.height || 0) - (a.height || 0));

        if (quality === '1080p') {
          chosenFormat = progressiveFormats.find((f) => f.qualityLabel?.includes('1080')) || progressiveFormats[0];
        } else if (quality === '720p') {
          chosenFormat = progressiveFormats.find((f) => f.qualityLabel?.includes('720')) || progressiveFormats[0];
        } else if (quality === '480p') {
          chosenFormat = progressiveFormats.find((f) => f.qualityLabel?.includes('480')) || progressiveFormats[0];
        } else if (quality === '360p') {
          chosenFormat = progressiveFormats.find((f) => f.qualityLabel?.includes('360')) || progressiveFormats[progressiveFormats.length - 1];
        } else {
          chosenFormat = progressiveFormats[0];
        }
      } else {
        // Fallback to best available video track
        const videoFormats = info.formats.filter((f) => f.hasVideo);
        if (videoFormats.length > 0) {
          videoFormats.sort((a, b) => (b.height || 0) - (a.height || 0));
          chosenFormat = videoFormats[0];
        }
      }

      if (!chosenFormat) {
        return res.status(404).send('Nenhum formato de vídeo compatível disponível para este vídeo');
      }

      const stream = yt.download(info, { format: chosenFormat });

      stream.on('error', (err: unknown) => {
        const errMsg = err instanceof Error ? err.message : 'Erro na stream';
        console.error('ytdl stream error:', errMsg);
        if (!res.headersSent) {
          res.status(500).send('Erro ao processar stream de vídeo');
        }
      });

      return stream.pipe(res);
    }
  } catch (error) {
    console.error('Download stream error:', error);
    if (!res.headersSent) {
      return res.status(500).send('Não foi possível iniciar o download direto deste vídeo.');
    }
  }
});

// Setup Vite middlewares in development or static serve in production
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, () => {
    console.log(`Convertfree server running at http://localhost:${PORT}`);
  });
}

startServer();
