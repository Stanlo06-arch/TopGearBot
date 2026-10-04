const {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  EmbedBuilder
} = require('discord.js');

const {
  EINSTELLUNG_CHANNEL_ID,
  KUENDIGUNG_CHANNEL_ID,
  LOGO
} = require('../config/ids');
const { sendAsThread } = require('./threadUtils');

function creatorName(interaction) {
  return interaction.member?.displayName || interaction.user.username;
}

function footer(interaction) {
  return {
    text: `Erstellt von ${creatorName(interaction)} | Hostet by 𝐈𝐭𝐬𝐅𝐥𝐮♕`,
    iconURL: interaction.user.displayAvatarURL({ extension: 'png', size: 64 })
  };
}

function input(id, label, style = TextInputStyle.Short, placeholder = '') {
  const field = new TextInputBuilder()
    .setCustomId(id)
    .setLabel(label)
    .setStyle(style)
    .setRequired(true);
  if (placeholder) field.setPlaceholder(placeholder);
  return new ActionRowBuilder().addComponents(field);
}

module.exports = (client) => {
  client.on('interactionCreate', async interaction => {
    try {
      if (!interaction.isButton()) return;

      if (interaction.customId === 'einstellung') {
        const modal = new ModalBuilder()
          .setCustomId('einstellung_modal')
          .setTitle('👤 Einstellung');
        modal.addComponents(
          input('name', 'Name'),
          input('position', 'Position / Rang'),
          input('startdatum', 'Startdatum', TextInputStyle.Short, 'z.B. 04.10.2026')
        );
        return interaction.showModal(modal);
      }

      if (interaction.customId === 'kuendigung') {
        const modal = new ModalBuilder()
          .setCustomId('kuendigung_modal')
          .setTitle('📄 Kündigung');
        modal.addComponents(
          input('name', 'Name'),
          input('grund', 'Grund', TextInputStyle.Paragraph),
          input('datum', 'Datum', TextInputStyle.Short, 'z.B. 04.10.2026')
        );
        return interaction.showModal(modal);
      }
    } catch (error) {
      console.error('❌ Verwaltung Button Fehler:', error);
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: '❌ Vorgang konnte nicht geöffnet werden.', ephemeral: true }).catch(() => {});
      }
    }
  });

  client.on('interactionCreate', async interaction => {
    try {
      if (!interaction.isModalSubmit()) return;

      if (interaction.customId === 'einstellung_modal') {
        const name = interaction.fields.getTextInputValue('name');
        const position = interaction.fields.getTextInputValue('position');
        const startdatum = interaction.fields.getTextInputValue('startdatum');
        const channel = await interaction.guild.channels.fetch(EINSTELLUNG_CHANNEL_ID).catch(() => null);
        if (!channel) return interaction.reply({ content: '❌ Einstellung-Channel nicht gefunden.', ephemeral: true });

        const embed = new EmbedBuilder()
          .setColor('#7CFF00')
          .setAuthor({ name: 'Top Gear Performance', iconURL: LOGO })
          .setTitle('👤 Einstellung')
          .setDescription(`👤 **Name**\n${name}\n\n🎖️ **Position / Rang**\n${position}\n\n📅 **Startdatum**\n${startdatum}`)
          .setThumbnail(LOGO)
          .setFooter(footer(interaction))
          .setTimestamp();

        await sendAsThread(channel, `👤 Einstellung – ${name}`, { embeds: [embed] });
        return interaction.reply({ content: '✅ Einstellung wurde erstellt.', ephemeral: true });
      }

      if (interaction.customId === 'kuendigung_modal') {
        const name = interaction.fields.getTextInputValue('name');
        const grund = interaction.fields.getTextInputValue('grund');
        const datum = interaction.fields.getTextInputValue('datum');
        const channel = await interaction.guild.channels.fetch(KUENDIGUNG_CHANNEL_ID).catch(() => null);
        if (!channel) return interaction.reply({ content: '❌ Kündigungs-Channel nicht gefunden.', ephemeral: true });

        const embed = new EmbedBuilder()
          .setColor('#FF3333')
          .setAuthor({ name: 'Top Gear Performance', iconURL: LOGO })
          .setTitle('📄 Kündigung')
          .setDescription(`👤 **Name**\n${name}\n\n📝 **Grund**\n${grund}\n\n📅 **Datum**\n${datum}`)
          .setThumbnail(LOGO)
          .setFooter(footer(interaction))
          .setTimestamp();

        await sendAsThread(channel, `📄 Kündigung – ${name}`, { embeds: [embed] });
        return interaction.reply({ content: '✅ Kündigung wurde erstellt.', ephemeral: true });
      }
    } catch (error) {
      console.error('❌ Verwaltung Modal Fehler:', error);
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: '❌ Der Vorgang konnte nicht gespeichert werden.', ephemeral: true }).catch(() => {});
      }
    }
  });
};
