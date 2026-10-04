const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder
} = require('discord.js');

const {
  MITARBEITER_PANEL_CHANNEL_ID,
  VERWALTUNG_PANEL_CHANNEL_ID,
  LOGO
} = require('../config/ids');

const MITARBEITER_PANEL_TITLE = '👨‍🔧 𝑴𝒊𝒕𝒂𝒓𝒃𝒆𝒊𝒕𝒆𝒓-𝑷𝒂𝒏𝒆𝒍';
const VERWALTUNG_PANEL_TITLE = '🛠️ 𝑽𝒆𝒓𝒘𝒂𝒍𝒕𝒖𝒏𝒈𝒔-𝑷𝒂𝒏𝒆𝒍';

function row(...buttons) {
  return new ActionRowBuilder().addComponents(buttons);
}

function button(customId, label, emoji, style = ButtonStyle.Secondary) {
  return new ButtonBuilder()
    .setCustomId(customId)
    .setLabel(label)
    .setEmoji(emoji)
    .setStyle(style);
}

function employeePanel() {
  const embed = new EmbedBuilder()
    .setColor('#7CFF00')
    .setTitle(MITARBEITER_PANEL_TITLE)
    .setDescription(
      'Wähle eine Funktion aus dem Mitarbeiter-Bereich aus.\n\n' +
      '⚡ **Xenon**\n' +
      '🚗 **Stance**\n' +
      '🤝 **Kooperation**\n' +
      '🔎 **Suche**'
    )
    .setThumbnail(LOGO)
    .setFooter({ text: 'Top Gear Performance · Mitarbeiter' });

  return {
    embeds: [embed],
    components: [
      row(
        button('xenon', 'Xenon', '⚡', ButtonStyle.Primary),
        button('stance', 'Stance', '🚗', ButtonStyle.Primary),
        button('kooperation', 'Koop.', '🤝', ButtonStyle.Primary),
        button('suche', 'Suche', '🔎', ButtonStyle.Secondary)
      )
    ]
  };
}

function administrationPanel() {
  const embed = new EmbedBuilder()
    .setColor('#7CFF00')
    .setTitle(VERWALTUNG_PANEL_TITLE)
    .setDescription(
      'Wähle eine Funktion aus dem Verwaltungs-Bereich aus.\n\n' +
      '📢 **News**\n' +
      '👤 **Einstellung**\n' +
      '📄 **Kündigung**\n' +
      '📈 **Beförderung**\n' +
      '🌴 **Urlaub**\n' +
      '⚠️ **Sanktion**\n' +
      '🚫 **Hausverbot**'
    )
    .setThumbnail(LOGO)
    .setFooter({ text: 'Top Gear Performance · Verwaltung' });

  return {
    embeds: [embed],
    components: [
      row(
        button('news', 'News', '📢', ButtonStyle.Primary),
        button('einstellung', 'Einstellung', '👤', ButtonStyle.Primary),
        button('kuendigung', 'Kündigung', '📄', ButtonStyle.Primary),
        button('befoerderung', 'Beförderung', '📈', ButtonStyle.Success)
      ),
      row(
        button('urlaub', 'Urlaub', '🌴', ButtonStyle.Primary),
        button('sanktion', 'Sanktion', '⚠️', ButtonStyle.Danger),
        button('hausverbot', 'Hausverbot', '🚫', ButtonStyle.Danger)
      )
    ]
  };
}

async function deleteOldBotPanels(channel, client) {
  if (!channel || !channel.isTextBased() || !channel.messages?.fetch) {
    throw new Error('Panel-Channel ist kein normaler Text-Channel oder nicht beschreibbar.');
  }

  const messages = await channel.messages.fetch({ limit: 100 });
  const own = messages.filter(message => message.author?.id === client.user.id);

  for (const message of own.values()) {
    await message.delete().catch(error => {
      console.error(`❌ Altes Panel konnte nicht gelöscht werden (${message.id}):`, error.message);
    });
  }
}

async function sendPanel(channel, payload) {
  const message = await channel.send(payload);
  return message;
}

async function updatePanels(client) {
  const configs = [
    {
      name: 'Mitarbeiter-Panel',
      id: MITARBEITER_PANEL_CHANNEL_ID,
      payload: employeePanel()
    },
    {
      name: 'Verwaltungs-Panel',
      id: VERWALTUNG_PANEL_CHANNEL_ID,
      payload: administrationPanel()
    }
  ];

  for (const config of configs) {
    try {
      const channel = await client.channels.fetch(config.id).catch(() => null);

      if (!channel) {
        console.error(`❌ ${config.name}: Channel ${config.id} nicht gefunden.`);
        continue;
      }

      if (!channel.isTextBased() || !channel.messages?.fetch || !channel.send) {
        console.error(`❌ ${config.name}: Channel ${config.id} ist kein beschreibbarer Text-Channel.`);
        continue;
      }

      await deleteOldBotPanels(channel, client);
      const message = await sendPanel(channel, config.payload);

      console.log(`✅ ${config.name} neu gesendet: ${channel.name} (${channel.id}) → Nachricht ${message.id}`);
    } catch (error) {
      console.error(`❌ ${config.name} konnte nicht erstellt werden:`, error);
    }
  }
}

module.exports = (client) => {
  client.once('ready', async () => {
    console.log('🔄 TopGear Panels werden geprüft und aktualisiert...');
    console.log(`👨‍🔧 Mitarbeiter-Panel: ${MITARBEITER_PANEL_CHANNEL_ID}`);
    console.log(`🛠️ Verwaltung-Panel: ${VERWALTUNG_PANEL_CHANNEL_ID}`);

    await updatePanels(client);
  });
};
