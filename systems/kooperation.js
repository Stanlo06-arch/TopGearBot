const Discord = require('discord.js');
const sharp = require('sharp');

const {
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    ActionRowBuilder,
    EmbedBuilder
} = Discord;

const ids = require('../config/ids');

const COOPERATION_CHANNEL_ID = ids.COOPERATION_CHANNEL_ID;
const LOGO = ids.LOGO;

const cooperationData = new Map();

function deleteAfter10Seconds(message) {
    setTimeout(() => {
        message.delete().catch(() => {});
    }, 10000);
}

module.exports = (client) => {

    // ==========================================
    // 🤝 KOOPERATION BUTTON
    // ==========================================

    client.on('interactionCreate', async (interaction) => {

        if (!interaction.isButton()) return;
        if (interaction.customId !== 'kooperation') return;

        try {

            const modal = new ModalBuilder()
                .setCustomId('kooperation_modal')
                .setTitle('🤝 Kooperation');

            const company = new TextInputBuilder()
                .setCustomId('company_name')
                .setLabel('Firma')
                .setStyle(TextInputStyle.Short)
                .setRequired(true)
                .setPlaceholder('z. B. COMISION MOTORS')
                .setMaxLength(100);

            modal.addComponents(
                new ActionRowBuilder().addComponents(company)
            );

            await interaction.showModal(modal);

        } catch (error) {
            console.error('❌ Kooperation Button Fehler:', error);
        }
    });


    // ==========================================
    // 🏢 FIRMA
    // ==========================================

    client.on('interactionCreate', async (interaction) => {

        if (!interaction.isModalSubmit()) return;
        if (interaction.customId !== 'kooperation_modal') return;

        try {

            const companyName =
                interaction.fields
                    .getTextInputValue('company_name')
                    .trim();

            cooperationData.set(interaction.user.id, {
                companyName,
                passImage: null,
                phase: 'pass'
            });

            // NUR FÜR DEN MITARBEITER
            await interaction.reply({
                content:
                    '🪪 **Dienstausweis senden**\n\n' +
                    'Bitte sende jetzt den **Dienstausweis als Bild** in diesem Channel.',
                flags: 64
            });

        } catch (error) {
            console.error('❌ Kooperation Modal Fehler:', error);
        }
    });


    // ==========================================
    // 🪪 DIENSTAUSWEIS
    // ==========================================

    client.on('messageCreate', async (message) => {

        if (message.author.bot) return;

        const data = cooperationData.get(message.author.id);

        if (!data) return;
        if (data.phase !== 'pass') return;

        const attachment = message.attachments.first();

        if (!attachment) return;

        if (
            !attachment.contentType ||
            !attachment.contentType.startsWith('image/')
        ) {
            return;
        }

        data.passImage = attachment;
        data.phase = 'tuning';

        cooperationData.set(message.author.id, data);

        // Upload des Mitarbeiters nach kurzer Zeit löschen
        deleteAfter10Seconds(message);

        // NUR FÜR DEN MITARBEITER
        try {

            const dm = await message.author.send(
                '🔧 **Tuning / Rechnung senden**\n\n' +
                'Bitte sende jetzt das **Tuning- oder Rechnungsbild als Bild** in den Koop.-Channel.'
            );

            deleteAfter10Seconds(dm);

        } catch (error) {

            // Falls DMs deaktiviert sind:
            const reply = await message.reply(
                '🔧 **Tuning / Rechnung senden**\n\n' +
                'Bitte sende jetzt das **Tuning- oder Rechnungsbild als Bild**.'
            );

            deleteAfter10Seconds(reply);
        }
    });


    // ==========================================
    // 🔧 TUNING / RECHNUNG
    // ==========================================

    client.on('messageCreate', async (message) => {

        if (message.author.bot) return;

        const data = cooperationData.get(message.author.id);

        if (!data) return;
        if (data.phase !== 'tuning') return;

        const tuningImage = message.attachments.first();

        if (!tuningImage) return;

        if (
            !tuningImage.contentType ||
            !tuningImage.contentType.startsWith('image/')
        ) {
            return;
        }

        const channel =
            await client.channels
                .fetch(COOPERATION_CHANNEL_ID)
                .catch(() => null);

        if (!channel || !channel.isTextBased()) {

            cooperationData.delete(message.author.id);

            const reply = await message.reply(
                '❌ **Kooperations-Channel nicht gefunden.**'
            );

            deleteAfter10Seconds(reply);

            return;
        }

        try {

            // ==========================================
            // BILDER LADEN
            // ==========================================

            const passResponse =
                await fetch(data.passImage.url);

            const tuningResponse =
                await fetch(tuningImage.url);

            if (!passResponse.ok) {
                throw new Error(
                    'Dienstausweis konnte nicht geladen werden.'
                );
            }

            if (!tuningResponse.ok) {
                throw new Error(
                    'Tuning/Rechnung konnte nicht geladen werden.'
                );
            }

            const passOriginal =
                Buffer.from(
                    await passResponse.arrayBuffer()
                );

            const tuningOriginal =
                Buffer.from(
                    await tuningResponse.arrayBuffer()
                );


            // ==========================================
            // 🖼️ BILDER KLEINER MACHEN
            // NICHTS ABSCHNEIDEN
            // ==========================================

            const passBuffer =
                await sharp(passOriginal)
                    .resize({
                        width: 500,
                        height: 500,
                        fit: 'contain',
                        background: {
                            r: 20,
                            g: 20,
                            b: 20,
                            alpha: 1
                        }
                    })
                    .png()
                    .toBuffer();

            const tuningBuffer =
                await sharp(tuningOriginal)
                    .resize({
                        width: 500,
                        height: 500,
                        fit: 'contain',
                        background: {
                            r: 20,
                            g: 20,
                            b: 20,
                            alpha: 1
                        }
                    })
                    .png()
                    .toBuffer();


            const passFileName =
                `dienstausweis-${message.id}.png`;

            const tuningFileName =
                `tuning-rechnung-${message.id}.png`;


            // ==========================================
            // 🤝 HAUPT-EMBED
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
                        '🏢 **Firma**\n' +
                        `**${data.companyName}**`
                    )

                    .setFooter({
                        text: 'Hostet by 𝐈𝐭𝐬𝐅𝐥𝐮♕'
                    })

                    .setTimestamp();


            // ==========================================
            // 📤 EMBED ZUERST
            // ==========================================

            await channel.send({
                embeds: [embed]
            });


            // ==========================================
            // 🪪 + 🔧 BILDER DARUNTER
            // ==========================================

            await channel.send({
                content:
                    '🪪 **Dienstausweis**\n' +
                    '🔧 **Tuning / Rechnung**',

                files: [
                    {
                        attachment: passBuffer,
                        name: passFileName
                    },
                    {
                        attachment: tuningBuffer,
                        name: tuningFileName
                    }
                ]
            });


            // ==========================================
            // 🧹 AUFRÄUMEN
            // ==========================================

            cooperationData.delete(message.author.id);

            // Mitarbeiter-Upload löschen
            deleteAfter10Seconds(message);


            // Erfolgsnachricht nur für den Mitarbeiter
            try {

                const dm =
                    await message.author.send(
                        '✅ **Kooperation erfolgreich erstellt!**\n\n' +
                        `🏢 Firma: **${data.companyName}**\n` +
                        '🪪 Dienstausweis gespeichert\n' +
                        '🔧 Tuning / Rechnung gespeichert\n\n' +
                        'Die Kooperation wurde im Koop.-Channel veröffentlicht.'
                    );

                deleteAfter10Seconds(dm);

            } catch (error) {

                // Falls DMs deaktiviert sind
                console.log(
                    'ℹ️ Mitarbeiter-DM nicht möglich.'
                );
            }

        } catch (error) {

            console.error(
                '❌ Kooperation Fehler:',
                error
            );

            cooperationData.delete(message.author.id);

            deleteAfter10Seconds(message);

            try {

                const dm =
                    await message.author.send(
                        '❌ **Kooperation konnte nicht erstellt werden.**\n' +
                        'Bitte versuche es erneut.'
                    );

                deleteAfter10Seconds(dm);

            } catch (error) {

                const reply =
                    await message.reply(
                        '❌ **Kooperation konnte nicht erstellt werden.**'
                    );

                deleteAfter10Seconds(reply);
            }
        }
    });
};
