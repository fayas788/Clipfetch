# ClipFetch

A fast, local YouTube video and audio downloader built with React, Vite, Tailwind CSS, Express, `yt-dlp`, and `ffmpeg`.

## Prerequisites

Install **Node.js 20+**, **`yt-dlp`**, and **`ffmpeg`** on your machine before downloading media.

### macOS (Homebrew)

```bash
brew install node yt-dlp ffmpeg
```

### Windows (winget)

```powershell
winget install OpenJS.NodeJS.LTS yt-dlp.yt-dlp Gyan.FFmpeg
```

### Linux (Debian / Ubuntu)

```bash
sudo apt update && sudo apt install -y ffmpeg python3-pip
pip install -U yt-dlp
```

## Setup & Running Locally

1. Install npm dependencies:

   ```bash
   npm install
   ```

2. Optional environment configuration (copy `.env.example` to `.env`):

   ```bash
   cp .env.example .env
   ```

3. Start both the React client and Express server together:

   ```bash
   npm run dev
   ```

   Open `http://localhost:3000` in your browser.

## Other Commands

- `npm run build` — Build the client bundle and type-check client and server.
- `npm start` — Run the production Express server serving `client/dist` on `PORT` (default `3000`).
- `npm test` — Run Vitest unit and integration tests.
- `npm run lint` — Run ESLint across client, server, and tests.
