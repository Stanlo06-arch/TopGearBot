const { ChannelType } = require('discord.js');

async function sendAsThread(channel, name, payload) {
  if (!channel) throw new Error('Ziel-Channel nicht gefunden.');

  // Forum-Channel: direkt einen neuen Post erstellen.
  if (channel.type === ChannelType.GuildForum) {
    const thread = await channel.threads.create({
      name: name.slice(0, 100),
      message: payload,
      reason: 'Top Gear Performance Verwaltungsvorgang'
    });
    return thread;
  }

  // Normaler Text-Channel: Nachricht senden und daraus einen Thread starten.
  if (channel.isTextBased() && typeof channel.threads?.create === 'function') {
    const message = await channel.send(payload);
    return message.startThread({
      name: name.slice(0, 100),
      autoArchiveDuration: 10080,
      reason: 'Top Gear Performance Verwaltungsvorgang'
    });
  }

  // Fallback für andere textbasierte Channel-Typen.
  if (channel.isTextBased()) {
    await channel.send(payload);
    return null;
  }

  throw new Error('Der Ziel-Channel unterstützt keine Nachrichten.');
}

module.exports = { sendAsThread };
