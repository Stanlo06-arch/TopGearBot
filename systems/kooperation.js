const {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  EmbedBuilder
} = require('discord.js');

const {
  COOPERATION_CHANNEL_ID,
  LOGO
} = require('../config/ids');

const cooperationData = new Map();

module.exports = (client) => {

  const deleteAfter10Seconds = (message) => {
    setTimeout(() => message.delete().catch(() => {}), 10000);
  };

  // =====================================
  // KOOPERATION BUTTON
  // =====================================
  client.on('interactionCreate', async interaction => {
    if (!interaction.isButton() || interaction.customId !== 'kooperation') return;

    const modal = new ModalBuilder()
      .setCustomId('kooperation_modal')
      .setTitle('🤝 Kooperation');

    const companyInput = new TextInputBuilder()
      .setCustomId('company_name')
      .setLabel('Firma')
      .setStyle(TextInputStyle.Short)
      .setRequired(true)
      .setMaxLength(100);

    modal.addComponents(
      new ActionRowBuilder().addComponents(companyInput)
    );

    return interaction.showModal(modal);
  });

  // =====================================
  // FIRMA GESPEICHERT → PASSBILD ANFORDERN
  // =====================================
  client.on('interactionCreate', async interaction => {
    if (!interaction.isModalSubmit() || interaction.customId !== 'kooperation_modal') return;

    const companyName = interaction.fields.getTextInputValue('company_name').trim();

    cooperationData.set(interaction.user.id, {
      companyName,
      passImage: null,
      invoiceImage: null,
      phase: 'pass'
    });

    const reply = await interaction.reply({
      content:
        '🪪 **Passbild senden**\n\n' +
        'Bitte sende jetzt das **Bild des Passes** als normale Discord-Nachricht.',
      ephemeral: false
    });

    deleteAfter10Seconds(reply);
  });

  // =====================================
  // PASSBILD → RECHNUNG ANFORDERN
  // =====================================
  client.on('messageCreate', async message => {
    if (message.author.bot) return;

    const data = cooperationData.get(message.author.id);
    if (!data || data.phase !== 'pass') return;

    if (message.attachments.size === 0) return;

    const attachment = message.attachments.first();

    if (!attachment.contentType || !attachment.contentType.startsWith('image/')) {
      const errorMessage = await message.reply('❌ Bitte sende ein Bild des Passes.');
      deleteAfter10Seconds(errorMessage);
      return;
    }

    data.passImage = attachment;
    data.phase = 'invoice';

    const reply = await message.reply(
      '🧾 **Rechnung senden**\n\nBitte sende jetzt das **Bild der Rechnung** als normale Discord-Nachricht.'
    );
    deleteAfter10Seconds(reply);
  });

  // =====================================
  // RECHNUNG → KOOPERATION ERSTELLEN
  // =====================================
  client.on('messageCreate', async message => {
    if (message.author.bot) return;

    const data = cooperationData.get(message.author.id);
    if (!data || data.phase !== 'invoice') return;

    if (message.attachments.size === 0) return;

    const invoice = message.attachments.first();

    if (!invoice.contentType || !invoice.contentType.startsWith('image/')) {
      const errorMessage = await message.reply('❌ Bitte sende ein Bild der Rechnung.');
      deleteAfter10Seconds(errorMessage);
      return;
    }

    const channel = message.guild?.channels.cache.get(COOPERATION_CHANNEL_ID);

    if (!channel) {
      cooperationData.delete(message.author.id);
      const errorMessage = await message.reply('❌ Kooperations-Channel nicht gefunden.');
      deleteAfter10Seconds(errorMessage);
      return;
    }

    const date = new Date().toLocaleString('de-DE', {
      dateStyle: 'short',
      timeStyle: 'short'
    });

    const passFileName = `kooperation-pass-${message.id}.png`;
    const invoiceFileName = `kooperation-rechnung-${message.id}.png`;

    const embed = new EmbedBuilder()
      .setColor('#7CFF00')
      .setAuthor({
        name: 'Top Gear Performance',
        iconURL: LOGO
      })
      .setTitle('🤝 Kooperation')
      .setDescription(
        `🏢 **Firma**\n${data.companyName}\n\n` +
        `🪪 **Passbild**\nSiehe unten\n\n` +
        `🧾 **Rechnung**\nSiehe Anhang`
      )
      .setThumbnail(LOGO)
      .setImage(`attachment://${passFileName}`)
      .setFooter({
        text: `Erstellt von @${message.author.username} ${date} | Hostet by 𝐈𝐭𝐬𝐅𝐥𝐮♕`,
        iconURL: message.author.displayAvatarURL({ extension: 'png', size: 64 })
      });

    await channel.send({
      embeds: [embed],
      files: [
        {
          attachment: data.passImage.url,
          name: passFileName
        },
        {
          attachment: invoice.url,
          name: invoiceFileName
        }
      ]
    });

    // Die Rechnung wird zusätzlich als eigene Bildnachricht gesendet,
    // damit beide Dokumente direkt sichtbar sind.
    await channel.send({
      embeds: [
        new EmbedBuilder()
          .setColor('#7CFF00')
          .setTitle('🧾 Rechnung – ' + data.companyName)
          .setImage(`attachment://${invoiceFileName}`)
      ],
      files: [
        {
          attachment: invoice.url,
          name: invoiceFileName
        }
      ]
    });

    cooperationData.delete(message.author.id);

    const successMessage = await message.reply('✅ **Kooperation wurde erstellt und an Discord gesendet.**');
    deleteAfter10Seconds(successMessage);
  });
};
