const {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  EmbedBuilder
} = require('discord.js');

const { COOPERATION_CHANNEL_ID, LOGO } = require('../config/ids');

const cooperationData = new Map();

function deleteAfter10Seconds(message) {
  setTimeout(() => {
    message.delete().catch(() => {});
  }, 10000);
}

module.exports = (client) => {

  // ==========================================
  // KOOP BUTTON
  // ==========================================

  client.on('interactionCreate', async (interaction) => {

    if (
      !interaction.isButton() ||
      interaction.customId !== 'kooperation'
    ) {
      return;
    }

    const modal = new ModalBuilder()
      .setCustomId('kooperation_modal')
      .setTitle('🤝 Kooperation');

    const company = new TextInputBuilder()
      .setCustomId('company_name')
      .setLabel('Firma')
      .setStyle(TextInputStyle.Short)
      .setRequired(true)
      .setPlaceholder('z. B. COMISION MOTORS');

    modal.addComponents(
      new ActionRowBuilder().addComponents(company)
    );

    await interaction.showModal(modal);
  });


  // ==========================================
  // KOOP MODAL
  // ==========================================

  client.on('interactionCreate', async (interaction) => {

    if (
      !interaction.isModalSubmit() ||
      interaction.customId !== 'kooperation_modal'
    ) {
      return;
    }

    const companyName =
      interaction.fields
        .getTextInputValue('company_name')
        .trim();

    cooperationData.set(interaction.user.id, {
      companyName,
      passImage: null,
      phase: 'pass'
    });

    await interaction.reply({
      content:
        '🪪 **Passbild senden**\n\n' +
        'Bitte sende jetzt das **Passbild als Bild** in diesem Channel.'
    });
  });


  // ==========================================
  // PASSBILD
  // ==========================================

  client.on('messageCreate', async (message) => {

    if (message.author.bot) return;

    const data = cooperationData.get(message.author.id);

    if (!data || data.phase !== 'pass') return;

    const attachment = message.attachments.first();

    if (
      !attachment ||
      !attachment.contentType?.startsWith('image/')
    ) {
      return;
    }

    data.passImage = attachment;
    data.phase = 'invoice';

    cooperationData.set(message.author.id, data);

    const reply = await message.reply(
      '🧾 **Rechnung senden**\n\n' +
      'Bitte sende jetzt das **Rechnungsbild als Bild** in diesem Channel.'
    );

    deleteAfter10Seconds(reply);
  });


  // ==========================================
  // RECHNUNG
  // ==========================================

  client.on('messageCreate', async (message) => {

    if (message.author.bot) return;

    const data = cooperationData.get(message.author.id);

    if (!data || data.phase !== 'invoice') return;

    const invoice = message.attachments.first();

    if (
      !invoice ||
      !invoice.contentType?.startsWith('image/')
    ) {
      return;
    }

    const channel = await client.channels
      .fetch(COOPERATION_CHANNEL_ID)
      .catch(() => null);

    if (!channel || !channel.isTextBased()) {

      cooperationData.delete(message.author.id);

      return message.reply(
        '❌ Kooperations-Channel nicht gefunden.'
      );
    }

    try {

      // ==========================================
      // BILDER HERUNTERLADEN
      // ==========================================

      const [passRes, invoiceRes] = await Promise.all([
        fetch(data.passImage.url),
        fetch(invoice.url)
      ]);

      if (!passRes.ok || !invoiceRes.ok) {
        throw new Error('Bilder konnten nicht geladen werden.');
      }

      const [passBuffer, invoiceBuffer] = await Promise.all([
        passRes.arrayBuffer(),
        invoiceRes.arrayBuffer()
      ]);


      // ==========================================
      // DATEINAMEN
      // ==========================================

      const passFileName =
        `passbild-${message.id}.png`;

      const invoiceFileName =
        `rechnung-${message.id}.png`;


      // ==========================================
      // EMBED
      // ==========================================

      const embed = new EmbedBuilder()
        .setColor('#7CFF00')
        .setAuthor({
          name: 'Top Gear Performance',
          iconURL: LOGO
        })
        .setTitle('🤝 Kooperation')
        .setDescription(
          `🏢 **Firma**\n` +
          `${data.companyName}\n\n` +
          `👤 **Passbild**\n` +
          `🧾 **Rechnung**`
        )
        .setFooter({
          text: 'Hostet by 𝐈𝐭𝐬𝐅𝐥𝐮♕'
        })
        .setTimestamp();


      // ==========================================
      // DISCORD SENDEN
      // REIHENFOLGE:
      // 1. PASSBILD
      // 2. RECHNUNG
      // ==========================================

      await channel.send({

        embeds: [embed],

        files: [

          {
            attachment: Buffer.from(passBuffer),
            name: passFileName
          },

          {
            attachment: Buffer.from(invoiceBuffer),
            name: invoiceFileName
          }

        ]

      });


      // ==========================================
      // FERTIG
      // ==========================================

      cooperationData.delete(message.author.id);

      const reply = await message.reply(
        '✅ **Kooperation wurde erstellt.**\n\n' +
        '📸 Passbild + 🧾 Rechnung wurden gemeinsam ' +
        'im Koop.-Channel gespeichert.'
      );

      deleteAfter10Seconds(reply);

    } catch (err) {

      console.error(
        '❌ Kooperation Fehler:',
        err
      );

      await message.reply(
        '❌ Kooperation konnte nicht erstellt werden.'
      );

    }

  });

};
