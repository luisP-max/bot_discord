require('dotenv').config();
const { monitorEventLoopDelay } = require('node:perf_hooks');
const { Client, GatewayIntentBits } = require('discord.js');
const { Player } = require('discord-player');
const { YoutubeExtractor } = require('discord-player-youtubei');

const PREFIX = '!';
const PAGE_SIZE = 10;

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
    queue.metadata.channel.send(text).catch((error) => console.error(`[Message]: ${error.message}`));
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

// Set DEBUG_PLAYER=1 in your .env to see what happens under the hood
if (process.env.DEBUG_PLAYER) {
    player.on('debug', (msg) => console.log(`[Player] ${msg}`));
    player.events.on('debug', (queue, msg) => console.log(`[Queue] ${msg}`));
}

const commands = {
    help(message) {
        const help = [
            ['play <name or URL>', 'p', 'Plays a song, playlist, or mix'],
            ['pause', null, 'Pauses or resumes the music'],
            ['skip', 's', 'Skips the current track'],
            ['queue [page]', 'list, q, mix', 'Displays the current and upcoming tracks'],
            ['remove <number>', 'rm', 'Removes a track from the queue'],
            ['stop', null, 'Stops the music and disconnects the bot'],
            ['ping', null, 'Displays connection diagnostics'],
            ['help', 'h', 'Displays this list'],
        ];

        return message.reply(
            '**Bot commands:**\n' +
            help.map(([usage, alias, text]) =>
                `• \`${PREFIX}${usage}\`${alias ? ` (${alias})` : ''}: ${text}`
            ).join('\n')
        );
    },

    async play(message, args) {
        const channel = message.member.voice.channel;
        if (!channel) return message.reply('Join a voice channel first.');

        const query = args.join(' ');
        if (!query) return message.reply('Enter a song name or a YouTube URL.');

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
            return message.reply(`Could not play that: ${error.message}`);
        }
    },

    skip(message) {
        const queue = player.nodes.get(message.guild.id);
        if (!queue?.isPlaying()) return message.reply('No music is currently playing.');
        queue.node.skip();
        return message.reply('Track skipped.');
    },

    pause(message) {
        const queue = player.nodes.get(message.guild.id);
        if (!queue?.isPlaying()) return message.reply('No music is currently playing.');
        const paused = queue.node.isPaused();
        queue.node.setPaused(!paused);
        return message.reply(paused ? 'Resumed.' : 'Paused.');
    },

    queue(message, args) {
        const queue = player.nodes.get(message.guild.id);
        if (!queue?.currentTrack) return message.reply('The queue is empty.');

        const tracks = [queue.currentTrack, ...queue.tracks.toArray()];
        const pages = Math.ceil(tracks.length / PAGE_SIZE);
        const page = Math.min(Math.max(parseInt(args[0], 10) || 1, 1), pages);
        const start = (page - 1) * PAGE_SIZE;

        const lines = tracks.slice(start, start + PAGE_SIZE).map((track, i) => {
            const position = start + i + 1;
            const mark = position === 1 ? '>' : position === 2 ? '>>' : '-';
            return `${mark} ${position}. **${track.title.slice(0, 80)}** (\`${track.duration}\`)`;
        });

        const mix = queue.currentTrack.playlist?.title;
        return message.reply(
            (mix ? `**Current Mix:** ${mix.slice(0, 100)}\n` : '') +
            `${lines.join('\n')}\n\n` +
            `Page ${page}/${pages} · ${tracks.length} tracks · \`${PREFIX}remove <number>\``
        );
    },

    remove(message, args) {
        const queue = player.nodes.get(message.guild.id);
        if (!queue?.currentTrack) return message.reply('The queue is empty.');
        if (message.member.voice.channelId !== queue.channel?.id) {
            return message.reply('Join the same voice channel as the bot.');
        }

        const position = Number(args[0]);
        const total = queue.tracks.size + 1;
        if (position === 1) return message.reply(`That one is currently playing. Use \`${PREFIX}skip\`.`);
        if (!Number.isInteger(position) || position < 2 || position > total) {
            return message.reply(`Enter a number from \`${PREFIX}queue\` (between 2 and ${total}).`);
        }

        const removed = queue.removeTrack(position - 2);
        if (!removed) return message.reply('Could not remove that track.');
        return message.reply(`Removed #${position}: **${removed.title}**`);
    },

    stop(message) {
        const queue = player.nodes.get(message.guild.id);
        if (!queue) return message.reply('Nothing is playing.');
        queue.delete();
        return message.reply('Music stopped.');
    },

    ping(message) {
        const voicePing = player.nodes.get(message.guild.id)?.ping;
        const lag = (loopDelay.percentile(99) / 1e6).toFixed(0);
        loopDelay.reset();

        return message.reply(
            `**Diagnostics:**\n` +
            `• API Latency: \`${client.ws.ping}ms\`\n` +
            `• Voice Ping: \`${typeof voicePing === 'number' && voicePing >= 0 ? `${voicePing}ms` : 'disconnected'}\`\n` +
            `• Node Event Loop Lag (p99): \`${lag}ms\``
        );
    },
};

const aliases = {
    p: 'play', s: 'skip',
    q: 'queue', list: 'queue', mix: 'queue',
    rm: 'remove',
    h: 'help',
};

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
    console.log(`Bot connected as ${client.user.tag}`);
});

async function main() {
    await player.extractors.register(YoutubeExtractor, {});
    await client.login(process.env.DISCORD_TOKEN);
}

main().catch((error) => {
    console.error('Failed to start bot:', error);
    process.exit(1);
});
