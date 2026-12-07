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
    .setTitle('🔧 𝑻𝒖𝒏𝒊𝒏𝒈-𝑷𝒂𝒏𝒆𝒍')
    .setDescription('Wähle eine Mitarbeiter-Funktion aus.')
    .setThumbnail(LOGO)
    .setImage(BANNER)
    .setFooter(footer);

  const employeeRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('xenon').setLabel('⚡ Xenon').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('stance').setLabel('🚗 Stance').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('kooperation').setLabel('🤝 Koop.').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('stagechip').setLabel('🏁 Stagechip').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('suche').setLabel('🔎 Suche').setStyle(ButtonStyle.Secondary)
);

  const adminEmbed = new EmbedBuilder()
    .setColor('#7CFF00')
    .setTitle('🛠️ 𝑽𝒆𝒓𝒘𝒂𝒍𝒕𝒖𝒏𝒈𝒔-𝑷𝒂𝒏𝒆𝒍')
    .setDescription('Wähle eine Funktion aus dem Verwaltungs-Bereich.')
    .setThumbnail(LOGO)
    .setImage(BANNER)
    .setFooter(footer);

  const adminRow1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('einstellung').setLabel('👤 Einstellung').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('befoerderung').setLabel('📈 Beförderung').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('kuendigung').setLabel('📄 Kündigung').setStyle(ButtonStyle.Danger)
  );

  const adminRow2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('urlaub').setLabel('🌴 Urlaub').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('sanktion').setLabel('⚠️ Sanktion').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('hausverbot').setLabel('🚫 Hausverbot').setStyle(ButtonStyle.Danger)
  );

  return {
    employee: { embeds: [employeeEmbed], components: [employeeRow] },
    admin: { embeds: [adminEmbed], components: [adminRow1, adminRow2] }
  };
}

async function refreshPanel(client, channelId, payload, name) {
  const channel = await client.channels.fetch(channelId).catch((error) => {
    console.error(`❌ ${name}: Channel ${channelId} konnte nicht geladen werden: ${error.message}`);
    return null;
  });

  if (!channel) return false;
  if (channel.type === ChannelType.GuildForum) {
    console.error(`❌ ${name}: ${channelId} ist ein Forum-Kanal. Für das Panel wird ein normaler Textkanal benötigt.`);
    return false;
  }
  if (!channel.isTextBased?.() || !channel.messages?.fetch || !channel.send) {
    console.error(`❌ ${name}: ${channelId} unterstützt keine normalen Nachrichten.`);
    return false;
  }

  try {
    const messages = await channel.messages.fetch({ limit: 100 });
    const botMessages = messages.filter((message) => {
      if (message.author?.id !== client.user.id) return false;
      const title = message.embeds?.[0]?.title || '';
      return title.includes('𝑴𝒊𝒕𝒂𝒓𝒃𝒆𝒊𝒕𝒆𝒓-𝑷𝒂𝒏𝒆𝒍') ||
             title.includes('𝑽𝒆𝒓𝒘𝒂𝒍𝒕𝒖𝒏𝒈𝒔-𝑷𝒂𝒏𝒆𝒍') ||
             title.includes('Mitarbeiter-Panel') ||
             title.includes('Verwaltungs-Panel');
    });

    for (const message of botMessages.values()) {
      await message.delete().catch((error) => {
        console.warn(`⚠️ ${name}: Alte Panel-Nachricht ${message.id} konnte nicht gelöscht werden: ${error.message}`);
      });
    }

    await channel.send(payload);
    console.log(`✅ ${name}: aktuelles Panel gesendet.`);
    return true;
  } catch (error) {
    console.error(`❌ ${name}: Panel konnte nicht gesendet werden: ${error.message}`);
    return false;
  }
}

module.exports = (client) => {
  client.once('ready', async () => {
    console.log('🔄 TopGear Panels werden aktualisiert...');
    const panels = buildPanels();

    await refreshPanel(
      client,
      MITARBEITER_PANEL_CHANNEL_ID,
      panels.employee,
      'Mitarbeiter-Panel'
    );

    await refreshPanel(
      client,
      VERWALTUNG_PANEL_CHANNEL_ID,
      panels.admin,
      'Verwaltung-Panel'
    );

    console.log('✅ Panel-Aktualisierung abgeschlossen.');
  });
};
