const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  StringSelectMenuBuilder,
  UserSelectMenuBuilder,
  ComponentType
} = require('discord.js');

const { LOGO } = require('../config/ids');

const PROMOTION_THREAD_ID = '1556369482048348220';
const MAX_EMPLOYEES_PER_SELECTION = 25;
const sessions = new Map();

function creatorName(interaction) {
  return interaction.member?.displayName || interaction.user.username;
}

function footer(interaction) {
  return {
    text: `Erstellt von ${creatorName(interaction)} | Hostet by 𝐈𝐭𝐬𝐅𝐥𝐮♕`,
    iconURL: interaction.user.displayAvatarURL({ extension: 'png', size: 64 })
  };
}

function rankNumber(role) {
  if (!role) return null;
  const match = role.name.match(/^\s*\[(\d{1,2})\]/);
  if (match) return Number(match[1]);

  const fallback = role.name.match(/^\s*(?:rang\s*)?(\d{1,2})(?:\s|[-.:]|$)/i);
  return fallback ? Number(fallback[1]) : null;
}

function getRankRoles(guild) {
  const roles = [];
  for (let i = 1; i <= 13; i++) {
    const role = guild.roles.cache.find((candidate) => rankNumber(candidate) === i);
    if (role) roles.push({ number: i, role });
  }
  return roles;
}

function buildRankMenu(guild, customId, placeholder) {
  const rankRoles = getRankRoles(guild);

  const options = rankRoles.map(({ number, role }) => ({
    label: role.name.slice(0, 100),
    value: role.id,
    description: `Rang ${number}`.slice(0, 100)
  }));

  if (!options.length) {
    options.push({
      label: 'Keine Rangrollen gefunden',
      value: 'none',
      description: 'Rollen müssen mit [1] bis [13] beginnen.'
    });
  }

  return new StringSelectMenuBuilder()
    .setCustomId(customId)
    .setPlaceholder(placeholder)
    .setMinValues(1)
    .setMaxValues(1)
    .addOptions(options.slice(0, 25));
}

function buildSelectionMessage(guild, sessionId, state) {
  const selected = state.userIds.length;
  const names = state.userIds
    .map((id) => guild.members.cache.get(id))
    .filter(Boolean)
    .map((member) => `• <@${member.id}>`)
    .join('\n');

  const embed = new EmbedBuilder()
    .setColor('#7CFF00')
    .setTitle('📈 Beförderung')
    .setDescription(
      `**Mitarbeiter:** ${selected}/${MAX_EMPLOYEES_PER_SELECTION}\n\n` +
      (names || 'Noch keine Mitarbeiter ausgewählt.')
    )
    .setThumbnail(LOGO)
    .setFooter({ text: 'Top Gear Performance · Beförderung' });

  const users = new UserSelectMenuBuilder()
    .setCustomId(`bef_user_${sessionId}`)
    .setPlaceholder('👤 Mitarbeiter auswählen')
    .setMinValues(1)
    .setMaxValues(MAX_EMPLOYEES_PER_SELECTION);

  const oldRank = buildRankMenu(guild, `bef_old_${sessionId}`, '🔵 Alten Rang auswählen');
  const newRank = buildRankMenu(guild, `bef_new_${sessionId}`, '🟢 Neuen Rang auswählen');

  const confirm = new ButtonBuilder()
    .setCustomId(`bef_confirm_${sessionId}`)
    .setLabel('Beförderung erstellen')
    .setEmoji('📈')
    .setStyle(ButtonStyle.Success)
    .setDisabled(!state.userIds.length || !state.oldRoleId || !state.newRoleId);

  return {
    embeds: [embed],
    components: [
      new ActionRowBuilder().addComponents(users),
      new ActionRowBuilder().addComponents(oldRank),
      new ActionRowBuilder().addComponents(newRank),
      new ActionRowBuilder().addComponents(confirm)
    ]
  };
}

async function getTargetThread(client) {
  const channel = await client.channels.fetch(PROMOTION_THREAD_ID).catch(() => null);
  if (!channel || !channel.isTextBased()) return null;

  if (channel.isThread?.() && channel.archived && channel.setArchived) {
    await channel.setArchived(false).catch(() => {});
  }

  return channel;
}

module.exports = (client) => {
  client.on('interactionCreate', async (interaction) => {
    try {
      if (interaction.isButton() && interaction.customId === 'befoerderung') {
        const sessionId = `${interaction.user.id}_${Date.now()}`;
        sessions.set(sessionId, {
          userIds: [],
          oldRoleId: null,
          newRoleId: null,
          createdAt: Date.now()
        });

        return interaction.reply({
          content: 'Wähle die Mitarbeiter und anschließend den alten und neuen Rang aus.',
          ...buildSelectionMessage(interaction.guild, sessionId, sessions.get(sessionId)),
          ephemeral: true
        });
      }

      if (!interaction.isStringSelectMenu() && !interaction.isUserSelectMenu() && !interaction.isButton()) return;

      const match = interaction.customId.match(/^bef_(user|old|new|confirm)_(.+)$/);
      if (!match) return;

      const sessionId = match[2];
      const state = sessions.get(sessionId);
      if (!state) {
        return interaction.reply({ content: '❌ Dieser Beförderungsvorgang ist abgelaufen. Bitte neu starten.', ephemeral: true }).catch(() => {});
      }

      if (Date.now() - state.createdAt > 15 * 60 * 1000) {
        sessions.delete(sessionId);
        return interaction.reply({ content: '❌ Dieser Beförderungsvorgang ist abgelaufen. Bitte neu starten.', ephemeral: true }).catch(() => {});
      }

      if (sessionId.split('_')[0] !== interaction.user.id) {
        return interaction.reply({ content: '❌ Dieser Vorgang gehört einem anderen Benutzer.', ephemeral: true });
      }

      if (match[1] === 'user') {
        state.userIds = [...new Set(interaction.values)].slice(0, MAX_EMPLOYEES_PER_SELECTION);
      } else if (match[1] === 'old') {
        if (interaction.values[0] === 'none') {
          return interaction.reply({ content: '❌ Es wurden keine Rangrollen 1–13 gefunden.', ephemeral: true });
        }
        state.oldRoleId = interaction.values[0];
      } else if (match[1] === 'new') {
        if (interaction.values[0] === 'none') {
          return interaction.reply({ content: '❌ Es wurden keine Rangrollen 1–13 gefunden.', ephemeral: true });
        }
        state.newRoleId = interaction.values[0];
      } else if (match[1] === 'confirm') {
        if (!state.userIds.length || !state.oldRoleId || !state.newRoleId) {
          return interaction.reply({ content: '❌ Bitte Mitarbeiter, alten Rang und neuen Rang auswählen.', ephemeral: true });
        }

        const oldRole = interaction.guild.roles.cache.get(state.oldRoleId);
        const newRole = interaction.guild.roles.cache.get(state.newRoleId);
        if (!oldRole || !newRole) {
          return interaction.reply({ content: '❌ Alte oder neue Rangrolle wurde nicht gefunden.', ephemeral: true });
        }

        const members = state.userIds
          .map((id) => interaction.guild.members.cache.get(id))
          .filter(Boolean);

        if (!members.length) {
          return interaction.reply({ content: '❌ Keine gültigen Mitglieder gefunden.', ephemeral: true });
        }

        const thread = await getTargetThread(client);
        if (!thread) {
          return interaction.reply({ content: `❌ Beförderungs-Thread ${PROMOTION_THREAD_ID} wurde nicht gefunden oder ist nicht beschreibbar.`, ephemeral: true });
        }

        const lines = members.map((member) =>
          `👤 <@${member.id}> — <@&${oldRole.id}> → <@&${newRole.id}>`
        );

        const embed = new EmbedBuilder()
          .setColor('#7CFF00')
          .setAuthor({ name: 'Top Gear Performance', iconURL: LOGO })
          .setTitle('🔵 BEFÖRDERUNG')
          .setDescription(lines.join('\n'))
          .setThumbnail(LOGO)
          .setFooter(footer(interaction))
          .setTimestamp();

        const allowedUsers = members.map((member) => member.id);
        const allowedRoles = [oldRole.id, newRole.id];

        await thread.send({
          embeds: [embed],
          allowedMentions: {
            users: allowedUsers,
            roles: allowedRoles,
            repliedUser: false
          }
        });

        sessions.delete(sessionId);
        return interaction.update({
          content: '✅ Beförderung wurde erstellt.',
          embeds: [],
          components: []
        });
      }

      return interaction.update(buildSelectionMessage(interaction.guild, sessionId, state));
    } catch (error) {
      console.error('❌ Beförderung Fehler:', error);
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: '❌ Beförderung konnte nicht erstellt werden.', ephemeral: true }).catch(() => {});
      }
    }
  });

  setInterval(() => {
    const cutoff = Date.now() - 15 * 60 * 1000;
    for (const [id, state] of sessions) {
      if (state.createdAt < cutoff) sessions.delete(id);
    }
  }, 5 * 60 * 1000).unref();
};
