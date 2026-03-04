const { EmbedBuilder } = require("discord.js");

function embedSuccess(desc) {
    return new EmbedBuilder()
        .setColor(0x2ecc71) // hijau
        .setTitle("✅ Berhasil")
        .setDescription(desc).setFooter({ text: "Reminder Bot" })
        .setTimestamp();
}

function embedError(desc) {
    return new EmbedBuilder()
        .setColor(0xe74c3c) // merah
        .setTitle("❌ Error")
        .setDescription(desc).setFooter({ text: "Reminder Bot" })
        .setTimestamp();
}

function embedWarning(desc) {
    return new EmbedBuilder()
        .setColor(0xf1c40f) // kuning
        .setTitle("⚠️ Peringatan")
        .setDescription(desc).setFooter({ text: "Reminder Bot" })
        .setTimestamp();
}

function embedInfo(title, desc) {
    return new EmbedBuilder()
        .setColor(0x3498db) // biru
        .setTitle(title)
        .setDescription(desc)
        .setFooter({ text: "Reminder Bot" })
        .setTimestamp();
}

module.exports = {
    embedSuccess,
    embedError,
    embedWarning,
    embedInfo
};