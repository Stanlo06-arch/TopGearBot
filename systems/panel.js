const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} = require('discord.js');

const { MITARBEITER_PANEL_CHANNEL_ID, VERWALTUNG_PANEL_CHANNEL_ID, LOGO, BANNER } = require('../config/ids');

module.exports = (client) => {
  client.once('ready', async () => {
    try {
      console.log('🔄 TopGear Panels werden aktualisiert...');
      const employeeChannel = await client.channels.fetch(MITARBEITER_PANEL_CHANNEL_ID).catch(() => null);
      const adminChannel = await client.channels.fetch(VERWALTUNG_PANEL_CHANNEL_ID).catch(() => null);

      if (!employeeChannel || !employeeChannel.isTextBased()) {
        console.log('❌ Mitarbeiter-Panel-Channel nicht gefunden.');
      }
      if (!adminChannel || !adminChannel.isTextBased()) {
        console.log('❌ Verwaltung-Panel-Channel nicht gefunden.');
      }
      if ((!employeeChannel || !employeeChannel.isTextBased()) && (!adminChannel || !adminChannel.isTextBased())) return;

      for (const channel of [employeeChannel, adminChannel]) {
        if (!channel || !channel.isTextBased()) continue;
        const messages = await channel.messages.fetch({ limit: 100 });
        for (const message of messages.values()) {
          if (message.author.id === client.user.id) await message.delete().catch(() => {});
        }
      }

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
        new ButtonBuilder().setCustomId('kuendigung').setLabel('📄 Kündigung').setStyle(ButtonStyle.Danger)
      );

      const adminRow2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('urlaub').setLabel('🌴 Urlaub').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('sanktion').setLabel('⚠️ Sanktion').setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId('hausverbot').setLabel('🚫 Hausverbot').setStyle(ButtonStyle.Danger)
      );

      if (employeeChannel && employeeChannel.isTextBased()) {
        await employeeChannel.send({ embeds: [employeeEmbed], components: [employeeRow] });
      }

      if (adminChannel && adminChannel.isTextBased()) {
        await adminChannel.send({ embeds: [adminEmbed], components: [adminRow1, adminRow2] });
      }
      console.log('✅ Mitarbeiter- und Verwaltung-Panel wurden gesendet.');
    } catch (error) {
      console.error('❌ Panel Fehler:', error);
    }
  });

  client.on('messageCreate', async message => {
    if (![MITARBEITER_PANEL_CHANNEL_ID, VERWALTUNG_PANEL_CHANNEL_ID].includes(message.channel.id) || message.author.bot) return;
    setTimeout(() => message.delete().catch(() => {}), 10000);
  });
};
