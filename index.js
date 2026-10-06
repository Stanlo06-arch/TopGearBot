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
// Receives actions from the Railway API and forwards them to the configured Discord channel.
api.post('/api/app/action', async (req, res) => {
  if (!apiAuthorized(req)) {
    console.warn('TopGear App Action: nicht autorisiert.');
    return res.status(401).json({ error: 'Nicht autorisiert.' });
  }

  try {
    const type = String(req.body?.type || '').trim();
    const allowed = ['Xenon'];
    if (!allowed.includes(type)) {
      return res.status(400).json({ error: 'Für diesen App-Vorgang ist aktuell nur Xenon freigeschaltet.' });
    }

    if (!client.isReady()) {
      return res.status(503).json({ error: 'Discord-Bot ist noch nicht bereit.' });
    }

    const channelId = require('./config/ids').XENON_CHANNEL_ID;
    const channel = await client.channels.fetch(channelId).catch(() => null);
    if (!channel || !channel.isTextBased()) {
      return res.status(404).json({ error: `Xenon-Channel nicht gefunden (${channelId}).` });
    }

    const data = req.body?.data || {};
    const name = String(req.body?.name || 'Unbekannt').trim();
    const createdBy = String(req.body?.createdBy || 'Unbekannt').trim();
    const kennzeichen = String(data.kennzeichen || '').trim();
    const farbe = String(data.farbe || '').trim();
    const notizen = String(data.notizen || '').trim();

    if (!name || !kennzeichen || !farbe) {
      return res.status(400).json({ error: 'Xenon-Daten sind unvollständig.' });
    }

    const embed = new EmbedBuilder()
      .setColor('#7CFF00')
      .setAuthor({ name: 'Top Gear Performance', iconURL: require('./config/ids').LOGO })
      .setTitle('⚡ Xenon · App-Auftrag')
      .setDescription(
        `👤 **Kunden Name**\n${name}\n\n` +
        `🔢 **Kennzeichen**\n${kennzeichen}\n\n` +
        `🎨 **Farbe**\n${farbe}`
      )
      .setFooter({ text: `Erstellt von ${createdBy} | Hostet by 𝐈𝐭𝐬𝐅𝐥𝐮♕` })
      .setTimestamp();

    if (req.body?.discordUserId) {
      embed.addFields({ name: 'Discord', value: `<@${String(req.body.discordUserId)}>`, inline: false });
    }
    if (notizen) {
      embed.addFields({ name: '📝 Notizen', value: notizen.slice(0, 1024), inline: false });
    }

    const imageValue = data.image;
    if (imageValue) {
      if (typeof imageValue !== 'string' || !/^data:image\/(png|jpe?g|webp);base64,/i.test(imageValue)) {
        return res.status(400).json({ error: 'Das Xenon-Bild hat ein ungültiges Format.' });
      }
      const match = imageValue.match(/^data:image\/(png|jpe?g|webp);base64,(.+)$/i);
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length > 8 * 1024 * 1024) {
        return res.status(400).json({ error: 'Das Xenon-Bild darf maximal 8 MB groß sein.' });
      }
      const extension = match[1].toLowerCase().replace('jpeg', 'jpg');
      const fileName = `xenon-app-${Date.now()}.${extension}`;
      embed.setImage(`attachment://${fileName}`);
      await channel.send({ embeds: [embed], files: [{ attachment: buffer, name: fileName }] });
    } else {
      await channel.send({ embeds: [embed] });
    }

    console.log(`TopGear App Action: Xenon an Discord gesendet (${channelId}).`);
    return res.json({ ok: true, channelId, type });
  } catch (err) {
    console.error('TopGear App Action Fehler:', err);
    return res.status(500).json({ error: err.message || 'Xenon konnte nicht an Discord gesendet werden.' });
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
