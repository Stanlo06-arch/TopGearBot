const {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  EmbedBuilder
} = require('discord.js');

const {
  STAGECHIP_CHANNEL_ID,
  LOGO
} = require('../config/ids');

const stagechipData = new Map();

module.exports = (client) => {
  const deleteAfter10Seconds = (message) => {
    setTimeout(() => message.delete().catch(() => {}), 10000);
  };

  // Stagechip-Button
  client.on('interactionCreate', async (interaction) => {
    if (!interaction.isButton() || interaction.customId !== 'stagechip') return;

    const modal = new ModalBuilder()
      .setCustomId('stagechip_modal')
      .setTitle('🏁 Stagechip');

    const plateInput = new TextInputBuilder()
      .setCustomId('plate')
      .setLabel('Kennzeichen')
      .setStyle(TextInputStyle.Short)
      .setRequired(true)
      .setMaxLength(20);

    modal.addComponents(
      new ActionRowBuilder().addComponents(plateInput)
    );

    return interaction.showModal(modal);
  });

  // Formular absenden
  client.on('interactionCreate', async (interaction) => {
    if (!interaction.isModalSubmit() || interaction.customId !== 'stagechip_modal') return;

    const plate = interaction.fields
      .getTextInputValue('plate')
      .trim();

    if (!interaction.guildId || !interaction.channelId) {
      return interaction.reply({
        content: '❌ Stagechip kann nur auf einem Server erstellt werden.',
        ephemeral: true
      });
    }

    stagechipData.set(interaction.user.id, {
      plate,
      guildId: interaction.guildId,
      channelId: interaction.channelId,
      createdAt: Date.now()
    });

    await interaction.reply({
      content:
        '📸 **Stagechip – Bild senden**\n\n' +
        'Bitte sende jetzt das passende Bild als normale Discord-Nachricht in diesem Channel.'
    });

    const reply = await interaction.fetchReply();
    deleteAfter10Seconds(reply);
  });

  // Bild empfangen
  client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.guild) return;

    const data = stagechipData.get(message.author.id);
    if (!data) return;

    if (
      message.guild.id !== data.guildId ||
      message.channel.id !== data.channelId
    ) return;

    // Session nach 5 Minuten verwerfen
    if (Date.now() - data.createdAt > 5 * 60 * 1000) {
      stagechipData.delete(message.author.id);

      const expired = await message.reply(
        '⌛ Deine Stagechip-Anfrage ist abgelaufen. Bitte starte sie erneut.'
      );
      deleteAfter10Seconds(expired);
      return;
    }

    if (!message.attachments.size) return;

    const attachment = message.attachments.first();

    const isImage =
      attachment.contentType?.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(attachment.url);

    if (!isImage) {
      const error = await message.reply('❌ Bitte sende eine Bilddatei.');
      deleteAfter10Seconds(error);
      return;
    }

    try {
      const channel = await client.channels.fetch(STAGECHIP_CHANNEL_ID);

      if (!channel?.isTextBased?.() || !channel.send) {
        throw new Error('Stagechip-Zielchannel nicht gefunden.');
      }

      const extension = attachment.name?.split('.').pop() || 'png';
      const fileName = `stagechip-${message.id}.${extension}`;

      const embed = new EmbedBuilder()
        .setColor('#7CFF00')
        .setAuthor({
          name: 'Top Gear Performance',
          iconURL: LOGO
        })
        .setTitle('🏁 Stagechip')
        .setDescription(
          `🔢 **Kennzeichen**\n${data.plate}`
        )
        .setThumbnail(LOGO)
        .setImage(`attachment://${fileName}`)
        .setFooter({
          text: `Erstellt von ${message.member?.displayName || message.author.username} | Hostet by 𝐈𝐭𝐬𝐅𝐥𝐮♕`,
          iconURL: message.author.displayAvatarURL({
            extension: 'png',
            size: 64
          })
        })
        .setTimestamp();

      await channel.send({
        embeds: [embed],
        files: [{
          attachment: attachment.url,
          name: fileName
        }]
      });

      stagechipData.delete(message.author.id);

      const success = await message.reply(
        '✅ **Stagechip wurde erfolgreich erstellt.**'
      );
      deleteAfter10Seconds(success);

    } catch (error) {
      console.error('Stagechip-Fehler:', error);

      const errorMessage = await message.reply(
        '❌ Stagechip konnte nicht erstellt werden. Bitte versuche es erneut.'
      );
      deleteAfter10Seconds(errorMessage);
    }
  });
};
