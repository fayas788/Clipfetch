import { spawn } from 'node:child_process';

export interface BinaryStatus {
  installed: boolean;
  version: string | null;
}

export interface SystemHealth {
  ok: boolean;
  ytDlp: BinaryStatus;
  ffmpeg: BinaryStatus;
}

function checkBinary(
  command: string,
  args: string[]
): Promise<BinaryStatus> {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      resolve({ installed: false, version: null });
    }, 4000);

    child.stdout.on('data', (chunk: Buffer) => {
      if (stdout.length < 512) {
        stdout += chunk.toString('utf8');
      }
    });

    child.on('error', () => {
      clearTimeout(timer);
      resolve({ installed: false, version: null });
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) {
        const firstLine = stdout.trim().split('\n')[0]?.trim() || 'installed';
        resolve({ installed: true, version: firstLine });
      } else {
        resolve({ installed: false, version: null });
      }
    });
  });
}

let cachedHealth: { value: SystemHealth; expiresAt: number } | null = null;

export async function checkSystemBinaries(force = false): Promise<SystemHealth> {
  const now = Date.now();
  if (!force && cachedHealth && now < cachedHealth.expiresAt) {
    return cachedHealth.value;
  }

  const [ytDlp, ffmpeg] = await Promise.all([
    checkBinary('yt-dlp', ['--version']),
    checkBinary('ffmpeg', ['-version']),
  ]);

  const value: SystemHealth = {
    ok: ytDlp.installed && ffmpeg.installed,
    ytDlp,
    ffmpeg,
  };

  // Cache for 15s when healthy, 3s when missing so newly installed binaries are picked up fast
  cachedHealth = {
    value,
    expiresAt: now + (value.ok ? 15000 : 3000),
  };

  return value;
}
