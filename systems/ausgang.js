const { EmbedBuilder } = require('discord.js');

const {
  AUSGANG_CHANNEL_ID,
  LOGO
} = require('../config/ids');

const AUSGANG_CHANNEL_NAME = '📤│𝑨𝒖𝒔𝒈𝒂𝒏𝒈';

module.exports = (client) => {

  client.on('guildMemberRemove', async (member) => {

    try {

      // Bevorzugt die konfigurierte Channel-ID verwenden.
      // Falls keine ID gesetzt ist, wird der Kanal über seinen exakten Namen gesucht.
      let channel = null;

      if (AUSGANG_CHANNEL_ID) {
        channel = await member.guild.channels.fetch(AUSGANG_CHANNEL_ID).catch(() => null);
      }

      if (!channel) {
        channel = member.guild.channels.cache.find(
          (item) => item.name === AUSGANG_CHANNEL_NAME && item.isTextBased()
        );
      }

      if (!channel || !channel.isTextBased()) {
        console.error(
          `❌ Ausgang-Channel nicht gefunden: ${AUSGANG_CHANNEL_NAME}`
        );
        return;
      }

      const joinedAt = member.joinedTimestamp
        ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:f>`
        : 'Nicht verfügbar';

      const leftAt = `<t:${Math.floor(Date.now() / 1000)}:f>`;

      const serverNickname = member.displayName || member.user?.username || 'Unbekannt';
      const username = member.user?.username || 'Unbekannt';
      const userId = member.id || 'Unbekannt';

      const embed = new EmbedBuilder()
        .setColor('#7CFF00')
        .setAuthor({
          name: 'Top Gear Performance',
          iconURL: LOGO
        })
        .setTitle('📤 Ausgang')
        .setThumbnail(
          member.user.displayAvatarURL({
            extension: 'png',
            size: 256
          })
        )
        .addFields(
          {
            name: '👤 Name',
            value: serverNickname,
            inline: true
          },
          {
            name: '🆔 Benutzername',
            value: `@${username}`,
            inline: true
          },
          {
            name: '🆔 User-ID',
            value: userId,
            inline: false
          },
          {
            name: '📅 Beigetreten',
            value: joinedAt,
            inline: true
          },
          {
            name: '📅 Verlassen',
            value: leftAt,
            inline: true
          }
        )
        .setFooter({
          text: 'Erstellt von TopGearBot | Hostet by 𝐈𝐭𝐬𝐅𝐥𝐮♕',
          iconURL: LOGO
        })
        .setTimestamp();

      await channel.send({ embeds: [embed] });

      console.log(
        `📤 Ausgang protokolliert: ${serverNickname} (${userId})`
      );

    } catch (error) {

      console.error(
        '❌ Fehler beim Ausgangs-Log:',
        error
      );

    }

  });

};
