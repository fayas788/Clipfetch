import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../server/src/app.js';
import type { YtDlpRawInfo } from '../server/src/services/ytdlp.js';

describe('POST /api/info integration', () => {
  it('returns normalized video metadata with mocked yt-dlp output', async () => {
    const mockRawInfo: YtDlpRawInfo = {
      id: 'dQw4w9WgXcQ',
      title: 'Sample Studio Session — Live Cut',
      channel: 'Studio Sessions',
      duration: 213,
      thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/maxresdefault.jpg',
      formats: [
        {
          format_id: '140',
          ext: 'm4a',
          vcodec: 'none',
          acodec: 'mp4a.40.2',
          filesize: 3_400_000,
          abr: 128,
        },
        {
          format_id: '137',
          ext: 'mp4',
          height: 1080,
          vcodec: 'avc1.640028',
          acodec: 'none',
          filesize: 45_000_000,
        },
        {
          format_id: '136',
          ext: 'mp4',
          height: 720,
          vcodec: 'avc1.4d401f',
          acodec: 'none',
          filesize: 24_000_000,
        },
      ],
    };

    const mockExecutor = vi.fn(async (_args: string[]) => mockRawInfo);
    const app = createApp({ apiDeps: { infoExecutor: mockExecutor } });

    const res = await request(app)
      .post('/api/info')
      .send({ url: 'https://youtu.be/dQw4w9WgXcQ' });

    expect(res.status).toBe(200);
    expect(mockExecutor).toHaveBeenCalledWith([
      '-J',
      '--no-playlist',
      '--no-warnings',
      '--',
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    ]);
    expect(res.body).toMatchObject({
      id: 'dQw4w9WgXcQ',
      title: 'Sample Studio Session — Live Cut',
      channel: 'Studio Sessions',
      duration: 213,
      durationText: '3:33',
      isPlaylist: false,
      itemCount: 1,
    });

    expect(res.body.videoQualities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          quality: '1080p',
          height: 1080,
          estimatedBytes: 48_400_000,
        }),
        expect.objectContaining({
          quality: '720p',
          height: 720,
          estimatedBytes: 27_400_000,
        }),
      ])
    );

    expect(res.body.audioFormats.map((a: { id: string }) => a.id)).toEqual([
      'mp3-320',
      'mp3-192',
      'm4a',
      'opus',
    ]);
  });

  it('rejects disallowed hosts before invoking yt-dlp', async () => {
    const mockExecutor = vi.fn();
    const app = createApp({ apiDeps: { infoExecutor: mockExecutor } });

    const res = await request(app)
      .post('/api/info')
      .send({ url: 'https://example.com/watch?v=123456' });

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('YouTube');
    expect(mockExecutor).not.toHaveBeenCalled();
  });

  it('responds to CORS and private network preflight requests on /api', async () => {
    const app = createApp();
    const res = await request(app)
      .options('/api/health')
      .set('Origin', 'https://clipfetch.vercel.app')
      .set('Access-Control-Request-Private-Network', 'true');

    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-origin']).toBe(
      'https://clipfetch.vercel.app'
    );
    expect(res.headers['access-control-allow-private-network']).toBe('true');
  });
});
