require("dotenv").config();
const express = require("express");
const { Client, GatewayIntentBits, Partials, EmbedBuilder } = require("discord.js");

// --------------------
// 🌐 EXPRESS
// --------------------
const app = express();

app.get("/", (req, res) => {
  res.send("🟢 Funkbot läuft");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🌐 Webserver läuft auf Port ${PORT}`);
});

// --------------------
// 🤖 BOT
// --------------------
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers
  ],
  partials: [Partials.Channel]
});

const FUNK_CHANNEL_ID = process.env.CHANNEL_ID;
const LOG_CHANNEL_ID = process.env.LOG_CHANNEL_ID;

client.once("ready", () => {
  console.log(`🟢 Funk-System aktiv als ${client.user.tag}`);
});

// 📡 Frequency
function extractFrequency(text) {
  const match = text.match(/(\d{2,3}\.\d)/);
  return match ? match[1] : "unbekannt";
}

// 🧾 LOG
async function logToAdminChannel(message, frequency) {
  const logChannel = await message.guild.channels.fetch(LOG_CHANNEL_ID).catch(() => null);
  if (!logChannel) return;

  const embed = new EmbedBuilder()
    .setColor(0x2b2d31)
    .setTitle("📡 Funkübertragung LOG")
    .addFields(
      { name: "👤 Sender", value: message.author.tag, inline: true },
      { name: "📡 Frequenz", value: frequency, inline: true },
      { name: "📍 Kanal", value: message.channel.name, inline: true },
      { name: "🧾 Inhalt", value: message.content.slice(0, 1024) }
    )
    .setTimestamp();

  logChannel.send({ embeds: [embed] });
}

// --------------------
// 📻 MAIN
// --------------------
client.on("messageCreate", async (message) => {
  try {
    if (message.author.bot) return;
    if (message.channel.id !== FUNK_CHANNEL_ID) return;

    const content = message.content;
    const frequency = extractFrequency(content);

    // 🧨 SAFE DELETE
    if (message.deletable) {
      await message.delete().catch(() => {});
    }

    const funkMessage =
      `📻 **FUNKÜBERTRAGUNG (${frequency} MHz)**\n\n` +
      `${content}`;

    // 🧠 DUPLICATE PROTECTION
    const sentUsers = new Set();

    // 👤 USER DMS
    for (const user of message.mentions.users.values()) {
      try {
        await user.send(funkMessage);
        sentUsers.add(user.id);
      } catch {}
    }

    // 🎭 ROLE DMS (SAFE + NO FOR-EACH ASYNC)
    const members = await message.guild.members.fetch().catch(() => null);

    if (members) {
      for (const role of message.mentions.roles.values()) {
        const roleMembers = members.filter(m => m.roles.cache.has(role.id));

        for (const member of roleMembers.values()) {
          if (sentUsers.has(member.id)) continue;

          try {
            await member.send(funkMessage);
            sentUsers.add(member.id);
          } catch {}
        }
      }
    }

    await logToAdminChannel(message, frequency);

  } catch (err) {
    console.error("Funk-System Fehler:", err);
  }
});

client.login(process.env.TOKEN);