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
    queue.metadata.channel.send(text).catch((error) => console.error(`[Mensaje]: ${error.message}`));
}

player.events.on('playerStart', (queue, track) => {
    notify(queue, `🎶 Sonando ahora: **${track.title}** (\`${track.duration}\`)`);
});

player.events.on('audioTrackAdd', (queue, track) => {
    if (queue.isPlaying()) notify(queue, `✅ Añadida a la cola: **${track.title}**`);
});

player.events.on('audioTracksAdd', (queue, tracks) => {
    notify(queue, `📚 Playlist/mix añadida: **${tracks.length} canciones**.`);
});

player.events.on('playerError', (queue, error) => {
    console.error('[Player Error]:', error);
    notify(queue, '⚠️ Hubo un error al reproducir esta canción.');
});

player.events.on('error', (queue, error) => {
    console.error('[Queue Error]:', error);
});

// Pon DEBUG_PLAYER=1 en tu .env para ver qué ocurre por dentro
if (process.env.DEBUG_PLAYER) {
    player.on('debug', (msg) => console.log(`[Player] ${msg}`));
    player.events.on('debug', (queue, msg) => console.log(`[Queue] ${msg}`));
}

const commands = {
    async play(message, args) {
        const channel = message.member.voice.channel;
        if (!channel) return message.reply('❌ Primero entra a un canal de voz.');

        const query = args.join(' ');
        if (!query) return message.reply('❌ Escribe el nombre de una canción o una URL de YouTube.');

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
            return message.reply(`❌ No pude reproducir eso: ${error.message}`);
        }
    },

    skip(message) {
        const queue = player.nodes.get(message.guild.id);
        if (!queue?.isPlaying()) return message.reply('❌ No hay música sonando.');
        queue.node.skip();
        return message.reply('⏭️ Canción saltada.');
    },

    pause(message) {
        const queue = player.nodes.get(message.guild.id);
        if (!queue?.isPlaying()) return message.reply('❌ No hay música sonando.');
        const paused = queue.node.isPaused();
        queue.node.setPaused(!paused);
        return message.reply(paused ? '▶️ Reanudado.' : '⏸️ En pausa.');
    },

    queue(message) {
        const queue = player.nodes.get(message.guild.id);
        if (!queue?.currentTrack) return message.reply('❌ La cola está vacía.');
        const upcoming = queue.tracks.toArray().slice(0, 10)
            .map((track, i) => `${i + 1}. **${track.title.slice(0, 100)}** (\`${track.duration}\`)`)
            .join('\n');

        return message.reply(
            `🎵 **Sonando:** ${queue.currentTrack.title}\n\n` +
            (upcoming ? `**A continuación:**\n${upcoming}` : '*No hay más canciones en la cola.*')
        );
    },

    stop(message) {
        const queue = player.nodes.get(message.guild.id);
        if (!queue) return message.reply('❌ No hay nada sonando.');
        queue.delete();
        return message.reply('⏹️ Música detenida.');
    },

    ping(message) {
        const voicePing = player.nodes.get(message.guild.id)?.ping;
        const lag = (loopDelay.percentile(99) / 1e6).toFixed(0);
        loopDelay.reset();

        return message.reply(
            `🏓 **Diagnóstico:**\n` +
            `• Latencia API: \`${client.ws.ping}ms\`\n` +
            `• Ping de voz: \`${typeof voicePing === 'number' && voicePing >= 0 ? `${voicePing}ms` : 'sin conexión'}\`\n` +
            `• Retraso de Node (p99): \`${lag}ms\``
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
        console.error(`[Comando ${command}]:`, error);
    }
});

client.once('clientReady', () => {
    console.log(`✅ Bot conectado como ${client.user.tag}`);
});

async function main() {
    await player.extractors.register(YoutubeExtractor, {});
    await client.login(process.env.DISCORD_TOKEN);
}

main().catch((error) => {
    console.error('No se pudo iniciar el bot:', error);
    process.exit(1);
});