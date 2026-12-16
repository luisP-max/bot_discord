require('dotenv').config();
const { Client, GatewayIntentBits } = require('discord.js');
const { Player } = require('discord-player');
const { YoutubeExtractor } = require('discord-player-youtubei');


const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
    ],
});

const player = new Player(client);

async function setupPlayer() {
    await player.extractors.register(YoutubeExtractor, {});
}

player.events.on('playerStart', (queue, track) => {
    queue.metadata.channel.send(` Now playing: **${track.title}** (\`${track.duration}\`)`);
});

player.events.on('audioTrackAdd', (queue, track) => {
    if (queue.tracks.size > 0) {
        queue.metadata.channel.send(` Added to queue: **${track.title}**`);
    }
});

player.events.on('audioTracksAdd', (queue, tracks) => {
    queue.metadata.channel.send(` Added playlist/mix: **${tracks.length} tracks** queued.`);
});

player.events.on('playerError', (queue, error) => {
    console.error(`[Player Error]: ${error.message}`);
    queue.metadata.channel.send(' An error occurred while playing this track.');
});

player.events.on('error', (queue, error) => {
    console.error(`[Queue Error]: ${error.message}`);
});

client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.guild) return;

    const prefix = '!';
    if (!message.content.startsWith(prefix)) return;

    const args = message.content.slice(prefix.length).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    if (command === 'play' || command === 'p') {
        const channel = message.member.voice.channel;
        if (!channel) {
            return message.reply(' You need to be in a voice channel first.');
        }

        const query = args.join(' ');
        if (!query) {
            return message.reply(' Please provide a song name or a YouTube/Mix URL.');
        }

        try {
            await player.play(channel, query, {
                nodeOptions: {
                    metadata: { channel: message.channel },
                    leaveOnEmpty: true,
                    leaveOnEmptyCooldown: 30000,
                    leaveOnEnd: true,
                    leaveOnEndCooldown: 30000,
                },
            });
        } catch (error) {
            console.error(error);
            return message.reply(` Could not play that track: ${error.message}`);
        }
    }

    if (command === 'skip' || command === 's') {
        const queue = player.nodes.get(message.guild.id);
        if (!queue || !queue.isPlaying()) {
            return message.reply(' There is no music currently playing.');
        }
        queue.node.skip();
        return message.reply(' Skipped current track.');
    }

    if (command === 'pause') {
        const queue = player.nodes.get(message.guild.id);
        if (!queue || !queue.isPlaying()) {
            return message.reply(' There is no music currently playing.');
        }
        const paused = queue.node.isPaused();
        queue.node.setPaused(!paused);
        return message.reply(paused ? ' Resumed playback.' : ' Paused playback.');
    }

    if (command === 'queue' || command === 'q') {
        const queue = player.nodes.get(message.guild.id);
        if (!queue || !queue.currentTrack) {
            return message.reply(' The queue is currently empty.');
        }
        const upcoming = queue.tracks.toArray().slice(0, 10)
            .map((track, idx) => `${idx + 1}. **${track.title}** (\`${track.duration}\`)`)
            .join('\n');

        return message.reply(
            `🎵 **Now Playing:** ${queue.currentTrack.title}\n\n` +
            (upcoming ? `**Up Next:**\n${upcoming}` : '*No more tracks in queue.*')
        );
    }

    if (command === 'stop') {
        const queue = player.nodes.get(message.guild.id);
        if (!queue) {
            return message.reply(' Nothing is playing right now.');
        }
        queue.delete();
        return message.reply(' Stopped playback and left the voice channel.');
    }
});

client.once('clientReady', () => {
    console.log(` Bot is online as ${client.user.tag}`);
});

setupPlayer().then(() => {
    client.login(process.env.DISCORD_TOKEN);
});
