import 'dotenv/config';
import { createApp } from './app.js';
import { getServerPort, isDevApi } from './config.js';
import { checkSystemBinaries } from './utils/systemCheck.js';

async function main() {
  const port = getServerPort();
  const app = createApp({ serveClientDist: !isDevApi() });

  const health = await checkSystemBinaries(true);
  if (!health.ytDlp.installed || !health.ffmpeg.installed) {
    console.warn(
      `[startup] Missing media binaries: yt-dlp=${health.ytDlp.installed}, ffmpeg=${health.ffmpeg.installed}`
    );
  } else {
    console.info(
      `[startup] Verified yt-dlp (${health.ytDlp.version}) and ffmpeg`
    );
  }

  app.listen(port, () => {
    console.info(`[server] Listening on http://localhost:${port}`);
  });
}

void main();
