require('dotenv').config();
const { monitorEventLoopDelay } = require('node:perf_hooks');
const { Client, GatewayIntentBits } = require('discord.js');
const { Player } = require('discord-player');
const { YoutubeExtractor } = require('discord-player-youtubei');

const PREFIX = '!';

const loopDelay = monitorEventLoopDelay({ resolution: 20 });
loopDelay.enable();

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
    ],
});

const player = new Player(client);

const AUDIO_OPTIONS = {
    disableVolume: true,
    disableEqualizer: true,
    disableBiquad: true,
    disableFilterer: true,
    disableResampler: true,
    disableCompressor: true,
    disableReverb: true,
    disableSeeker: true,
};

function notify(queue, text) {
    queue.metadata.channel.send(text).catch((error) => console.error(`[Message Error]: ${error.message}`));
}

player.events.on('playerStart', (queue, track) => {
    notify(queue, `Now playing: **${track.title}** (\`${track.duration}\`)`);
});

player.events.on('audioTrackAdd', (queue, track) => {
    if (queue.isPlaying()) notify(queue, `Added to queue: **${track.title}**`);
});

player.events.on('audioTracksAdd', (queue, tracks) => {
    notify(queue, `Added playlist/mix: **${tracks.length} tracks**.`);
});

player.events.on('playerError', (queue, error) => {
    console.error('[Player Error]:', error);
    notify(queue, 'An error occurred while playing this track.');
});

player.events.on('error', (queue, error) => {
    console.error('[Queue Error]:', error);
});

// Set DEBUG_PLAYER=1 in your .env file to inspect internal player logs
if (process.env.DEBUG_PLAYER) {
    player.on('debug', (msg) => console.log(`[Player] ${msg}`));
    player.events.on('debug', (queue, msg) => console.log(`[Queue] ${msg}`));
}

const commands = {
    async play(message, args) {
        const channel = message.member.voice.channel;
        if (!channel) return message.reply('You must join a voice channel first.');

        const query = args.join(' ');
        if (!query) return message.reply('Please provide a song name or a YouTube URL.');

        try {
            await player.play(channel, query, {
                requestedBy: message.author,
                nodeOptions: {
                    ...AUDIO_OPTIONS,
                    metadata: { channel: message.channel },
                    selfDeaf: true,
                    leaveOnEmpty: true,
                    leaveOnEmptyCooldown: 30000,
                    leaveOnEnd: true,
                    leaveOnEndCooldown: 30000,
                },
            });
        } catch (error) {
            console.error(error);
            return message.reply(`Could not play that track: ${error.message}`);
        }
    },

    skip(message) {
        const queue = player.nodes.get(message.guild.id);
        if (!queue?.isPlaying()) return message.reply('There is no music currently playing.');
        queue.node.skip();
        return message.reply('Skipped current track.');
    },

    pause(message) {
        const queue = player.nodes.get(message.guild.id);
        if (!queue?.isPlaying()) return message.reply('There is no music currently playing.');
        const paused = queue.node.isPaused();
        queue.node.setPaused(!paused);
        return message.reply(paused ? 'Resumed playback.' : 'Paused playback.');
    },

    queue(message) {
        const queue = player.nodes.get(message.guild.id);
        if (!queue?.currentTrack) return message.reply('The queue is currently empty.');
        const upcoming = queue.tracks.toArray().slice(0, 10)
            .map((track, i) => `${i + 1}. **${track.title.slice(0, 100)}** (\`${track.duration}\`)`)
            .join('\n');

        return message.reply(
            `**Now Playing:** ${queue.currentTrack.title.slice(0, 100)}\n\n` +
            (upcoming ? `**Up Next:**\n${upcoming}` : '*No more tracks in queue.*')
        );
    },

    stop(message) {
        const queue = player.nodes.get(message.guild.id);
        if (!queue) return message.reply('Nothing is playing right now.');
        queue.delete();
        return message.reply('Stopped playback and left the voice channel.');
    },

    ping(message) {
        const voicePing = player.nodes.get(message.guild.id)?.ping;
        const lag = (loopDelay.percentile(99) / 1e6).toFixed(0);
        loopDelay.reset();

        return message.reply(
            `**Diagnostics:**\n` +
            `- **API Latency:** \`${client.ws.ping}ms\`\n` +
            `- **Voice Ping:** \`${typeof voicePing === 'number' && voicePing >= 0 ? `${voicePing}ms` : 'disconnected'}\`\n` +
            `- **Node Event Loop Lag (p99):** \`${lag}ms\``
        );
    },
};

const aliases = { p: 'play', s: 'skip', q: 'queue' };

client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.guild || !message.content.startsWith(PREFIX)) return;

    const args = message.content.slice(PREFIX.length).trim().split(/ +/);
    const name = args.shift().toLowerCase();
    const command = Object.hasOwn(aliases, name) ? aliases[name] : name;
    if (!Object.hasOwn(commands, command)) return;

    try {
        await commands[command](message, args);
    } catch (error) {
        console.error(`[Command ${command}]:`, error);
    }
});

client.once('clientReady', () => {
    console.log(`Bot is online as ${client.user.tag}`);
});

async function main() {
    await player.extractors.register(YoutubeExtractor, {});
    await client.login(process.env.DISCORD_TOKEN);
}

main().catch((error) => {
    console.error('Failed to start bot:', error);
    process.exit(1);
});
