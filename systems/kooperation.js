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

async function makeCooperationImage(passBuffer, invoiceBuffer) {
  const width = 900;
  const sectionHeight = 980;
  const imageHeight = 880;
  const label = text => Buffer.from(`<svg width="${width}" height="100"><rect width="100%" height="100%" fill="#11151a"/><text x="40" y="64" fill="#8dff00" font-family="Arial" font-size="42" font-weight="700">${text}</text></svg>`);
  const prep = buffer => sharp(buffer).resize({width,height:imageHeight,fit:'contain',background:'#0b0e12'}).png().toBuffer();
  const [pass, invoice] = await Promise.all([prep(passBuffer), prep(invoiceBuffer)]);
  return sharp({create:{width,height:sectionHeight*2,channels:4,background:'#0b0e12'}})
    .composite([
      {input:label('PASSBILD'),top:0,left:0},{input:pass,top:100,left:0},
      {input:label('RECHNUNG'),top:sectionHeight,left:0},{input:invoice,top:sectionHeight+100,left:0}
    ]).png().toBuffer();
}

function deleteAfter10Seconds(message) { setTimeout(() => message.delete().catch(() => {}), 10000); }

module.exports = client => {
  client.on('interactionCreate', async interaction => {
    if (!interaction.isButton() || interaction.customId !== 'kooperation') return;
    const modal = new ModalBuilder().setCustomId('kooperation_modal').setTitle('🤝 Kooperation');
    const company = new TextInputBuilder().setCustomId('company_name').setLabel('Firma').setStyle(TextInputStyle.Short).setRequired(true).setPlaceholder('z. B. COMISION MOTORS');
    modal.addComponents(new ActionRowBuilder().addComponents(company));
    await interaction.showModal(modal);
  });

  client.on('interactionCreate', async interaction => {
    if (!interaction.isModalSubmit() || interaction.customId !== 'kooperation_modal') return;
    const companyName = interaction.fields.getTextInputValue('company_name').trim();
    cooperationData.set(interaction.user.id, { companyName, passImage:null, phase:'pass' });
    await interaction.reply({content:'🪪 **Passbild senden**\n\nBitte sende jetzt das **Passbild als Bild** in diesem Channel.',ephemeral:false});
  });

  client.on('messageCreate', async message => {
    if (message.author.bot) return;
    const data = cooperationData.get(message.author.id);
    if (!data || data.phase !== 'pass') return;
    const attachment = message.attachments.first();
    if (!attachment || !attachment.contentType?.startsWith('image/')) return;
    data.passImage = attachment;
    data.phase = 'invoice';
    cooperationData.set(message.author.id, data);
    const reply = await message.reply('🧾 **Rechnung senden**\n\nBitte sende jetzt das **Rechnungsbild als Bild** in diesem Channel.');
    deleteAfter10Seconds(reply);
  });

  client.on('messageCreate', async message => {
    if (message.author.bot) return;
    const data = cooperationData.get(message.author.id);
    if (!data || data.phase !== 'invoice') return;
    const invoice = message.attachments.first();
    if (!invoice || !invoice.contentType?.startsWith('image/')) return;
    const channel = await client.channels.fetch(COOPERATION_CHANNEL_ID).catch(() => null);
    if (!channel || !channel.isTextBased()) {
      cooperationData.delete(message.author.id);
      return message.reply('❌ Kooperations-Channel nicht gefunden.');
    }
    try {
      const [passRes, invoiceRes] = await Promise.all([fetch(data.passImage.url), fetch(invoice.url)]);
      const [passBuffer, invoiceBuffer] = await Promise.all([passRes.arrayBuffer(), invoiceRes.arrayBuffer()]);
      const composite = await makeCooperationImage(Buffer.from(passBuffer), Buffer.from(invoiceBuffer));
      const fileName = `kooperation-${message.id}.png`;
      const embed = new EmbedBuilder()
        .setColor('#7CFF00')
        .setAuthor({name:'Top Gear Performance',iconURL:LOGO})
        .setTitle('🤝 Kooperation')
        .setDescription(`🏢 **Firma**\n${data.companyName}\n\n👤 **Passbild**\n🧾 **Rechnung**\n\nBeide Dokumente sind direkt im Embed sichtbar.`)
        .setImage(`attachment://${fileName}`)
        .setFooter({text:'Hostet by 𝐈𝐭𝐬𝐅𝐥𝐮♕'})
        .setTimestamp();
      await channel.send({embeds:[embed],files:[{attachment:composite,name:fileName}]});
      cooperationData.delete(message.author.id);
      const reply = await message.reply('✅ **Kooperation wurde erstellt und als ein Embed im Koop.-Channel gespeichert.**');
      deleteAfter10Seconds(reply);
    } catch (err) {
      console.error('Kooperation Fehler:', err);
      message.reply('❌ Kooperation konnte nicht erstellt werden.');
    }
  });
};
