const {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  EmbedBuilder
} = require('discord.js');

const sharp = require('sharp');

const { COOPERATION_CHANNEL_ID, LOGO } = require('../config/ids');

const cooperationData = new Map();

function deleteAfter10Seconds(message) {
  setTimeout(() => message.delete().catch(() => {}), 10000);
}

async function makeSideBySideImage(passBuffer, invoiceBuffer) {
  const size = 500;

  const resize = (buffer) =>
    sharp(buffer)
      .resize(size, size, {
        fit: 'contain',
        background: '#11151a'
      })
      .png()
      .toBuffer();

  const [pass, invoice] = await Promise.all([
    resize(passBuffer),
    resize(invoiceBuffer)
  ]);

  return sharp({
    create: {
      width: 1000,
      height: 500,
      channels: 4,
      background: '#11151a'
    }
  })
    .composite([
      { input: pass, left: 0, top: 0 },
      { input: invoice, left: 500, top: 0 }
    ])
    .png()
    .toBuffer();
}

module.exports = (client) => {
  client.on('interactionCreate', async (interaction) => {
    if (!interaction.isButton() || interaction.customId !== 'kooperation') return;

    const modal = new ModalBuilder()
      .setCustomId('kooperation_modal')
      .setTitle('🤝 Kooperation');

    const company = new TextInputBuilder()
      .setCustomId('company_name')
      .setLabel('Firma')
      .setStyle(TextInputStyle.Short)
      .setRequired(true)
      .setPlaceholder('z. B. COMISION MOTORS');

    modal.addComponents(new ActionRowBuilder().addComponents(company));
    await interaction.showModal(modal);
  });

  client.on('interactionCreate', async (interaction) => {
    if (!interaction.isModalSubmit() || interaction.customId !== 'kooperation_modal') return;

    const companyName = interaction.fields.getTextInputValue('company_name').trim();

    cooperationData.set(interaction.user.id, { companyName });

   const reply = await interaction.reply({
  content:
    '📸 **Bitte jetzt 2 Bilder gleichzeitig senden.**\n\n' +
    '**1. Bild = Passbild**\n' +
    '**2. Bild = Rechnung**\n\n' +
    '⚠️ Beide Bilder müssen in **einer Nachricht** gesendet werden.',
  fetchReply: true
});

deleteAfter10Seconds(reply);

  client.on('messageCreate', async (message) => {
    if (message.author.bot) return;

    const data = cooperationData.get(message.author.id);
    if (!data) return;

    if (message.attachments.size !== 2) {
      const reply = await message.reply(
        '❌ **Bitte genau 2 Bilder gleichzeitig senden.**\n\n' +
        '📸 **1. Bild = Passbild**\n' +
        '🧾 **2. Bild = Rechnung**'
      );
      deleteAfter10Seconds(reply);
      return;
    }

    const attachments = [...message.attachments.values()];
    const passImage = attachments[0];
    const invoiceImage = attachments[1];

    if (
      !passImage.contentType?.startsWith('image/') ||
      !invoiceImage.contentType?.startsWith('image/')
    ) {
      const reply = await message.reply(
        '❌ **Beide Dateien müssen Bilder sein.**\n\n' +
        '📸 **1. Bild = Passbild**\n' +
        '🧾 **2. Bild = Rechnung**'
      );
      deleteAfter10Seconds(reply);
      return;
    }

    const channel = await client.channels.fetch(COOPERATION_CHANNEL_ID).catch(() => null);

    if (!channel || !channel.isTextBased()) {
      cooperationData.delete(message.author.id);
      await message.reply('❌ **Kooperations-Channel nicht gefunden.**');
      return;
    }

    try {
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

      const combinedImage = await makeSideBySideImage(
        Buffer.from(passBuffer),
        Buffer.from(invoiceBuffer)
      );

      const fileName = `kooperation-${message.id}.png`;

      const embed = new EmbedBuilder()
        .setColor('#7CFF00')
        .setAuthor({ name: 'Top Gear Performance', iconURL: LOGO })
        .setTitle('🤝 Kooperation')
        .setDescription(
          `🏢 **Firma**\n${data.companyName}\n\n` +
          `📸 **Passbild** ← links\n` +
          `🧾 **Rechnung** → rechts`
        )
        .setImage(`attachment://${fileName}`)
        .setFooter({ text: 'Hostet by 𝐈𝐭𝐬𝐅𝐥𝐮♕' })
        .setTimestamp();

      await channel.send({
        embeds: [embed],
        files: [{ attachment: combinedImage, name: fileName }]
      });

      cooperationData.delete(message.author.id);

      const reply = await message.reply(
        '✅ **Kooperation wurde erstellt!**\n\n' +
        '📸 Passbild + 🧾 Rechnung wurden gemeinsam im Embed gespeichert.'
      );
      deleteAfter10Seconds(reply);

    } catch (error) {
      console.error('❌ Kooperation Fehler:', error);
      cooperationData.delete(message.author.id);
      await message.reply('❌ **Kooperation konnte nicht erstellt werden.**');
    }
  });
};
