# Discord Music Bot

A lightweight Node.js Discord music bot built with `discord.js` and `discord-player`, supporting YouTube songs, playlists, mixes, and text search queries.

## Features

- Play audio from YouTube URLs, playlists, mixes, and search queries.
- Queue management with automatic disconnect when the voice channel is empty or playback ends.
- Basic playback controls via chat commands (`!play`, `!skip`, `!pause`, `!queue`, `!stop`).

## Prerequisites

- **Node.js** v18.0 or higher (tested on v24.19.0)
- **FFmpeg** installed on the host system (`sudo apt install ffmpeg` on Ubuntu/Debian)
- A Discord Bot Token from the [Discord Developer Portal](https://discord.com) with **Message Content Intent** enabled

## Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/luisP-max/bot_discord.git
   cd bot_discord
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create a `.env` file in the root directory and add your bot token:
   ```env
   DISCORD_TOKEN=your_discord_bot_token_here
   ```

## Usage

Start the bot:
```bash
node index.js
```

### Available Commands

| Command | Alias | Description |
| :--- | :--- | :--- |
| `!play <query or URL>` | `!p` | Plays a song, playlist, or YouTube Mix in your current voice channel |
| `!skip` | `!s` | Skips the currently playing track |
| `!pause` | — | Pauses or resumes the current playback |
| `!queue` | `!q` | Displays the current track and up to 10 upcoming tracks |
| `!stop` | — | Stops playback, clears the queue, and leaves the voice channel |
