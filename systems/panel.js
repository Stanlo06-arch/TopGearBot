const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType
} = require('discord.js');

const {
  MITARBEITER_PANEL_CHANNEL_ID,
  VERWALTUNG_PANEL_CHANNEL_ID,
  LOGO,
  BANNER
} = require('../config/ids');

function buildPanels() {
  const footer = { text: 'Hostet by 𝐈𝐭𝐬𝐅𝐥𝐮♕', iconURL: LOGO };

  const employeeEmbed = new EmbedBuilder()
    .setColor('#7CFF00')
    .setTitle('👨‍🔧 MITARBEITER PANEL')
    .setDescription('Wähle eine Mitarbeiter-Funktion aus.')
    .setThumbnail(LOGO)
    .setImage(BANNER)
    .setFooter(footer);

  const employeeRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('xenon').setLabel('⚡ Xenon').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('stance').setLabel('🚗 Stance').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('kooperation').setLabel('🤝 Koop.').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('suche').setLabel('🔎 Suche').setStyle(ButtonStyle.Secondary)
  );

  const adminEmbed = new EmbedBuilder()
    .setColor('#7CFF00')
    .setTitle('🛠️ VERWALTUNG PANEL')
    .setDescription('Verwaltungs- und Personalvorgänge erstellen.')
    .setThumbnail(LOGO)
    .setImage(BANNER)
    .setFooter(footer);

  const adminRow1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('news').setLabel('📢 News').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('einstellung').setLabel('👤 Einstellung').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('kuendigung').setLabel('📄 Kündigung').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('befoerderung').setLabel('📈 Beförderung').setStyle(ButtonStyle.Success)
  );

  const adminRow2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('urlaub').setLabel('🌴 Urlaub').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('sanktion').setLabel('⚠️ Sanktion').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('hausverbot').setLabel('🚫 Hausverbot').setStyle(ButtonStyle.Danger)
  );

  return {
    employee: { embeds: [employeeEmbed], components: [employeeRow] },
    admin: { embeds: [adminEmbed], components: [adminRow1, adminRow2] }
  };
}

async function sendPanel(client, channelId, payload, name) {
  const channel = await client.channels.fetch(channelId).catch((error) => {
    console.error(`❌ ${name}: Channel ${channelId} konnte nicht geladen werden:`, error.message);
    return null;
  });

  if (!channel) return false;

  // Normale Textkanäle
  if (typeof channel.send === 'function' && channel.isTextBased()) {
    try {
      const messages = await channel.messages.fetch({ limit: 50 }).catch(() => null);
      const existing = messages?.find(
        (message) =>
          message.author?.id === client.user.id &&
          message.embeds?.[0]?.title === payload.embeds[0].data.title
      );

      if (existing) {
        try {
          await existing.edit(payload);
          console.log(`🔄 ${name}: vorhandenes Panel wurde aktualisiert (${existing.id}).`);
        } catch (editError) {
          console.error(`❌ ${name}: vorhandenes Panel konnte nicht aktualisiert werden:`, editError.message);
          return false;
        }
        return true;
      }

      await channel.send(payload);
      console.log(`✅ ${name}: Panel automatisch gesendet.`);
      return true;
    } catch (error) {
      console.error(`❌ ${name}: Panel konnte nicht gesendet werden:`, error.message);
      console.error(`   Prüfe View Channel / Send Messages / Embed Links Berechtigungen.`);
      return false;
    }
  }

  // Falls die ID auf einen Forum-Kanal zeigt: Panel als Thread erstellen.
  if (channel.type === ChannelType.GuildForum && channel.threads?.create) {
    try {
      const existing = channel.threads.cache.find(
        (thread) => thread.name === name && thread.ownerId === client.user.id
      );

      if (existing) {
        console.log(`ℹ️ ${name}: Forum-Thread ist bereits vorhanden (${existing.id}).`);
        return true;
      }

      await channel.threads.create({
        name,
        message: payload,
        reason: `TopGear ${name} automatisch erstellen`
      });
      console.log(`✅ ${name}: Forum-Thread automatisch erstellt.`);
      return true;
    } catch (error) {
      console.error(`❌ ${name}: Forum-Thread konnte nicht erstellt werden:`, error.message);
      return false;
    }
  }

  console.error(`❌ ${name}: ID ${channelId} ist kein unterstützter Text-/Forum-Kanal.`);
  return false;
}

module.exports = (client) => {
  client.once('ready', async () => {
    console.log('🔄 TopGear Panels werden beim Bot-Start geprüft...');
    console.log(`👨‍🔧 Mitarbeiter-Panel: ${MITARBEITER_PANEL_CHANNEL_ID}`);
    console.log(`🛠️ Verwaltung-Panel: ${VERWALTUNG_PANEL_CHANNEL_ID}`);

    const panels = buildPanels();

    await sendPanel(
      client,
      MITARBEITER_PANEL_CHANNEL_ID,
      panels.employee,
      'Mitarbeiter-Panel'
    );

    await sendPanel(
      client,
      VERWALTUNG_PANEL_CHANNEL_ID,
      panels.admin,
      'Verwaltung-Panel'
    );

    console.log('✅ Panel-Prüfung abgeschlossen.');
  });

  client.on('messageCreate', async (message) => {
    if (
      ![MITARBEITER_PANEL_CHANNEL_ID, VERWALTUNG_PANEL_CHANNEL_ID].includes(message.channel.id) ||
      message.author.bot
    ) return;

    setTimeout(() => message.delete().catch(() => {}), 10000);
  });
};
