const {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  EmbedBuilder
} = require('discord.js');

const sharp = require('sharp');

const {
  COOPERATION_CHANNEL_ID,
  LOGO
} = require('../config/ids');

const cooperationData = new Map();


// ==========================================
// NACHRICHT NACH 10 SEKUNDEN LÖSCHEN
// ==========================================

function deleteAfter10Seconds(message) {
  setTimeout(() => {
    message.delete().catch(() => {});
  }, 10000);
}


// ==========================================
// SYSTEM
// ==========================================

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
  // FIRMA GESPEICHERT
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


    cooperationData.set(
      interaction.user.id,
      {
        companyName
      }
    );


    await interaction.reply({

      content:
        '📸 **Bitte jetzt 2 Bilder gleichzeitig senden.**\n\n' +

        '**1. Bild = Passbild**\n' +
        '**2. Bild = Rechnung**\n\n' +

        '⚠️ Beide Bilder müssen in **einer Nachricht** gesendet werden.'

    });

  });


  // ==========================================
  // 2 BILDER VERARBEITEN
  // ==========================================

  client.on('messageCreate', async (message) => {

    if (message.author.bot) {
      return;
    }


    const data =
      cooperationData.get(message.author.id);


    if (!data) {
      return;
    }


    // ==========================================
    // GENAU 2 BILDER
    // ==========================================

    if (message.attachments.size !== 2) {

      const reply =
        await message.reply(

          '❌ **Bitte genau 2 Bilder gleichzeitig senden.**\n\n' +

          '📸 **1. Bild = Passbild**\n' +
          '🧾 **2. Bild = Rechnung**'

        );

      deleteAfter10Seconds(reply);

      return;
    }


    // ==========================================
    // REIHENFOLGE DER BILDER
    // ==========================================

    const attachments =
      [...message.attachments.values()];


    const passImage =
      attachments[0];


    const invoiceImage =
      attachments[1];


    // ==========================================
    // NUR BILDER ERLAUBEN
    // ==========================================

    if (
      !passImage.contentType?.startsWith('image/') ||
      !invoiceImage.contentType?.startsWith('image/')
    ) {

      const reply =
        await message.reply(

          '❌ **Beide Dateien müssen Bilder sein.**\n\n' +

          '📸 **1. Bild = Passbild**\n' +
          '🧾 **2. Bild = Rechnung**'

        );

      deleteAfter10Seconds(reply);

      return;
    }


    // ==========================================
    // KOOP CHANNEL
    // ==========================================

    const channel =
      await client.channels
        .fetch(COOPERATION_CHANNEL_ID)
        .catch(() => null);


    if (
      !channel ||
      !channel.isTextBased()
    ) {

      cooperationData.delete(
        message.author.id
      );

      await message.reply(
        '❌ **Kooperations-Channel nicht gefunden.**'
      );

      return;
    }


    try {


      // ==========================================
      // BILDER HERUNTERLADEN
      // ==========================================

      const [
        passRes,
        invoiceRes
      ] = await Promise.all([

        fetch(passImage.url),

        fetch(invoiceImage.url)

      ]);


      if (
        !passRes.ok ||
        !invoiceRes.ok
      ) {

        throw new Error(
          'Bilder konnten nicht geladen werden.'
        );

      }


      const [
        passBuffer,
        invoiceBuffer
      ] = await Promise.all([

        passRes.arrayBuffer(),

        invoiceRes.arrayBuffer()

      ]);


      // ==========================================
      // AUF 500 × 500 PIXEL
      // ==========================================

      const [
        passSquare,
        invoiceSquare
      ] = await Promise.all([


        sharp(
          Buffer.from(passBuffer)
        )

          .resize(
            500,
            500,
            {
              fit: 'contain',
              background: '#11151a'
            }
          )

          .png()

          .toBuffer(),


        sharp(
          Buffer.from(invoiceBuffer)
        )

          .resize(
            500,
            500,
            {
              fit: 'contain',
              background: '#11151a'
            }
          )

          .png()

          .toBuffer()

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

      const embed =
        new EmbedBuilder()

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
      // DISCORD SENDEN
      // ==========================================
      //
      // 1. PASSBILD
      // 2. RECHNUNG
      //
      // BEIDE IN EINER NACHRICHT
      // ==========================================

      await channel.send({

        embeds: [
          embed
        ],

        files: [

          {
            attachment: passSquare,
            name: passFileName
          },

          {
            attachment: invoiceSquare,
            name: invoiceFileName
          }

        ]

      });


      // ==========================================
      // DATEN LÖSCHEN
      // ==========================================

      cooperationData.delete(
        message.author.id
      );


      // ==========================================
      // BESTÄTIGUNG
      // ==========================================

      const reply =
        await message.reply(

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
        '❌ **Kooperation konnte nicht erstellt werden.**'
      );

    }

  });

};
