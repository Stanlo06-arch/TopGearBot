const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} = require('discord.js');

const { PANEL_CHANNEL_ID, LOGO, BANNER } = require('../config/ids');

module.exports = (client) => {
  client.once('ready', async () => {
    try {
      console.log('🔄 TopGear Panels werden aktualisiert...');
      const channel = await client.channels.fetch(PANEL_CHANNEL_ID).catch(() => null);
      if (!channel || !channel.isTextBased()) {
        console.log('❌ Panel-Channel nicht gefunden.');
        return;
      }

      const messages = await channel.messages.fetch({ limit: 100 });
      for (const message of messages.values()) {
        if (message.author.id === client.user.id) await message.delete().catch(() => {});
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

      await channel.send({ embeds: [employeeEmbed], components: [employeeRow] });
      await channel.send({ embeds: [adminEmbed], components: [adminRow1, adminRow2] });
      console.log('✅ Mitarbeiter- und Verwaltung-Panel wurden gesendet.');
    } catch (error) {
      console.error('❌ Panel Fehler:', error);
    }
  });

  client.on('messageCreate', async message => {
    if (message.channel.id !== PANEL_CHANNEL_ID || message.author.bot) return;
    setTimeout(() => message.delete().catch(() => {}), 10000);
  });
};
