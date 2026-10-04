const {
  ActionRowBuilder,
  EmbedBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder
} = require('discord.js');

const {
  PROMOTION_THREAD_ID,
  LOGO
} = require('../config/ids');

const sessions = new Map();
const MEMBERS_PER_PAGE = 25;

function creatorName(interaction) {
  return interaction.member?.displayName || interaction.user.username;
}

function rankNumber(role) {
  const match = role?.name?.match(/^\s*\[?(1[0-3]|[1-9])\]?\b/);
  return match ? Number(match[1]) : null;
}

function rankRoles(guild) {
  return [...guild.roles.cache.values()]
    .filter(role => !role.managed)
    .map(role => ({ role, number: rankNumber(role) }))
    .filter(entry => entry.number >= 1 && entry.number <= 13)
    .sort((a, b) => a.number - b.number || a.role.position - b.role.position);
}

async function getMembers(guild) {
  await guild.members.fetch();
  return [...guild.members.cache.values()]
    .filter(member => !member.user.bot)
    .sort((a, b) => {
      const aa = (a.displayName || a.user.username).toLowerCase();
      const bb = (b.displayName || b.user.username).toLowerCase();
      return aa.localeCompare(bb, 'de');
    });
}

function pageCount(total) {
  return Math.max(1, Math.ceil(total / MEMBERS_PER_PAGE));
}

function buildMemberPage(guild, session) {
  const members = session.members;
  const pages = pageCount(members.length);
  session.page = Math.max(0, Math.min(session.page, pages - 1));
  const start = session.page * MEMBERS_PER_PAGE;
  const pageMembers = members.slice(start, start + MEMBERS_PER_PAGE);

  const options = pageMembers.map(member => ({
    label: (member.displayName || member.user.username).slice(0, 100),
    value: member.id,
    description: member.user.username.slice(0, 100),
    default: session.selectedUsers.has(member.id)
  }));

  const select = new StringSelectMenuBuilder()
    .setCustomId(`befoerderung_members:${session.id}`)
    .setPlaceholder('👤 Mitarbeiter auswählen')
    .setMinValues(0)
    .setMaxValues(Math.max(1, Math.min(options.length, 25)))
    .addOptions(options);

  const memberRow = new ActionRowBuilder().addComponents(select);

  const nav = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`befoerderung_prev:${session.id}`)
      .setLabel('⬅️ Zurück')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(session.page === 0),
    new ButtonBuilder()
      .setCustomId(`befoerderung_next:${session.id}`)
      .setLabel('➡️ Weiter')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(session.page >= pages - 1)
  );

  return { memberRow, nav, pages };
}

function buildRankRows(guild, session) {
  const roles = rankRoles(guild);
  const make = (customId, placeholder, selected) => {
    const menu = new StringSelectMenuBuilder()
      .setCustomId(`${customId}:${session.id}`)
      .setPlaceholder(placeholder)
      .setMinValues(1)
      .setMaxValues(1)
      .addOptions(roles.map(({ role, number }) => ({
        label: role.name.slice(0, 100),
        value: role.id,
        description: `Rang ${number}`,
        default: role.id === selected
      })));
    return new ActionRowBuilder().addComponents(menu);
  };

  return [
    make('befoerderung_old', '🔵 Alten Rang auswählen', session.oldRoleId),
    make('befoerderung_new', '🟢 Neuen Rang auswählen', session.newRoleId)
  ];
}

function content(guild, session) {
  const selected = [...session.selectedUsers].map(id => `<@${id}>`).join(', ') || '—';
  const oldRole = session.oldRoleId ? guild.roles.cache.get(session.oldRoleId) : null;
  const newRole = session.newRoleId ? guild.roles.cache.get(session.newRoleId) : null;
  return [
    '📈 **Beförderung**',
    '',
    `👤 **Mitarbeiter:** ${selected}`,
    `🔵 **Alter Rang:** ${oldRole ? `<@&${oldRole.id}>` : '—'}`,
    `🟢 **Neuer Rang:** ${newRole ? `<@&${newRole.id}>` : '—'}`,
    '',
    `📄 Seite ${session.page + 1}/${pageCount(session.members.length)} · ${session.selectedUsers.size} ausgewählt`
  ].join('\n');
}

async function render(interaction, session) {
  const { memberRow, nav } = buildMemberPage(interaction.guild, session);
  const rankRows = buildRankRows(interaction.guild, session);
  return interaction.update({
    content: content(interaction.guild, session),
    components: [memberRow, nav, ...rankRows]
  });
}

async function sendPromotion(interaction, session) {
  if (!session.selectedUsers.size || !session.oldRoleId || !session.newRoleId) return false;

  const thread = await interaction.client.channels.fetch(PROMOTION_THREAD_ID).catch(() => null);
  if (!thread || !thread.isTextBased?.() || !thread.send) {
    throw new Error(`Beförderungs-Thread ${PROMOTION_THREAD_ID} konnte nicht gefunden oder nicht beschrieben werden.`);
  }

  if (thread.isThread?.() && thread.archived) {
    await thread.setArchived(false).catch(() => {});
  }

  const oldRole = interaction.guild.roles.cache.get(session.oldRoleId);
  const newRole = interaction.guild.roles.cache.get(session.newRoleId);
  if (!oldRole || !newRole) throw new Error('Alter oder neuer Rang wurde nicht gefunden.');

  const users = [...session.selectedUsers];
  const mentions = users.map(id => `<@${id}>`).join('\n');
  const description = [
    `👤 **Name**`,
    mentions,
    '',
    `🔵 **Alter Rang**`,
    `<@&${oldRole.id}>`,
    '',
    `🟢 **Neuer Rang**`,
    `<@&${newRole.id}>`
  ].join('\n');

  const embed = new EmbedBuilder()
    .setColor('#7CFF00')
    .setAuthor({ name: 'Top Gear Performance', iconURL: LOGO })
    .setTitle('📈 Beförderung')
    .setDescription(description)
    .setFooter({
      text: `Erstellt von ${creatorName(interaction)} | Hostet by 𝐈𝐭𝐬𝐅𝐥𝐮♕`,
      iconURL: interaction.user.displayAvatarURL({ extension: 'png', size: 64 })
    })
    .setTimestamp();

  await thread.send({
    embeds: [embed],
    allowedMentions: {
      users,
      roles: [oldRole.id, newRole.id]
    }
  });
  return true;
}

module.exports = (client) => {
  client.on('interactionCreate', async interaction => {
    try {
      if (interaction.isButton() && interaction.customId === 'befoerderung') {
        const members = await getMembers(interaction.guild);
        const roles = rankRoles(interaction.guild);
        if (!roles.length) {
          return interaction.reply({ content: '❌ Keine Rangrollen 1–13 gefunden.', ephemeral: true });
        }

        const session = {
          id: `${interaction.user.id}_${Date.now()}`,
          members,
          page: 0,
          selectedUsers: new Set(),
          oldRoleId: null,
          newRoleId: null
        };
        sessions.set(session.id, session);

        const { memberRow, nav } = buildMemberPage(interaction.guild, session);
        return interaction.reply({
          content: content(interaction.guild, session),
          components: [memberRow, nav, ...buildRankRows(interaction.guild, session)],
          ephemeral: true
        });
      }

      if (!interaction.customId?.startsWith('befoerderung_')) return;
      const parts = interaction.customId.split(':');
      const action = parts[0];
      const session = sessions.get(parts[1]);
      if (!session) {
        return interaction.reply({ content: '❌ Diese Beförderungsauswahl ist abgelaufen. Bitte erneut öffnen.', ephemeral: true });
      }

      if (action === 'befoerderung_prev' || action === 'befoerderung_next') {
        session.page += action === 'befoerderung_next' ? 1 : -1;
        return render(interaction, session);
      }

      if (action === 'befoerderung_members' && interaction.isStringSelectMenu()) {
        const currentPageIds = new Set(session.members.slice(session.page * MEMBERS_PER_PAGE, session.page * MEMBERS_PER_PAGE + MEMBERS_PER_PAGE).map(m => m.id));
        for (const id of currentPageIds) session.selectedUsers.delete(id);
        for (const id of interaction.values) session.selectedUsers.add(id);
        return render(interaction, session);
      }

      if ((action === 'befoerderung_old' || action === 'befoerderung_new') && interaction.isStringSelectMenu()) {
        if (action === 'befoerderung_old') session.oldRoleId = interaction.values[0];
        else session.newRoleId = interaction.values[0];

        if (session.selectedUsers.size && session.oldRoleId && session.newRoleId) {
          await sendPromotion(interaction, session);
          sessions.delete(session.id);
          return interaction.update({
            content: `${content(interaction.guild, session)}\n\n✅ **Beförderung wurde in <#${PROMOTION_THREAD_ID}> gesendet.**`,
            components: []
          });
        }
        return render(interaction, session);
      }
    } catch (error) {
      console.error('❌ Beförderung Fehler:', error);
      const message = `❌ Beförderung konnte nicht erstellt werden.\n\`${error.message}\``;
      if (interaction.deferred || interaction.replied) {
        await interaction.followUp({ content: message, ephemeral: true }).catch(() => {});
      } else {
        await interaction.reply({ content: message, ephemeral: true }).catch(() => {});
      }
    }
  });
};
