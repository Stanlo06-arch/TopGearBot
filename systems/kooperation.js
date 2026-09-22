const Discord = require('discord.js');
const sharp = require('sharp');

const ModalBuilder = Discord.ModalBuilder;
const TextInputBuilder = Discord.TextInputBuilder;
const TextInputStyle = Discord.TextInputStyle;
const ActionRowBuilder = Discord.ActionRowBuilder;
const EmbedBuilder = Discord.EmbedBuilder;

const ids = require('../config/ids');

const COOPERATION_CHANNEL_ID = ids.COOPERATION_CHANNEL_ID;
const LOGO = ids.LOGO;

const cooperationData = new Map();


// ==========================================
// NACHRICHT NACH 10 SEKUNDEN LÖSCHEN
// ==========================================

function deleteAfter10Seconds(message) {
    setTimeout(() => {
        message.delete().catch(() => {});
    }, 10000);
}


// ==========================================
// KOOPERATION SYSTEM
// ==========================================

module.exports = (client) => {


    // ==========================================
    // KOOP BUTTON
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
                .setPlaceholder('z. B. COMISION MOTORS');


            const row = new ActionRowBuilder()
                .addComponents(company);


            modal.addComponents(row);


            await interaction.showModal(modal);

        } catch (error) {

            console.error(
                '❌ Kooperation Button Fehler:',
                error
            );

        }

    });


    // ==========================================
    // KOOPERATION MODAL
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

                companyName: companyName,

                passImage: null,

                tuningImage: null,

                phase: 'pass'

            });


            await interaction.reply({

                content:
                    '🪪 **Dienstausweis senden**\n\n' +
                    'Bitte sende jetzt den **Dienstausweis als Bild** in diesem Channel.'

            });

        } catch (error) {

            console.error(
                '❌ Kooperation Modal Fehler:',
                error
            );

        }

    });


    // ==========================================
    // DIENSTAUSWEIS
    // ==========================================

    client.on('messageCreate', async (message) => {

        if (message.author.bot) return;


        const data =
            cooperationData.get(message.author.id);


        if (!data) return;

        if (data.phase !== 'pass') return;


        const attachment =
            message.attachments.first();


        if (!attachment) return;


        if (
            !attachment.contentType ||
            !attachment.contentType.startsWith('image/')
        ) {

            return;

        }


        // Dienstausweis speichern
        data.passImage = attachment;

        data.phase = 'tuning';


        cooperationData.set(
            message.author.id,
            data
        );


        const reply = await message.reply(

            '🔧 **Tuning / Rechnung senden**\n\n' +

            'Bitte sende jetzt das **Tuning- oder Rechnungsbild als Bild** in diesem Channel.'

        );


        deleteAfter10Seconds(reply);

    });


    // ==========================================
    // TUNING / RECHNUNG
    // ==========================================

    client.on('messageCreate', async (message) => {

        if (message.author.bot) return;


        const data =
            cooperationData.get(message.author.id);


        if (!data) return;

        if (data.phase !== 'tuning') return;


        const tuningImage =
            message.attachments.first();


        if (!tuningImage) return;


        if (
            !tuningImage.contentType ||
            !tuningImage.contentType.startsWith('image/')
        ) {

            return;

        }


        // ==========================================
        // KOOPERATION CHANNEL LADEN
        // ==========================================

        const channel =
            await client.channels
                .fetch(COOPERATION_CHANNEL_ID)
                .catch(() => null);


        if (!channel || !channel.isTextBased()) {

            cooperationData.delete(
                message.author.id
            );


            const reply = await message.reply(
                '❌ **Kooperations-Channel nicht gefunden.**'
            );


            deleteAfter10Seconds(reply);

            return;

        }


        try {


            // ==========================================
            // BILDER HERUNTERLADEN
            // ==========================================

            const passResponse =
                await fetch(
                    data.passImage.url
                );


            const tuningResponse =
                await fetch(
                    tuningImage.url
                );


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
            // BILDER AUF 500 x 500 VERKLEINERN
            //
            // contain = NICHTS ABSCHNEIDEN
            // ==========================================

            const passBuffer =
                await sharp(passOriginal)
                    .resize({

                        width: 500,

                        height: 500,

                        fit: 'contain',

                        background: {
                            r: 25,
                            g: 25,
                            b: 25,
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
                            r: 25,
                            g: 25,
                            b: 25,
                            alpha: 1
                        }

                    })
                    .png()
                    .toBuffer();


            // ==========================================
            // DATEINAMEN
            // ==========================================

            const passFileName =
                `dienstausweis-${message.id}.png`;


            const tuningFileName =
                `tuning-rechnung-${message.id}.png`;


            // ==========================================
            // EMBED
            // ==========================================

            const embed =
                new EmbedBuilder()

                    .setColor('#7CFF00')

                    .setAuthor({

                        name: 'Top Gear Performance',

                        iconURL: LOGO

                    })

                    .setTitle(
                        '🤝 Kooperation'
                    )

                    .setDescription(

                        '🏢 **Firma**\n' +

                        `${data.companyName}\n\n` +

                        '🪪 **Dienstausweis**\n' +

                        'Siehe Bild unten.\n\n' +

                        '🔧 **Tuning / Rechnung**\n' +

                        'Siehe Bild unten.'

                    )

                    .setFooter({

                        text:
                            'Hostet by 𝐈𝐭𝐬𝐅𝐥𝐮♕'

                    })

                    .setTimestamp();


            // ==========================================
            // DISCORD SENDEN
            //
            // BILD 1 = DIENSTAUSWEIS
            // BILD 2 = TUNING / RECHNUNG
            //
            // BEIDE = 500 x 500
            // ==========================================

            await channel.send({

                embeds: [
                    embed
                ],


                files: [

                    {

                        attachment:
                            passBuffer,

                        name:
                            passFileName

                    },


                    {

                        attachment:
                            tuningBuffer,

                        name:
                            tuningFileName

                    }

                ]

            });


            // ==========================================
            // DATEN LÖSCHEN
            // ==========================================

            cooperationData.delete(
                message.author.id
            );


            // ==========================================
            // BESTÄTIGUNG
            // ==========================================

            const reply =
                await message.reply(

                    '✅ **Kooperation wurde erstellt.**\n\n' +

                    '🏢 Firma gespeichert\n' +

                    '🪪 Dienstausweis gespeichert\n' +

                    '🔧 Tuning / Rechnung gespeichert'

                );


            deleteAfter10Seconds(reply);


        } catch (error) {


            // ==========================================
            // FEHLER
            // ==========================================

            console.error(
                '❌ Kooperation Fehler:',
                error
            );


            const reply =
                await message.reply(

                    '❌ **Kooperation konnte nicht erstellt werden.**\n' +
                    'Bitte versuche es erneut.'

                );


            deleteAfter10Seconds(reply);

        }

    });

};
