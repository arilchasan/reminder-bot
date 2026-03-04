require("dotenv").config();
const {
    Client,
    GatewayIntentBits,
    EmbedBuilder,
    ActivityType,
} = require("discord.js");
const fs = require("fs");
const express = require("express");

const app = express();
const PORT = process.env.PORT || 5000;

app.get("/", (req, res) => res.send("Bot is running!"));
app.listen(PORT, "0.0.0.0");

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
    ],
});

const PREFIX = ".";
const DATA_FILE = "./jadwal.json";

// ================= UTIL =================
function loadData() {
    if (!fs.existsSync(DATA_FILE)) {
        fs.writeFileSync(DATA_FILE, JSON.stringify({ guilds: {} }, null, 2));
    }
    return JSON.parse(fs.readFileSync(DATA_FILE));
}

function saveData(data) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// ================= READY =================
client.once("ready", () => {
    console.log(`✅ Bot online sebagai ${client.user.tag}`);

    client.user.setPresence({
        activities: [{ name: ".help", type: ActivityType.Watching }],
        status: "online",
    });

    startScheduler();
});

client.login(process.env.TOKEN);

const {
    embedSuccess,
    embedError,
    embedWarning,
    embedInfo
} = require("./embed");
const e = require("express");

// ================= SCHEDULER =================
function startScheduler() {
    setInterval(async () => {
        const data = loadData();
        const now = new Date();

        const hariSekarang = now.toLocaleDateString("id-ID", { weekday: "long" });
        const jamSekarang = now.toTimeString().slice(0, 5);

        for (const guildId in data.guilds) {
            const guildData = data.guilds[guildId];
            if (!guildData.users) continue;

            for (const userId in guildData.users) {
                const userData = guildData.users[userId];

                for (const jadwal of userData.schedules) {

                    const todayDate = now.toISOString().split("T")[0];

                    let hariDipakai = jadwal.hari;
                    let jamDipakai = jadwal.jam;
                    let ruangDipakai = jadwal.ruang;

                    // Jika ada override dan tanggal cocok
                    if (jadwal.override && jadwal.override.tanggal === todayDate) {
                        hariDipakai = jadwal.override.hari;
                        jamDipakai = jadwal.override.jam;
                        ruangDipakai = jadwal.override.ruang;
                    }

                    // Jika override sudah lewat → hapus
                    if (jadwal.override && jadwal.override.tanggal < todayDate) {
                        jadwal.override = null;
                        saveData(data);
                    }

                    if (hariDipakai !== hariSekarang) continue;

                    const waktuFix = jadwal.jam.replace(".", ":");
                    const [jam, menit] = waktuFix.split(":").map(Number);

                    const waktuKelas = new Date();
                    waktuKelas.setHours(jam, menit, 0, 0);

                    const minus30 = new Date(waktuKelas.getTime() - 30 * 60000);
                    const minus15 = new Date(waktuKelas.getTime() - 15 * 60000);

                    const formatTime = (date) =>
                        date.toTimeString().slice(0, 5);

                    const tahap30 = formatTime(minus30);
                    const tahap15 = formatTime(minus15);
                    const tahapStart = formatTime(waktuKelas);

                    const embed = new EmbedBuilder()
                        .setTitle("📚 Waktunya Kuliah Sekarang!!!")
                        .setColor(0x00ff99)
                        .setDescription(
                            `📖 **${jadwal.matkul}**\n` +
                            `🏫 Ruang: ${jadwal.ruang}\n` +
                            `⏰ Jam: ${jadwal.jam}`
                        )
                        .addFields({
                            name: "🔗 Link Kelas",
                            value: jadwal.link || "Tidak ada link",
                        })
                        .setFooter({ text: "Reminder Bot | Developed by Wizz" })
                        .setTimestamp();

                    const user = await client.users.fetch(userId).catch(() => null);
                    if (!user) continue;

                    async function kirimReminder(label, keyType) {
                        const key = `${hariSekarang}-${jamSekarang}-${userId}-${keyType}-${jadwal.alias}`;
                        if (jadwal.lastTriggered === key) return;

                        for (let i = 0; i < 3; i++) {
                            await user.send({
                                content: `🔔 ${label}`,
                                embeds: [embed],
                            }).catch(() => {
                                console.log(`Gagal kirim DM ke ${userId}`);
                            });

                            if (i < 2)
                                await new Promise(r => setTimeout(r, 10000));
                        }

                        jadwal.lastTriggered = key;
                        saveData(data);
                    }

                    if (jamSekarang === tahap30) {
                        await kirimReminder("⏳ 30 MENIT lagi kelas dimulai!", "30");
                    }

                    if (jamSekarang === tahap15) {
                        await kirimReminder("⏰ 15 MENIT lagi kelas dimulai!", "15");
                    }

                    if (jamSekarang === tahapStart) {
                        await kirimReminder("🚨 KELAS DIMULAI SEKARANG!", "start");
                    }

                }
            }
        }
    }, 60000);
}
// ================= COMMAND =================
client.on("messageCreate", async (message) => {
    if (message.author.bot) return;
    if (!message.guild) return;
    if (!message.content.startsWith(PREFIX)) return;

    const args = message.content.trim().split(/\s+/);
    const command = args[0].toLowerCase();
    const data = loadData();
    const guildId = message.guild.id;

    if (!data.guilds[guildId]) {
        data.guilds[guildId] = {
            channelId: null,
            users: {}
        };
    }

    const guildData = data.guilds[guildId];

    if (!guildData.users[message.author.id]) {
        guildData.users[message.author.id] = {
            schedules: []
        };
    }

    const userData = guildData.users[message.author.id];

    // ================= HELP =================
    if (command === ".help") {
        const embed = new EmbedBuilder()
            .setTitle("📖 Daftar Command Reminder Bot")
            .setColor(0xffd700)
            .setDescription("Berikut adalah command yang tersedia:")
            .addFields(
                {
                    name: "📌  .setchannel",
                    value: "Set channel untuk notifikasi reminder.",
                    inline: false,
                },
                {
                    name: "➕  .addjadwal",
                    value:
                        "Tambah jadwal baru.\n" +
                        "Format:\n` .addjadwal Rabu 10:20 | Pemrograman Berorientasi Objek | pbo | D.2.J `",
                    inline: false,
                },
                {
                    name: "📝  .override",
                    value: "Kelas Pengganti.\n" +
                        "Format:\n` .override pbo 2023-10-10 Kamis 10:20 D.2.J `",
                    inline: false
                },
                {
                    name: "🔗  .addlink",
                    value:
                        "Tambah / ubah link berdasarkan alias.\n" +
                        "Contoh:\n` .addlink pbo https://meet.com/link `",
                    inline: false,
                },
                {
                    name: "📎  .link",
                    value:
                        "Lihat semua link matkul.\n" +
                        "Atau cari berdasarkan alias:\n` .link pbo `",
                    inline: false,
                },
                {
                    name: "📅  .jadwal",
                    value: "Menampilkan semua jadwal pribadi kamu.",
                    inline: false,
                },
                {
                    name: "✏️  .editjadwal",
                    value:
                        "Edit jadwal berdasarkan alias.\n" +
                        "Contoh:\n` .editjadwal pbo Rabu 13:00 | D.2.A `",
                    inline: false,
                },
                {
                    name: "🗑  .removejadwal",
                    value:
                        "Hapus jadwal berdasarkan alias.\n" +
                        "Contoh:\n` .removejadwal pbo `",
                    inline: false,
                },
                {
                    name: "👨‍💻  .dev",
                    value: "Informasi tentang developer.",
                    inline: false,
                }
            )
            .setFooter({
                text: "Reminder Bot | Developed by Wizz",
            })
            .setTimestamp();

        return message.channel.send({ embeds: [embed] });
    }
    // ================= SET CHANNEL =================
    if (command === ".setchannel") {
        guildData.channelId = message.channel.id;
        saveData(data);

        return message.channel.send({
            embeds: [
                embedSuccess(`Channel pengingat berhasil diset ke ${message.channel}`)
            ]
        });
    }

    // ================= ADD JADWAL =================
    if (command === ".addjadwal") {

        const input = message.content.slice(11).trim();
        const parts = input.split("|").map(p => p.trim());

        if (parts.length < 4) {
            return message.channel.send({
                embeds: [
                    embedWarning(
                        `Format salah!
                            Gunakan:
                            .addjadwal Senin 20:00 | Pemrograman Web Lanjut | PWL | Lab 1`
                    )
                ]
            });
        }

        const [hariJam, matkul, alias, ruang] = parts;
        const [hari, jam] = hariJam.split(" ");

        if (!hari || !jam) {
            return message.channel.send({
                embeds: [
                    embedError("Format hari dan jam salah. Contoh: Senin 20:00")
                ]
            });
        }

        userData.schedules.push({
            hari,
            jam,
            matkul,
            alias: alias.toLowerCase(),
            ruang,
            link: null,
            lastTriggered: null,
            override: null
        });

        saveData(data);

        return message.channel.send({
            embeds: [
                embedSuccess(
                    `Jadwal berhasil ditambahkan!
                    📖 ${matkul}
                    🗓 ${hari}
                    ⏰ ${jam}
                    🏫 ${ruang}`
                )
            ]
        });
    }

    // ================= OVERRIDE JADWAL =================
    if (command === ".override") {

        const args = message.content.trim().split(/\s+/);

        if (args.length < 6)
            return embedError("Format: .override <alias> <YYYY-MM-DD> <hari> <jam> <ruang>");

        const alias = args[1];
        const tanggal = args[2];
        const hari = args[3];
        const jam = args[4];
        const ruang = args[5];

        const data = loadData();
        const guildId = message.guild.id;
        const userId = message.author.id;

        const userData = data.guilds[guildId]?.users[userId];
        if (!userData) return embedError("Data pengguna tidak ditemukan.");

        const jadwal = userData.schedules.find(j => j.alias === alias);
        if (!jadwal) return embedError("Jadwal dengan alias tersebut tidak ditemukan.");

        // SET OVERRIDE DENGAN BENAR
        jadwal.override = {
            tanggal: tanggal,
            hari: hari,
            jam: jam,
            ruang: ruang
        };

        saveData(data);

        return message.channel.send({
            embeds: [
                embedSuccess(
                    `✅ Kelas pengganti **${jadwal.matkul}** berhasil ditambahkan.\n\n` +
                    `📅 Tanggal: ${tanggal}\n` +
                    `📆 Hari: ${hari}\n` +
                    `⏰ Jam: ${jam}\n` +
                    `🏫 Ruang: ${ruang}`
                )
            ]
        });
    }

    // ================= LINK =================

    if (command === ".addlink") {

        const alias = args[1]?.toLowerCase();
        const link = args[2];

        if (!alias || !link) {
            return message.channel.send({
                embeds: [embedWarning("Gunakan: .addlink <alias> https://link.com")]
            });
        }

        const jadwal = userData.schedules.find(j => j.alias === alias);

        if (!jadwal) {
            return message.channel.send({
                embeds: [embedError("Singkaran Mata Kuliah tidak ditemukan.")]
            });
        }

        jadwal.link = link;
        saveData(data);

        return message.channel.send({
            embeds: [embedSuccess(`Link untuk ${jadwal.matkul} berhasil ditambahkan.`)]
        });
    }

    if (command === ".link") {

        const alias = args[1]?.toLowerCase();

        if (!alias) {

            if (userData.schedules.length === 0)
                return message.channel.send({
                    embeds: [embedInfo("Link Matkul", "Belum ada jadwal.")]
                });

            const embed = new EmbedBuilder()
                .setTitle(`🔗 Semua Link ${message.author.username}`)
                .setDescription("Berikut adalah semua link mata kuliah kamu:")
                .setFooter({ text: "Reminder Bot | Developed by Wizz" })
                .setColor(0x3498db);

            userData.schedules.forEach(j => {
                embed.addFields({
                    name: `${j.matkul} || ${j.alias}`,
                    value: j.link || "Belum ada link",
                    inline: false
                });
            });

            return message.channel.send({ embeds: [embed] });
        }

        const jadwal = userData.schedules.find(j => j.alias === alias);

        if (!jadwal)
            return message.channel.send({
                embeds: [embedError("Jadwal tidak ditemukan.")]
            });

        return message.channel.send({
            embeds: [embedInfo(
                `🔗 ${jadwal.matkul}`,
                "Berikut link gmeet " + jadwal.alias.toUpperCase() +
                " : " + (jadwal.link || "Belum ada link")
            )]
        });
    }

    // ================= JADWAL =================
    if (command === ".jadwal") {

        if (userData.schedules.length === 0) {
            return message.channel.send({
                content: `<@${message.author.id}>`,
                embeds: [
                    embedInfo("📅 Jadwal", "Kamu belum memiliki jadwal.")
                ]
            });
        }

        const embed = new EmbedBuilder()
            .setTitle(`📅 Jadwal ${message.author.displayName}`)
            .setColor(0x3498db).setDescription("Berikut adalah jadwal kuliah kamu:")
            .setFooter({ text: "Reminder Bot | Developed by Wizz" })
            .setTimestamp();


        userData.schedules.forEach((j, i) => {
            embed.addFields({
                name: `${i + 1}. ${j.hari} - ${j.jam}`,
                value:
                    `📖 ${j.matkul} ||  ${j.alias}
                     🏫 ${j.ruang}
                     🔗 ${j.link || "Belum ada link"}`,
                inline: false,
            });
        });

        const todayDate = new Date().toISOString().split("T")[0];

        const overrides = userData.schedules.filter(j =>
            j.override &&
            j.override.tanggal &&
            j.override.tanggal >= todayDate
        );

        const formatTanggalBulan = (tanggal) => {
            const [year, month, day] = tanggal.split("-");
            const bulan = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
            return `${day} ${bulan[parseInt(month) - 1]} ${year}`;
        };

        if (overrides.length > 0) {
            const overrideDesc = overrides.map(j =>
                `📖 **${j.matkul}**\n` +
                `📅 ${formatTanggalBulan(j.override.tanggal)} (${j.override.hari})\n` +
                `⏰ ${j.override.jam}\n` +
                `🏫 ${j.override.ruang || j.ruang}`
            ).join("\n\n");

            embed.addFields({
                name: "\u200B",
                value: "━━━━━━━━━━━━━━━━━━━━",
                inline: false
            });

            embed.addFields({
                name: " 🔄 KELAS PENGGANTI",
                value: overrideDesc
            });
        }

        return message.channel.send({ embeds: [embed] });
    }

    // // ================= REMOVE JADWAL =================
    if (command === ".removejadwal") {

        const alias = args[1]?.toLowerCase();

        if (!alias)
            return message.channel.send({
                embeds: [embedWarning("Gunakan: .removejadwal <alias>")]
            });

        const index = userData.schedules.findIndex(j => j.alias === alias);

        if (index === -1)
            return message.channel.send({
                embeds: [embedError("Jadwal tidak ditemukan.")]
            });

        const removed = userData.schedules.splice(index, 1);
        saveData(data);

        return message.channel.send({
            embeds: [embedSuccess(`Jadwal ${removed[0].matkul} berhasil dihapus.`)]
        });
    }

    // ================= EDIT JADWAL =================
    if (command === ".editjadwal") {

        const alias = args[1]?.toLowerCase();

        if (!alias)
            return message.channel.send({
                embeds: [embedWarning("Gunakan: .editjadwal <alias> Hari Jam | Ruang")]
            });

        const input = message.content.split(alias)[1]?.trim();
        if (!input)
            return message.channel.send({
                embeds: [embedError("Format salah.")]
            });

        const parts = input.split("|").map(p => p.trim());
        if (parts.length < 2)
            return message.channel.send({
                embeds: [embedError("Format salah.")]
            });

        const [hariJam, ruang] = parts;
        const [hari, jam] = hariJam.split(" ");

        const jadwal = userData.schedules.find(j => j.alias === alias);

        if (!jadwal)
            return message.channel.send({
                embeds: [embedError("Jadwal tidak ditemukan.")]
            });

        jadwal.hari = hari;
        jadwal.jam = jam;
        jadwal.ruang = ruang;

        saveData(data);

        return message.channel.send({
            embeds: [embedSuccess(`Jadwal ${jadwal.matkul} berhasil diperbarui.`)]
        });
    }

    if (command === ".dev") {
        const embed = new EmbedBuilder()
            .setColor(0x9b59b6)
            .setTitle("👨‍💻 Developer Information")
            .setDescription(
                "Bot ini dibuat untuk menginformasikan jadwal kuliah kepada mahasiswa.\n\n" +
                "Jika ada bug atau ingin request fitur, silakan hubungi developer.",
            )
            .addFields(
                {
                    name: "👤 Developer",
                    value: "**Wizz**",
                    inline: true,
                },
                {
                    name: "💬 Discord",
                    value: "<@752554326907420672>",
                    inline: true,
                },
            )
            .setFooter({
                text: "IndoFiveM Finder | Developed by Wizz",
            })
            .setTimestamp();

        return message.channel.send({ embeds: [embed] });
    }
    // ================= UNKNOWN COMMAND =================
    return message.channel.send({
        embeds: [
            embedError("Command tidak dikenal. Ketik `.help` untuk melihat daftar command.")
        ]
    });
});