const {
  Client,
  GatewayIntentBits,
  Partials,
  EmbedBuilder
} = require('discord.js');
const express = require('express');
const sharp = require('sharp');

const client = new Client({

  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers
  ],

  partials: [
    Partials.Channel
  ]

});

require('./systems/panel')(client);
require('./systems/news')(client);
require('./systems/stance')(client);
require('./systems/xenon')(client);
require('./systems/urlaub')(client);
require('./systems/sanktion')(client);
require('./systems/kooperation')(client);
require('./systems/verwaltung')(client);
require('./systems/befoerderung')(client);
require('./systems/hausverbot')(client);
require('./systems/welcome')(client);

client.once('ready', () => {

  console.log(
    `${client.user.tag} online`
  );

});

client.login(process.env.TOKEN);


// ===== TopGear App API: Kooperation =====
const api = express();
api.use(express.json({ limit: '20mb' }));

function apiAuthorized(req) {
  const expected = process.env.TOPGEAR_API_KEY;
  return !!expected && req.get('x-topgear-api-key') === expected;
}

function dataUrlToBuffer(value) {
  if (typeof value !== 'string') throw new Error('Ungültiges Bild.');
  const match = value.match(/^data:image\/(png|jpe?g|webp);base64,(.+)$/i);
  if (!match) throw new Error('Nur PNG, JPG oder WebP sind erlaubt.');
  return Buffer.from(match[2], 'base64');
}

async function makeCooperationImage(passBuffer, invoiceBuffer) {
  const width = 900;
  const sectionHeight = 980;
  const imageHeight = 880;
  const label = (text) => Buffer.from(`
    <svg width="${width}" height="100">
      <rect width="100%" height="100%" rx="0" fill="#11151a"/>
      <text x="40" y="64" fill="#8dff00" font-family="Arial, sans-serif" font-size="42" font-weight="700">${text}</text>
    </svg>`);
  const prep = async (buffer) => sharp(buffer)
    .resize({ width, height: imageHeight, fit: 'contain', background: '#0b0e12' })
    .png().toBuffer();
  const [pass, invoice] = await Promise.all([prep(passBuffer), prep(invoiceBuffer)]);
  const canvas = sharp({
    create: { width, height: sectionHeight * 2, channels: 4, background: '#0b0e12' }
  });
  return canvas.composite([
    { input: label('PASSBILD'), top: 0, left: 0 },
    { input: pass, top: 100, left: 0 },
    { input: label('RECHNUNG'), top: sectionHeight, left: 0 },
    { input: invoice, top: sectionHeight + 100, left: 0 }
  ]).png().toBuffer();
}

api.get('/health', (req, res) => res.json({ ok: true, service: 'TopGear Discord Bot API' }));

// ===== TopGear App -> Discord Action Bridge =====
// Receives actions from the Railway API and forwards them to the configured Discord destination.
const IDS = require('./config/ids');

const ACTION_TARGETS = {
  Xenon: { id: IDS.XENON_CHANNEL_ID, label: 'Xenon' },
  Stance: { id: IDS.STANCE_CHANNEL_ID, label: 'Stance' },
  Urlaub: { id: IDS.URLAUB_CHANNEL_ID, label: 'Urlaub' },
  Sanktion: { id: IDS.SANKTION_CHANNEL_ID, label: 'Sanktion' },
  Hausverbot: { id: IDS.HAUSVERBOT_CHANNEL_ID, label: 'Hausverbot' },
  Einstellung: { id: IDS.EINSTELLUNG_CHANNEL_ID, label: 'Einstellung' },
  Kündigung: { id: IDS.KUENDIGUNG_CHANNEL_ID, label: 'Kündigung' },
  Beförderung: { id: IDS.PROMOTION_THREAD_ID, label: 'Beförderung' },
  Kooperation: { id: IDS.COOPERATION_CHANNEL_ID, label: 'Kooperation' }
};

const ACTION_COLORS = {
  Xenon: '#7CFF00', Stance: '#7CFF00', Urlaub: '#4DA6FF',
  Sanktion: '#FFB020', Hausverbot: '#FF4D4D', Einstellung: '#7CFF00',
  Kündigung: '#FF4D4D', Beförderung: '#B56CFF', Ankündigung: '#7CFF00', Kooperation: '#7CFF00'
};

function cleanValue(value) {
  if (value === undefined || value === null) return '';
  if (typeof value === 'object') {
    try { return JSON.stringify(value); } catch { return String(value); }
  }
  return String(value).trim();
}

function actionChannelId(type, data) {
  if (type === 'Ankündigung') {
    // Ankündigungen können ihr Ziel aus dem App-Payload mitgeben.
    return cleanValue(data?.channelId || data?.discordChannelId || data?.targetChannelId);
  }
  return ACTION_TARGETS[type]?.id || '';
}

api.post('/api/app/action', async (req, res) => {
  if (!apiAuthorized(req)) {
    console.warn('TopGear App Action: nicht autorisiert.');
    return res.status(401).json({ error: 'Nicht autorisiert.' });
  }

  try {
    const type = String(req.body?.type || '').trim();
    const allowed = ['Xenon', 'Stance', 'Urlaub', 'Sanktion', 'Hausverbot', 'Beförderung', 'Einstellung', 'Kündigung', 'Ankündigung', 'Kooperation'];
    if (!allowed.includes(type)) {
      return res.status(400).json({ error: 'Unbekannter Discord-Vorgang.' });
    }

    if (!client.isReady()) {
      return res.status(503).json({ error: 'Discord-Bot ist noch nicht bereit.' });
    }

    const data = req.body?.data && typeof req.body.data === 'object' ? req.body.data : {};
    const name = String(req.body?.name || data.name || 'Unbekannt').trim();
    const createdBy = String(req.body?.createdBy || 'Unbekannt').trim();
    const discordUserId = cleanValue(req.body?.discordUserId || data.discordUserId);
    const channelId = actionChannelId(type, data);

    if (!channelId) {
      return res.status(400).json({ error: `Für ${type} ist kein Discord-Ziel konfiguriert.` });
    }

    const channel = await client.channels.fetch(channelId).catch(() => null);
    if (!channel || !channel.isTextBased?.()) {
      return res.status(404).json({ error: `Discord-Ziel für ${type} nicht gefunden (${channelId}).` });
    }

    if (channel.isThread?.() && channel.archived) {
      await channel.setArchived(false).catch(() => {});
    }

    const ignored = new Set(['type', 'name', 'createdBy', 'username', 'discordUserId', 'image', 'passbild', 'rechnung', 'channelId', 'discordChannelId', 'targetChannelId']);
    const fields = Object.entries(data)
      .filter(([key, value]) => !ignored.has(key) && cleanValue(value) !== '')
      .slice(0, 12)
      .map(([key, value]) => ({
        name: key.charAt(0).toUpperCase() + key.slice(1),
        value: cleanValue(value).slice(0, 1024),
        inline: false
      }));

    const titleMap = {
      Xenon: '⚡ Xenon · App-Auftrag',
      Stance: '🚗 Stance · App-Auftrag',
      Urlaub: '🌴 Urlaub · App-Vorgang',
      Sanktion: '⚠️ Sanktion · App-Vorgang',
      Hausverbot: '🚫 Hausverbot · App-Vorgang',
      Einstellung: '👤 Einstellung · App-Vorgang',
      Kündigung: '📤 Kündigung · App-Vorgang',
      Beförderung: '⬆️ Beförderung · App-Vorgang',
      Ankündigung: '📢 Ankündigung · App-Vorgang',
      Kooperation: '🤝 Kooperation · App-Vorgang'
    };

    const embed = new EmbedBuilder()
      .setColor(ACTION_COLORS[type] || '#7CFF00')
      .setAuthor({ name: 'Top Gear Performance', iconURL: IDS.LOGO })
      .setTitle(titleMap[type] || `TopGear App · ${type}`)
      .setDescription(`👤 **Mitarbeiter**\n${name}\n\n🧑‍💼 **Ausgeführt von**\n${createdBy}`)
      .setFooter({ text: `Erstellt von ${createdBy} | Hostet by 𝐈𝐭𝐬𝐅𝐥𝐮♕` })
      .setTimestamp();

    if (discordUserId) {
      embed.addFields({ name: 'Discord', value: `<@${discordUserId}>`, inline: false });
    }
    if (fields.length) embed.addFields(fields);

    const imageValue = data.image;
    if (imageValue && /^data:image\/(png|jpe?g|webp);base64,/i.test(imageValue)) {
      const match = imageValue.match(/^data:image\/(png|jpe?g|webp);base64,(.+)$/i);
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length > 8 * 1024 * 1024) {
        return res.status(400).json({ error: 'Das Bild darf maximal 8 MB groß sein.' });
      }
      const extension = match[1].toLowerCase().replace('jpeg', 'jpg');
      const fileName = `app-${type.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}-${Date.now()}.${extension}`;
      embed.setImage(`attachment://${fileName}`);
      await channel.send({ embeds: [embed], files: [{ attachment: buffer, name: fileName }] });
    } else {
      await channel.send({ embeds: [embed] });
    }

    console.log(`TopGear App Action: ${type} an Discord gesendet (${channelId}).`);
    return res.json({ ok: true, channelId, type });
  } catch (err) {
    console.error('TopGear App Action Fehler:', err);
    return res.status(500).json({ error: err.message || 'Discord-Vorgang fehlgeschlagen.' });
  }
});

api.post('/api/cooperation', async (req, res) => {
  if (!apiAuthorized(req)) return res.status(401).json({ error: 'Nicht autorisiert.' });
  try {
    const { company, passImage, invoiceImage } = req.body || {};
    if (!String(company || '').trim()) return res.status(400).json({ error: 'Firma fehlt.' });
    const passBuffer = dataUrlToBuffer(passImage);
    const invoiceBuffer = dataUrlToBuffer(invoiceImage);
    if (passBuffer.length > 5 * 1024 * 1024 || invoiceBuffer.length > 5 * 1024 * 1024) {
      return res.status(400).json({ error: 'Bilder dürfen jeweils maximal 5 MB groß sein.' });
    }
    if (!client.isReady()) return res.status(503).json({ error: 'Discord-Bot ist noch nicht bereit.' });
    const channel = await client.channels.fetch(process.env.COOPERATION_CHANNEL_ID || require('./config/ids').COOPERATION_CHANNEL_ID);
    if (!channel || !channel.isTextBased()) return res.status(404).json({ error: 'Kooperations-Channel nicht gefunden.' });

    const composite = await makeCooperationImage(passBuffer, invoiceBuffer);
    const fileName = `kooperation-${Date.now()}.png`;
    const embed = new EmbedBuilder()
      .setColor('#7CFF00')
      .setTitle('🤝 Kooperation')
      .setDescription(`🏢 **Firma**\n${String(company).trim()}\n\n👤 **Passbild**\n🧾 **Rechnung**\n\nBeide Dokumente sind unten direkt sichtbar.`)
      .setImage(`attachment://${fileName}`)
      .setFooter({ text: 'Top Gear Performance · Hostet by 𝐈𝐭𝐬𝐅𝐥𝐮♕' })
      .setTimestamp();

    await channel.send({ embeds: [embed], files: [{ attachment: composite, name: fileName }] });
    return res.json({ ok: true, message: 'Kooperation an Discord gesendet.' });
  } catch (err) {
    console.error('Kooperation API Fehler:', err);
    return res.status(500).json({ error: err.message || 'Kooperation konnte nicht gesendet werden.' });
  }
});

const API_PORT = Number(process.env.PORT) || 3001;
api.listen(API_PORT, '0.0.0.0', () => console.log(`TopGear Discord API läuft auf Port ${API_PORT}`));
