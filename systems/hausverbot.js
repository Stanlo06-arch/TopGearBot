const {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  EmbedBuilder
} = require('discord.js');

const { HAUSVERBOT_CHANNEL_ID, LOGO } = require('../config/ids');
const { sendAsThread } = require("./threadutils");

module.exports = (client) => {
  client.on('interactionCreate', async interaction => {
    try {
      if (interaction.isButton() && interaction.customId === 'hausverbot') {
        const modal = new ModalBuilder()
          .setCustomId('hausverbot_modal')
          .setTitle('🚫 Hausverbot');

        const name = new TextInputBuilder().setCustomId('name').setLabel('Name').setStyle(TextInputStyle.Short).setRequired(true);
        const grund = new TextInputBuilder().setCustomId('grund').setLabel('Grund').setStyle(TextInputStyle.Paragraph).setRequired(true);
        const dauer = new TextInputBuilder().setCustomId('dauer').setLabel('Dauer').setStyle(TextInputStyle.Short).setRequired(true).setPlaceholder('z.B. dauerhaft / bis 31.12.2026');

        modal.addComponents(
          new ActionRowBuilder().addComponents(name),
          new ActionRowBuilder().addComponents(grund),
          new ActionRowBuilder().addComponents(dauer)
        );
        return interaction.showModal(modal);
      }

      if (interaction.isModalSubmit() && interaction.customId === 'hausverbot_modal') {
        const channel = await interaction.guild.channels.fetch(HAUSVERBOT_CHANNEL_ID).catch(() => null);
        if (!channel) return interaction.reply({ content: '❌ Hausverbot-Channel nicht gefunden.', ephemeral: true });

        const name = interaction.fields.getTextInputValue('name');
        const grund = interaction.fields.getTextInputValue('grund');
        const dauer = interaction.fields.getTextInputValue('dauer');
        const ersteller = interaction.member?.displayName || interaction.user.username;

        const embed = new EmbedBuilder()
          .setColor('#FF0000')
          .setAuthor({ name: 'Top Gear Performance', iconURL: LOGO })
          .setTitle('🚫 Hausverbot')
          .setDescription(`👤 **Name**\n${name}\n\n📝 **Grund**\n${grund}\n\n⏱️ **Dauer**\n${dauer}`)
          .setThumbnail(LOGO)
          .setFooter({
            text: `Erstellt von ${ersteller} | Hostet by 𝐈𝐭𝐬𝐅𝐥𝐮♕`,
            iconURL: interaction.user.displayAvatarURL({ extension: 'png', size: 64 })
          })
          .setTimestamp();

        await sendAsThread(channel, `🚫 Hausverbot – ${name}`, { embeds: [embed] });
        return interaction.reply({ content: '✅ Hausverbot wurde erstellt.', ephemeral: true });
      }
    } catch (error) {
      console.error('❌ Hausverbot Fehler:', error);
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: '❌ Hausverbot konnte nicht erstellt werden.', ephemeral: true }).catch(() => {});
      }
    }
  });
};
