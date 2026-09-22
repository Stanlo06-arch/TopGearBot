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
      companyName
    });

    await interaction.reply({
      content:
        '📸 **Bitte jetzt 2 Bilder gleichzeitig senden.**\n\n' +
        '**1. Bild = Passbild**\n' +
        '**2. Bild = Rechnung**\n\n' +
        'Beide Bilder müssen in **einer Nachricht** gesendet werden.'
    });
  });


  // ==========================================
  // BEIDE BILDER GLEICHZEITIG
  // ==========================================

  client.on('messageCreate', async (message) => {

    if (message.author.bot) return;

    const data = cooperationData.get(message.author.id);

    if (!data) return;

    // Genau 2 Bilder erforderlich
    if (message.attachments.size !== 2) {

      const reply = await message.reply(
        '❌ Bitte sende **genau 2 Bilder gleichzeitig**.\n\n' +
        '📸 **1. Bild = Passbild**\n' +
        '🧾 **2. Bild = Rechnung**'
      );

      deleteAfter10Seconds(reply);

      return;
    }

    const attachments = [...message.attachments.values()];

    const passImage = attachments[0];
    const invoiceImage = attachments[1];

    // Beide müssen Bilder sein
    if (
      !passImage.contentType?.startsWith('image/') ||
      !invoiceImage.contentType?.startsWith('image/')
    ) {

      const reply = await message.reply(
        '❌ Beide Dateien müssen **Bilder** sein.'
      );

      deleteAfter10Seconds(reply);

      return;
    }


    // ==========================================
    // KOOP CHANNEL
    // ==========================================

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
      // BILDER LADEN
      // ==========================================

      const [passRes, invoiceRes] = await Promise.all([
        fetch(passImage.url),
        fetch(invoiceImage.url)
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
          `📸 **Passbild**\n` +
          `🧾 **Rechnung**`
        )
        .setFooter({
          text: 'Hostet by 𝐈𝐭𝐬𝐅𝐥𝐮♕'
        })
        .setTimestamp();


      // ==========================================
      // DISCORD
      //
      // 1. Datei = PASSBILD
      // 2. Datei = RECHNUNG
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
        '✅ **Kooperation wurde erstellt!**\n\n' +
        '📸 Passbild + 🧾 Rechnung wurden gespeichert.'
      );

      deleteAfter10Seconds(reply);

    } catch (error) {

      console.error(
        '❌ Kooperation Fehler:',
        error
      );

      await message.reply(
        '❌ Kooperation konnte nicht erstellt werden.'
      );
    }

  });

};
