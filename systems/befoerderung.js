const {
  ActionRowBuilder,
  EmbedBuilder,
  UserSelectMenuBuilder,
  StringSelectMenuBuilder
} = require('discord.js');

const {
  VERWALTUNG_PANEL_CHANNEL_ID,
  LOGO
} = require('../config/ids');
const { sendAsThread } = require('./threadutils');

function creatorName(interaction) {
  return interaction.member?.displayName || interaction.user.username;
}

function rankNumber(role) {
  const match = role?.name?.match(/^\s*\[?(1[0-3]|[1-9])\]?\b/);
  return match ? Number(match[1]) : null;
}

function rankOptions(guild) {
  const ranks = [];

  for (const role of guild.roles.cache.values()) {
    if (role.managed) continue;
    const number = rankNumber(role);
    if (!number || number < 1 || number > 13) continue;
    if (ranks.some((entry) => entry.number === number)) continue;
    ranks.push({ number, role });
  }

  ranks.sort((a, b) => a.number - b.number);
  return ranks;
}

function buildRankMenu(customId, placeholder, guild) {
  const options = rankOptions(guild).map(({ number, role }) => ({
    label: role.name.slice(0, 100),
    value: role.id,
    description: `Rang ${number}`.slice(0, 100)
  }));

  if (!options.length) return null;

  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(customId)
      .setPlaceholder(placeholder)
      .addOptions(options)
  );
}

module.exports = (client) => {
  client.on('interactionCreate', async (interaction) => {
    try {
      if (interaction.isButton() && interaction.customId === 'befoerderung') {
        const rankMenu = buildRankMenu('befoerderung_old_rank', '🔵 Alten Rang auswählen', interaction.guild);
        const newRankMenu = buildRankMenu('befoerderung_new_rank', '🟢 Neuen Rang auswählen', interaction.guild);

        if (!rankMenu || !newRankMenu) {
          return interaction.reply({
            content: '❌ Ich konnte keine Rollen für Rang 1–13 finden. Die Rangrollen müssen mit z. B. `[1] ...` bis `[13] ...` beginnen.',
            ephemeral: true
          });
        }

        const userRow = new ActionRowBuilder().addComponents(
          new UserSelectMenuBuilder()
            .setCustomId('befoerderung_user')
            .setPlaceholder('👤 Mitarbeiter auswählen')
            .setMinValues(1)
            .setMaxValues(1)
        );

        return interaction.reply({
          content: '📈 **Beförderung**\n\nWähle zuerst den Mitarbeiter und anschließend den alten und neuen Rang aus.',
          components: [userRow, rankMenu, newRankMenu],
          ephemeral: true
        });
      }

      if (interaction.isUserSelectMenu() && interaction.customId === 'befoerderung_user') {
        const userId = interaction.values[0];
        return interaction.update({
          content: `📈 **Beförderung**\n\n👤 Mitarbeiter: <@${userId}>\n\nJetzt alten und neuen Rang auswählen.`,
          components: interaction.message.components
        });
      }

      if (interaction.isStringSelectMenu() && (interaction.customId === 'befoerderung_old_rank' || interaction.customId === 'befoerderung_new_rank')) {
        const state = interaction.message.content || '';
        const userMatch = state.match(/<@(\d+)>/);
        const userId = userMatch?.[1];
        if (!userId) {
          return interaction.update({
            content: '❌ Bitte zuerst den Mitarbeiter auswählen.',
            components: interaction.message.components
          });
        }

        const oldSelect = interaction.message.components.find(row =>
          row.components?.some(component => component.customId === 'befoerderung_old_rank')
        );
        const newSelect = interaction.message.components.find(row =>
          row.components?.some(component => component.customId === 'befoerderung_new_rank')
        );

        // Select-Menüs selbst speichern keine Auswahl nach update. Deshalb bauen wir
        // den aktuellen Auswahlstand in der Nachricht auf.
        let oldRoleId = null;
        let newRoleId = null;
        const oldMatch = state.match(/Alter Rang: <@&([0-9]+)>/);
        const newMatch = state.match(/Neuer Rang: <@&([0-9]+)>/);
        oldRoleId = oldMatch?.[1] || null;
        newRoleId = newMatch?.[1] || null;

        if (interaction.customId === 'befoerderung_old_rank') oldRoleId = interaction.values[0];
        if (interaction.customId === 'befoerderung_new_rank') newRoleId = interaction.values[0];

        const oldRole = oldRoleId ? interaction.guild.roles.cache.get(oldRoleId) : null;
        const newRole = newRoleId ? interaction.guild.roles.cache.get(newRoleId) : null;

        const content = [
          '📈 **Beförderung**',
          '',
          `👤 Mitarbeiter: <@${userId}>`,
          `🔵 Alter Rang: ${oldRole ? `<@&${oldRole.id}>` : '—'}`,
          `🟢 Neuer Rang: ${newRole ? `<@&${newRole.id}>` : '—'}`
        ].join('\n');

        if (oldRole && newRole) {
          const target = await interaction.guild.members.fetch(userId).catch(() => null);
          const channel = await interaction.guild.channels.fetch(VERWALTUNG_PANEL_CHANNEL_ID).catch(() => null);
          if (!channel) {
            return interaction.update({ content: `${content}\n\n❌ Verwaltungs-Channel nicht gefunden.`, components: [] });
          }

          const embed = new EmbedBuilder()
            .setColor('#7CFF00')
            .setAuthor({ name: 'Top Gear Performance', iconURL: LOGO })
            .setTitle('📈 Beförderung')
            .setDescription(
              `👤 **Name**\n${target ? `<@${target.id}>` : `<@${userId}>`}\n\n` +
              `🔵 **Alter Rang**\n<@&${oldRole.id}>\n\n` +
              `🟢 **Neuer Rang**\n<@&${newRole.id}>`
            )
            .setThumbnail(target?.displayAvatarURL({ extension: 'png', size: 128 }) || LOGO)
            .setFooter({
              text: `Erstellt von ${creatorName(interaction)} | Hostet by 𝐈𝐭𝐬𝐅𝐥𝐮♕`,
              iconURL: interaction.user.displayAvatarURL({ extension: 'png', size: 64 })
            })
            .setTimestamp();

          await sendAsThread(channel, `📈 Beförderung – ${target?.displayName || userId}`, { embeds: [embed] });

          return interaction.update({
            content: `${content}\n\n✅ Beförderung wurde erstellt.`,
            components: []
          });
        }

        return interaction.update({ content, components: interaction.message.components });
      }
    } catch (error) {
      console.error('❌ Beförderung Fehler:', error);
      const message = '❌ Beförderung konnte nicht erstellt werden.';
      if (interaction.deferred || interaction.replied) {
        await interaction.followUp({ content: message, ephemeral: true }).catch(() => {});
      } else {
        await interaction.reply({ content: message, ephemeral: true }).catch(() => {});
      }
    }
  });
};
