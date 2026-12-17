# Discord Music Bot

A lightweight, low-latency Discord music bot built with Node.js, `discord.js`, and `discord-player`, supporting YouTube tracks, playlists, mixes, and search queries.

## Features

- **YouTube Playback:** Streams single tracks, playlists, mixes, and search queries via `discord-player-youtubei`.
- **Paginated Queue & Mix Support:** Browse the active queue in pages of 10 tracks, view the active mix/playlist title, and remove specific tracks by position.
- **Low-Latency Audio Pipeline:** Bypasses software DSP filters (equalizer, volume transformer, compressor, resampler) and uses native Opus (`@discordjs/opus`) for clean, uncolored audio output.
- **Built-in Diagnostics:** Real-time monitoring of Discord API latency, voice server UDP ping, and Node.js Event Loop delay (`p99`).
- **Automatic Cleanup:** Leaves the voice channel automatically after 30 seconds of inactivity or when the queue finishes.

## Prerequisites

- **Node.js** v18.0 or higher (tested on v24.19.0)
- **FFmpeg** installed on the host system (`sudo apt install ffmpeg` on Ubuntu/Debian)
- **Build tools** (required to compile `@discordjs/opus` natively on Linux, e.g., `build-essential` and `python3`)
- A Discord Bot Token from the [Discord Developer Portal](https://discord.com) with **Message Content Intent** enabled

## Installation

1. Clone the repository:
   ```bash
   git clone https://github.com
   cd bot_discord
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create a `.env` file in the root directory:
   ```env
   DISCORD_TOKEN=your_discord_bot_token_here
   # Optional: enable verbose player and queue logs
   DEBUG_PLAYER=0
   ```

## Usage

Start the bot:
```bash
node index.js
```

### Available Commands

| Command | Aliases | Description |
| :--- | :--- | :--- |
| `!play <query or URL>` | `!p` | Plays a song, playlist, or YouTube Mix in your current voice channel |
| `!skip` | `!s` | Skips the currently playing track |
| `!pause` | — | Pauses or resumes the current playback |
| `!queue [page]` | `!q`, `!list`, `!mix` | Displays the active mix title and the queue in pages of 10 tracks |
| `!remove <number>` | `!rm` | Removes a queued track by its position number in `!queue` |
| `!stop` | — | Stops playback, clears the queue, and leaves the voice channel |
| `!ping` | — | Displays API latency, voice server UDP ping, and Node.js event loop lag (`p99`) |
| `!help` | `!h` | Displays the list of available commands |