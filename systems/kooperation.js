// systems/kooperation.js

const {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  EmbedBuilder
} = require('discord.js');

const sharp = require('sharp');

const {
  LOGO,
  COOPERATION_CHANNEL_ID: KOOPERATION_CHANNEL_ID
} = require('../config/ids');

// =====================================================
// KONFIGURATION
// =====================================================

const KOOP_WIDTH = 500;
const KOOP_HEIGHT = 500;

const cooperationData = new Map();

// =====================================================
// HILFSFUNKTIONEN
// =====================================================

async function downloadImage(url) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(
      `Bild konnte nicht geladen werden: ${response.status}`
    );
  }

  const arrayBuffer = await response.arrayBuffer();

  return Buffer.from(arrayBuffer);
}

async function createCombinedImage(leftUrl, rightUrl) {
  const leftBuffer = await downloadImage(leftUrl);
  const rightBuffer = await downloadImage(rightUrl);

  // Passbild auf 500x500 bringen
  const leftImage = await sharp(leftBuffer)
    .resize(KOOP_WIDTH, KOOP_HEIGHT, {
      fit: 'cover',
      position: 'centre'
    })
    .png()
    .toBuffer();

  // Rechnung auf 500x500 bringen
  const rightImage = await sharp(rightBuffer)
    .resize(KOOP_WIDTH, KOOP_HEIGHT, {
      fit: 'contain',
      background: {
        r: 255,
        g: 255,
        b: 255,
        alpha: 1
      }
    })
    .png()
    .toBuffer();

  // Beide Bilder nebeneinander
  return sharp({
    create: {
      width: 1000,
      height: 500,
      channels: 4,
      background: {
        r: 255,
        g: 255,
        b: 255,
        alpha: 1
      }
    }
  })
    .composite([
      {
        input: leftImage,
        left: 0,
        top: 0
      },
      {
        input: rightImage,
        left: 500,
        top: 0
      }
    ])
    .png()
    .toBuffer();
}

// =====================================================
// SYSTEM
// =====================================================

module.exports = (client) => {

  // ===================================================
  // BUTTON
  // ===================================================

  client.on('interactionCreate', async interaction => {

    try {

      if (
        !interaction.isButton() ||
        interaction.customId !== 'kooperation'
      ) {
        return;
      }

      // -----------------------------------------------
      // KOOP MODAL
      // -----------------------------------------------

      const companyInput = new TextInputBuilder()
        .setCustomId('company_name')
        .setLabel('Firma')
        .setPlaceholder('z. B. Top Gear Performance')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(100);

      const plateInput = new TextInputBuilder()
        .setCustomId('plate')
        .setLabel('Kennzeichen')
        .setPlaceholder('z. B. TG-123')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(20);

      const modal = new ModalBuilder()
        .setCustomId('kooperation_modal')
        .setTitle('🤝 Kooperation')
        .addComponents(
          new ActionRowBuilder()
            .addComponents(companyInput),

          new ActionRowBuilder()
            .addComponents(plateInput)
        );

      return await interaction.showModal(modal);

    } catch (error) {

      console.error(
        '[KOOPERATION BUTTON ERROR]',
        error
      );

    }

  });

  // ===================================================
  // MODAL
  // ===================================================

  client.on('interactionCreate', async interaction => {

    try {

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

      const plate =
        interaction.fields
          .getTextInputValue('plate')
          .trim();

      if (!companyName || !plate) {

        return await interaction.reply({
          content:
            '❌ Firma und Kennzeichen müssen ausgefüllt werden.'
        });

      }

      // Daten zwischenspeichern
      cooperationData.set(
        interaction.user.id,
        {
          companyName,
          plate,
          guildId: interaction.guildId,
          createdBy: interaction.user.id
        }
      );

      // Aufforderung
      await interaction.reply({
        content:
          '📸 **Bitte jetzt genau 2 Bilder gleichzeitig senden.**\n\n' +
          '1️⃣ Passbild\n' +
          '2️⃣ Rechnung'
      });

      // Aufforderung nach 10 Sekunden löschen
      setTimeout(async () => {

        try {

          const reply =
            await interaction.fetchReply();

          await reply.delete().catch(() => {});

        } catch (error) {
          // Nachricht existiert eventuell bereits nicht mehr
        }

      }, 10000);

    } catch (error) {

      console.error(
        '[KOOPERATION MODAL ERROR]',
        error
      );

    }

  });

  // ===================================================
  // BILDER
  // ===================================================

  client.on('messageCreate', async message => {

    try {

      if (message.author.bot) return;
      if (!message.guild) return;

      const data =
        cooperationData.get(message.author.id);

      // Keine laufende Kooperation
      if (!data) return;

      // ------------------------------------------------
      // GENAU 2 BILDER ERFORDERLICH
      // ------------------------------------------------

      const imageAttachments =
        [...message.attachments.values()]
          .filter(attachment => {

            return (
              attachment.contentType?.startsWith('image/') ||
              /\.(png|jpe?g|webp|gif)$/i.test(
                attachment.name || ''
              )
            );

          });

      if (imageAttachments.length !== 2) {

        const warning =
          await message.reply({
            content:
              '❌ Bitte **genau 2 Bilder gleichzeitig** senden.\n' +
              '📸 Bild 1 = Passbild\n' +
              '📄 Bild 2 = Rechnung'
          });

        setTimeout(() => {

          warning.delete().catch(() => {});
          message.delete().catch(() => {});

        }, 10000);

        return;
      }

      // ------------------------------------------------
      // BILDER
      // ------------------------------------------------

      const passbild =
        imageAttachments[0];

      const rechnung =
        imageAttachments[1];

      // ------------------------------------------------
      // KOMBINIEREN
      // ------------------------------------------------

      const combinedImage =
        await createCombinedImage(
          passbild.url,
          rechnung.url
        );

      // ------------------------------------------------
      // DATEINAME
      // ------------------------------------------------

      const fileName =
        `kooperation_${message.author.id}_${Date.now()}.png`;

      // ------------------------------------------------
      // EMBED
      // ------------------------------------------------

      const embed =
        new EmbedBuilder()
          .setColor(0x00ff00)

          .setAuthor({
            name: 'Top Gear Performance',
            iconURL: LOGO
          })

          .setThumbnail(LOGO)

          .setTitle('🤝 Kooperation')

          .addFields(
            {
              name: '🏢 Firma',
              value: data.companyName,
              inline: false
            },
            {
              name: '🔢 Kennzeichen',
              value: data.plate,
              inline: false
            }
          )

          .setImage(
            `attachment://${fileName}`
          )

          .setFooter({
            text:
              `Erstellt von ${message.member?.displayName || message.author.username} | Hostet by 𝐈𝐭𝐬𝐅𝐥𝐮♕`,

            iconURL:
              message.member?.displayAvatarURL({
                dynamic: true
              })
          });

      // ------------------------------------------------
      // KOOP CHANNEL
      // ------------------------------------------------

      if (!KOOPERATION_CHANNEL_ID) {
        throw new Error(
          'COOPERATION_CHANNEL_ID ist in config/ids.js nicht gesetzt.'
        );
      }

      const channel =
        await client.channels.fetch(
          KOOPERATION_CHANNEL_ID
        );

      if (!channel) {
        throw new Error(
          'Kooperations-Channel konnte nicht gefunden werden.'
        );
      }

      if (!channel.isTextBased()) {
        throw new Error(
          'Der Kooperations-Channel ist kein Text-Channel.'
        );
      }

      // ------------------------------------------------
      // KOOP SENDEN
      // ------------------------------------------------

      await channel.send({
        embeds: [embed],
        files: [
          {
            attachment: combinedImage,
            name: fileName
          }
        ]
      });

      // ------------------------------------------------
      // ZWISCHENSPEICHER LÖSCHEN
      // ------------------------------------------------

      cooperationData.delete(
        message.author.id
      );

      // ------------------------------------------------
      // EINGABE NACH 10 SEKUNDEN LÖSCHEN
      // ------------------------------------------------

      setTimeout(() => {

        message.delete().catch(() => {});

      }, 10000);

      // ------------------------------------------------
      // BESTÄTIGUNG
      // ------------------------------------------------

      const confirmation =
        await message.reply({
          content:
            '✅ Kooperation wurde erfolgreich erstellt!'
        });

      setTimeout(() => {

        confirmation
          .delete()
          .catch(() => {});

      }, 10000);

    } catch (error) {

      console.error(
        '[KOOPERATION IMAGE ERROR]',
        error
      );

      cooperationData.delete(
        message.author.id
      );

      const errorMessage =
        await message.reply({
          content:
            '❌ Beim Erstellen der Kooperation ist ein Fehler aufgetreten.'
        });

      setTimeout(() => {

        errorMessage
          .delete()
          .catch(() => {});

        message
          .delete()
          .catch(() => {});

      }, 10000);

    }

  });

};
