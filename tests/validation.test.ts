import { describe, expect, it } from 'vitest';
import {
  mapQualityToYtDlpArgs,
  sanitizeFilename,
  validateYouTubeUrl,
  ValidationError,
} from '../server/src/utils/validation.js';

describe('validateYouTubeUrl', () => {
  it('accepts standard watch URLs on allowed hosts', () => {
    const res = validateYouTubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s');
    expect(res.videoId).toBe('dQw4w9WgXcQ');
    expect(res.normalizedUrl).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    expect(res.isPlaylistOnly).toBe(false);
  });

  it('accepts youtu.be, m.youtube.com, Shorts, and playlist URLs', () => {
    const shortLink = validateYouTubeUrl('https://youtu.be/jNQXAC9IVRw?si=abc');
    expect(shortLink.videoId).toBe('jNQXAC9IVRw');

    const shorts = validateYouTubeUrl('https://m.youtube.com/shorts/aqz-KE-bpKQ');
    expect(shorts.videoId).toBe('aqz-KE-bpKQ');

    const playlist = validateYouTubeUrl(
      'https://youtube.com/playlist?list=PLFgquLnL59alCl_2TQvOiD5Vgm1hCaGSI'
    );
    expect(playlist.isPlaylistOnly).toBe(true);
    expect(playlist.playlistId).toBe('PLFgquLnL59alCl_2TQvOiD5Vgm1hCaGSI');
  });

  it('rejects non-YouTube hosts, non-http schemes, and private addresses', () => {
    expect(() => validateYouTubeUrl('https://vimeo.com/123456')).toThrow(
      ValidationError
    );
    expect(() => validateYouTubeUrl('http://127.0.0.1:3000/watch?v=abc12345')).toThrow(
      ValidationError
    );
    expect(() => validateYouTubeUrl('javascript:alert(1)')).toThrow(
      ValidationError
    );
    expect(() => validateYouTubeUrl('https://user:pass@youtube.com/watch?v=dQw4w9WgXcQ')).toThrow(
      ValidationError
    );
  });
});

describe('sanitizeFilename', () => {
  it('strips path separators, control characters, and caps at 120 chars', () => {
    const dirty = '../../evil\\path\u0000<video>:name*?"|   here';
    const cleaned = sanitizeFilename(dirty);
    expect(cleaned).not.toContain('/');
    expect(cleaned).not.toContain('\\');
    expect(cleaned).not.toContain('..');
    expect(cleaned).not.toMatch(/[<>:"|?*]/);
    expect(cleaned).toBe('evil path video name here');

    const longName = 'A'.repeat(180);
    expect(sanitizeFilename(longName).length).toBe(120);
  });

  it('falls back cleanly when input becomes empty', () => {
    expect(sanitizeFilename('///...***')).toBe('youtube-download');
  });
});

describe('mapQualityToYtDlpArgs', () => {
  it('maps allowed video qualities to the expected yt-dlp mp4 argument array', () => {
    const mapped = mapQualityToYtDlpArgs({
      kind: 'video',
      quality: '1080p',
      format: 'mp4',
    });
    expect(mapped.args).toEqual([
      '-f',
      'bv*[height<=1080]+ba/b[height<=1080]',
      '--merge-output-format',
      'mp4',
    ]);
    expect(mapped.extension).toBe('mp4');
  });

  it('maps allowed audio presets and rejects unsupported qualities or formats', () => {
    const mp3High = mapQualityToYtDlpArgs({
      kind: 'audio',
      quality: 'mp3-320',
      format: 'mp3',
    });
    expect(mp3High.args).toEqual([
      '-x',
      '--audio-format',
      'mp3',
      '--audio-quality',
      '0',
    ]);

    const mp3Mid = mapQualityToYtDlpArgs({
      kind: 'audio',
      quality: 'mp3-192',
      format: 'mp3',
    });
    expect(mp3Mid.args).toEqual([
      '-x',
      '--audio-format',
      'mp3',
      '--audio-quality',
      '192K',
    ]);

    const opus = mapQualityToYtDlpArgs({
      kind: 'audio',
      quality: 'opus',
    });
    expect(opus.extension).toBe('opus');

    expect(() =>
      mapQualityToYtDlpArgs({ kind: 'video', quality: '9999p' })
    ).toThrow(ValidationError);
    expect(() =>
      mapQualityToYtDlpArgs({ kind: 'audio', quality: 'flac' })
    ).toThrow(ValidationError);
  });
});
