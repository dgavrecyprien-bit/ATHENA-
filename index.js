
require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  Partials,
  EmbedBuilder,
  PermissionsBitField,
  ChannelType,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} = require("discord.js");

const fs = require("fs");
const path = require("path");

// =================================
// ATHENA CONFIGURATION
// =================================

const PREFIX = "!";
const TOKEN = process.env.DISCORD_TOKEN;

if (!TOKEN) {
  console.error("❌ Token Discord manquant dans .env");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates
  ],
  partials: [Partials.Message, Partials.Channel]
});

const databasePath = path.join(__dirname, "athena-data.json");

let database = {
  warns: {},
  prefixes: {},
  tickets: {}
};

if (fs.existsSync(databasePath)) {
  try {
    database = {
      ...database,
      ...JSON.parse(fs.readFileSync(databasePath, "utf8"))
    };
  } catch (error) {
    console.error("Erreur de base de données :", error);
  }
}

function save() {
  fs.writeFileSync(databasePath, JSON.stringify(database, null, 2));
}

function makeEmbed(title, description, color = 0x5865F2) {
  return new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setDescription(description)
    .setFooter({ text: "SUPPORT ATHENA" })
    .setTimestamp();
}

function getPrefix(guildId) {
  return database.prefixes[guildId] || PREFIX;
}

function isAdmin(message) {
  return message.member.permissions.has(
    PermissionsBitField.Flags.Administrator
  );
}

function getTarget(message, args) {
  return message.mentions.members.first()
    || message.guild.members.cache.get(args[0]);
}

function canModerate(message, permission) {
  return message.member.permissions.has(permission);
}

function botCan(message, permission) {
  return message.guild.members.me.permissions.has(permission);
}

// =================================
// BOT READY
// =================================

client.once("ready", () => {
  console.log("--------------------------------");
  console.log("SUPPORT ATHENA CONNECTÉ");
  console.log(`Bot : ${client.user.tag}`);
  console.log(`Serveurs : ${client.guilds.cache.size}`);
  console.log("--------------------------------");

  client.user.setPresence({
    activities: [{ name: "!help | SUPPORT ATHENA" }],
    status: "online"
  });
});

// =================================
// COMMANDES
// =================================

client.on("messageCreate", async message => {
  if (!message.guild || message.author.bot) return;

  const prefix = getPrefix(message.guild.id);

  if (!message.content.startsWith(prefix)) return;

  const args = message.content.slice(prefix.length).trim().split(/\s+/);
  const command = args.shift()?.toLowerCase();

  if (!command) return;

  const target = getTarget(message, args);
  const reason = args.slice(1).join(" ") || "Aucune raison indiquée";

  try {
    switch (command) {

      // ===========================
      // AIDE
      // ===========================

      case "help":
      case "aide": {
        const e = makeEmbed(
          "ATHENA — Centre de commandes",
          "**COMMUNAUTÉ**\n" +
          "`ping` `help` `botinfo` `info` `avatar`\n" +
          "`serverinfo` `say` `lien`\n\n" +

          "**MODÉRATION**\n" +
          "`warn` `warns` `unwarn` `clearwarns`\n" +
          "`mute` `unmute` `kick` `ban` `unban`\n" +
          "`softban` `clear` `purge`\n\n" +

          "**RÔLES & PSEUDOS**\n" +
          "`roleadd` `roleremove` `nick`\n\n" +

          "**SALONS**\n" +
          "`lock` `unlock` `slowmode`\n\n" +

          "**TICKETS**\n" +
          "`ticket` `ticketclose`\n\n" +

          "**VOCAL**\n" +
          "`moov` `off` `offall` `lockvc` `unlockvc`\n\n" +

          "**CONFIGURATION**\n" +
          "`prefix`"
        );

        return message.reply({ embeds: [e] });
      }

      // ===========================
      // COMMUNAUTÉ
      // ===========================

      case "ping":
        return message.reply(
          `🏓 Pong ! Latence : ${client.ws.ping} ms`
        );

      case "botinfo": {
        const e = makeEmbed(
          "Informations ATHENA",
          `Nom : ${client.user.tag}\n` +
          `Serveurs : ${client.guilds.cache.size}\n` +
          `Utilisateurs : ${client.guilds.cache.reduce((n, g) => n + g.memberCount, 0)}\n` +
          `Version : Discord.js 14`
        );
        return message.reply({ embeds: [e] });
      }

      case "serverinfo": {
        const g = message.guild;
        const e = makeEmbed(
          `Serveur : ${g.name}`,
          `Membres : ${g.memberCount}\n` +
          `Salons : ${g.channels.cache.size}\n` +
          `Rôles : ${g.roles.cache.size}\n` +
          `Création : <t:${Math.floor(g.createdTimestamp / 1000)}:D>`
        );

        if (g.iconURL()) e.setThumbnail(g.iconURL());
        return message.reply({ embeds: [e] });
      }

      case "info":
      case "userinfo": {
        const member = target || message.member;

        const e = makeEmbed(
          `Profil de ${member.user.tag}`,
          `ID : ${member.id}\n` +
          `Compte créé : <t:${Math.floor(member.user.createdTimestamp / 1000)}:D>\n` +
          `Arrivée : ${member.joinedAt ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:D>` : "Inconnue"}\n` +
          `Rôles : ${member.roles.cache.size - 1}`
        );

        e.setThumbnail(member.user.displayAvatarURL());
        return message.reply({ embeds: [e] });
      }

      case "avatar": {
        const member = target || message.member;
        const avatar = member.user.displayAvatarURL({ size: 1024 });

        const e = makeEmbed(`Avatar de ${member.user.tag}`, avatar);
        e.setImage(avatar);

        return message.reply({ embeds: [e] });
      }

      case "lien": {
        if (!canModerate(message, PermissionsBitField.Flags.CreateInstantInvite))
          return message.reply("Permission insuffisante.");

        const invite = await message.channel.createInvite({
          maxAge: 86400,
          maxUses: 0
        });

        return message.reply(`Lien : ${invite.url}`);
      }

      case "say": {
        if (!canModerate(message, PermissionsBitField.Flags.ManageMessages))
          return message.reply("Permission insuffisante.");

        const text = args.join(" ");
        if (!text) return message.reply("Écris un message.");

        await message.delete().catch(() => {});
        return message.channel.send({ content: text });
      }

      // ===========================
      // MODÉRATION
      // ===========================

      case "warn": {
        if (!canModerate(message, PermissionsBitField.Flags.ModerateMembers))
          return message.reply("Permission insuffisante.");

        if (!target) return message.reply("Utilisation : !warn @membre raison");
        if (target.id === message.author.id || target.id === client.user.id)
          return message.reply("Membre invalide.");

        const key = `${message.guild.id}_${target.id}`;

        database.warns[key] ||= [];

        database.warns[key].push({
          reason,
          moderator: message.author.tag,
          date: new Date().toISOString()
        });

        save();

        return message.reply({
          embeds: [makeEmbed(
            "⚠️ Avertissement",
            `${target.user.tag} a reçu un avertissement.\nRaison : ${reason}`
          )]
        });
      }

      case "warns": {
        if (!target) return message.reply("Utilisation : !warns @membre");

        const list = database.warns[
          `${message.guild.id}_${target.id}`
        ] || [];

        const description = list.length
          ? list.map((w, i) =>
              `**${i + 1}.** ${w.reason}\nModérateur : ${w.moderator}`
            ).join("\n\n")
          : "Aucun avertissement.";

        return message.reply({
          embeds: [makeEmbed("Historique des avertissements", description)]
        });
      }

      case "unwarn": {
        if (!canModerate(message, PermissionsBitField.Flags.ModerateMembers))
          return message.reply("Permission insuffisante.");

        if (!target) return message.reply("Utilisation : !unwarn @membre numéro");

        const key = `${message.guild.id}_${target.id}`;
        const list = database.warns[key] || [];
        const number = Number(args[1]);

        if (!Number.isInteger(number) || number < 1 || number > list.length)
          return message.reply("Numéro invalide.");

        list.splice(number - 1, 1);
        save();

        return message.reply("Avertissement supprimé.");
      }

      case "clearwarns": {
        if (!canModerate(message, PermissionsBitField.Flags.ModerateMembers))
          return message.reply("Permission insuffisante.");

        if (!target) return message.reply("Utilisation : !clearwarns @membre");

        database.warns[`${message.guild.id}_${target.id}`] = [];
        save();

        return message.reply("Historique effacé.");
      }

      case "mute": {
        if (!canModerate(message, PermissionsBitField.Flags.ModerateMembers))
          return message.reply("Permission insuffisante.");

        if (!target) return message.reply("Utilisation : !mute @membre 10m");

        const duration = args[1] || "10m";
        const match = duration.match(/^(\d+)(m|h|d)$/i);

        if (!match) return message.reply("Durée : 10m, 2h ou 1d.");

        const amount = Number(match[1]);
        const unit = match[2].toLowerCase();

        const milliseconds = amount * (
          unit === "m" ? 60000 :
          unit === "h" ? 3600000 : 86400000
        );

        if (milliseconds > 28 * 86400000)
          return message.reply("Maximum : 28 jours.");

        await target.timeout(milliseconds, reason);

        return message.reply(`${target.user.tag} a été mis en timeout.`);
      }

      case "unmute": {
        if (!canModerate(message, PermissionsBitField.Flags.ModerateMembers))
          return message.reply("Permission insuffisante.");

        if (!target) return message.reply("Utilisation : !unmute @membre");

        await target.timeout(null, reason);
        return message.reply("Timeout retiré.");
      }

      case "kick": {
        if (!canModerate(message, PermissionsBitField.Flags.KickMembers))
          return message.reply("Permission insuffisante.");

        if (!target) return message.reply("Utilisation : !kick @membre raison");

        await target.kick(reason);
        return message.reply(`${target.user.tag} a été expulsé.`);
      }

      case "ban": {
        if (!canModerate(message, PermissionsBitField.Flags.BanMembers))
          return message.reply("Permission insuffisante.");

        if (!target) return message.reply("Utilisation : !ban @membre raison");

        await target.ban({ reason });
        return message.reply(`${target.user.tag} a été banni.`);
      }

      case "unban": {
        if (!canModerate(message, PermissionsBitField.Flags.BanMembers))
          return message.reply("Permission insuffisante.");

        if (!args[0]) return message.reply("Utilisation : !unban ID");

        await message.guild.members.unban(args[0], reason);
        return message.reply("Bannissement retiré.");
      }

      case "softban": {
        if (!canModerate(message, PermissionsBitField.Flags.BanMembers))
          return message.reply("Permission insuffisante.");

        if (!target) return message.reply("Utilisation : !softban @membre");

        await target.ban({
          reason,
          deleteMessageSeconds: 86400
        });

        await message.guild.members.unban(target.id, "Softban");

        return message.reply("Softban effectué.");
      }

      case "clear":
      case "purge": {
        if (!canModerate(message, PermissionsBitField.Flags.ManageMessages))
          return message.reply("Permission insuffisante.");

        if (command === "clear") {
          const amount = Number(args[0]);

          if (!Number.isInteger(amount) || amount < 1 || amount > 100)
            return message.reply("Utilisation : !clear 1 à 100");

          const deleted = await message.channel.bulkDelete(amount, true);

          const notice = await message.channel.send(
            `${deleted.size} messages supprimés.`
          );

          setTimeout(() => notice.delete().catch(() => {}), 4000);
          return;
        }

        if (!target) return message.reply("Utilisation : !purge @membre");

        const messages = await message.channel.messages.fetch({ limit: 100 });
        const selected = messages.filter(m => m.author.id === target.id);
        const deleted = await message.channel.bulkDelete(selected, true);

        return message.reply(`${deleted.size} messages supprimés.`);
      }

      // ===========================
      // RÔLES ET PSEUDOS
      // ===========================

      case "roleadd":
      case "roleremove": {
        if (!canModerate(message, PermissionsBitField.Flags.ManageRoles))
          return message.reply("Permission insuffisante.");

        if (!target) return message.reply(`Utilisation : !${command} @membre @role`);

        const role = message.mentions.roles.first();

        if (!role) return message.reply("Mentionne un rôle.");
        if (role.position >= message.guild.members.me.roles.highest.position)
          return message.reply("Rôle trop élevé pour le bot.");

        if (command === "roleadd") {
          await target.roles.add(role);
          return message.reply("Rôle ajouté.");
        }

        await target.roles.remove(role);
        return message.reply("Rôle retiré.");
      }

      case "nick": {
        if (!canModerate(message, PermissionsBitField.Flags.ManageNicknames))
          return message.reply("Permission insuffisante.");

        if (!target) return message.reply("Utilisation : !nick @membre nouveau pseudo");

        const nickname = args.slice(1).join(" ") || null;

        await target.setNickname(nickname, reason);
        return message.reply("Pseudo modifié.");
      }

      // ===========================
      // SALONS TEXTUELS
      // ===========================

      case "lock":
      case "unlock": {
        if (!canModerate(message, PermissionsBitField.Flags.ManageChannels))
          return message.reply("Permission insuffisante.");

        await message.channel.permissionOverwrites.edit(
          message.guild.roles.everyone,
          {
            SendMessages: command === "unlock"
          }
        );

        return message.reply(
          command === "lock" ? "Salon verrouillé." : "Salon déverrouillé."
        );
      }

      case "slowmode": {
        if (!canModerate(message, PermissionsBitField.Flags.ManageChannels))
          return message.reply("Permission insuffisante.");

        const seconds = Number(args[0]);

        if (!Number.isInteger(seconds) || seconds < 0 || seconds > 21600)
          return message.reply("Utilisation : !slowmode 0 à 21600");

        await message.channel.setRateLimitPerUser(seconds);
        return message.reply(`Slowmode réglé sur ${seconds} secondes.`);
      }

      // ===========================
      // TICKETS
      // ===========================

      case "ticket": {
        const existing = message.guild.channels.cache.find(
          c => c.topic === `ticket-${message.author.id}`
        );

        if (existing)
          return message.reply(`Tu as déjà un ticket : ${existing}`);

        const channel = await message.guild.channels.create({
          name: `ticket-${message.author.username}`.toLowerCase(),
          type: ChannelType.GuildText,
          topic: `ticket-${message.author.id}`,
          permissionOverwrites: [
            {
              id: message.guild.roles.everyone.id,
              deny: [PermissionsBitField.Flags.ViewChannel]
            },
            {
              id: message.author.id,
              allow: [
                PermissionsBitField.Flags.ViewChannel,
                PermissionsBitField.Flags.SendMessages,
                PermissionsBitField.Flags.ReadMessageHistory
              ]
            },
            {
              id: client.user.id,
              allow: [
                PermissionsBitField.Flags.ViewChannel,
                PermissionsBitField.Flags.SendMessages,
                PermissionsBitField.Flags.ManageChannels
              ]
            }
          ]
        });

        database.tickets[channel.id] = {
          owner: message.author.id,
          created: new Date().toISOString()
        };

        save();

        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId("athena_ticket_close")
            .setLabel("Fermer le ticket")
            .setStyle(ButtonStyle.Danger)
        );

        await channel.send({
          content: `${message.author} bienvenue dans ton ticket.`,
          embeds: [
            makeEmbed("SUPPORT ATHENA", "Explique ta demande à notre équipe.")
          ],
          components: [row]
        });

        return message.reply(`Ticket créé : ${channel}`);
      }

      case "ticketclose": {
        if (!message.channel.topic?.startsWith("ticket-"))
          return message.reply("Cette commande doit être utilisée dans un ticket.");

        if (!isAdmin(message) &&
            !message.member.permissions.has(PermissionsBitField.Flags.ManageChannels))
          return message.reply("Permission insuffisante.");

        await message.channel.delete("Ticket fermé");
        return;
      }

      // ===========================
      // VOCAL
      // ===========================

      case "moov": {
        if (!canModerate(message, PermissionsBitField.Flags.MoveMembers))
          return message.reply("Permission insuffisante.");

        if (!target?.voice.channel)
          return message.reply("Ce membre n'est pas en vocal.");

        const destination = message.member.voice.channel;

        if (!destination)
          return message.reply("Rejoins un salon vocal.");

        await target.voice.setChannel(destination);
        return message.reply("Membre déplacé.");
      }

      case "off": {
        if (!canModerate(message, PermissionsBitField.Flags.MoveMembers))
          return message.reply("Permission insuffisante.");

        if (!target?.voice.channel)
          return message.reply("Ce membre n'est pas en vocal.");

        await target.voice.disconnect();
        return message.reply("Membre déconnecté.");
      }

      case "offall": {
        if (!canModerate(message, PermissionsBitField.Flags.MoveMembers))
          return message.reply("Permission insuffisante.");

        const channel = message.member.voice.channel;

        if (!channel)
          return message.reply("Rejoins le salon vocal concerné.");

        let count = 0;

        for (const member of channel.members.values()) {
          if (member.id !== message.author.id) {
            await member.voice.disconnect().catch(() => {});
            count++;
          }
        }

        return message.reply(`${count} membre(s) déconnecté(s).`);
      }

      case "lockvc":
      case "unlockvc": {
        if (!canModerate(message, PermissionsBitField.Flags.ManageChannels))
          return message.reply("Permission insuffisante.");

        const channel = message.member.voice.channel;

        if (!channel)
          return message.reply("Rejoins un salon vocal.");

        await channel.permissionOverwrites.edit(
          message.guild.roles.everyone,
          {
            Connect: command === "unlockvc"
          }
        );

        return message.reply(
          command === "lockvc" ? "Vocal verrouillé." : "Vocal déverrouillé."
        );
      }

      // ===========================
      // CONFIGURATION
      // ===========================

      case "prefix": {
        if (!canModerate(message, PermissionsBitField.Flags.ManageGuild))
          return message.reply("Permission insuffisante.");

        if (!args[0])
          return message.reply(`Préfixe actuel : ${prefix}`);

        if (args[0].length > 3)
          return message.reply("Maximum 3 caractères.");

        database.prefixes[message.guild.id] = args[0];
        save();

        return message.reply(`Nouveau préfixe : ${args[0]}`);
      }

      default:
        return;
    }

  } catch (error) {
    console.error(`Erreur commande ${command}:`, error);

    return message.reply(
      "Une erreur est survenue. Vérifie les permissions et réessaie."
    ).catch(() => {});
  }
});

// =================================
// BOUTONS
// =================================

client.on("interactionCreate", async interaction => {
  if (!interaction.isButton()) return;

  if (interaction.customId === "athena_ticket_close") {
    const channel = interaction.channel;

    if (!channel.topic?.startsWith("ticket-"))
      return interaction.reply({
        content: "Ce salon n'est pas un ticket.",
        ephemeral: true
      });

    const owner = channel.topic.replace("ticket-", "");

    const canClose =
      interaction.user.id === owner ||
      interaction.memberPermissions?.has(
        PermissionsBitField.Flags.ManageChannels
      );

    if (!canClose) {
      return interaction.reply({
        content: "Tu ne peux pas fermer ce ticket.",
        ephemeral: true
      });
    }

    await interaction.reply("Ticket fermé. Suppression du salon...");
    setTimeout(() => channel.delete().catch(() => {}), 3000);
  }
});

// =================================
// ERREURS
// =================================

process.on("unhandledRejection", error => {
  console.error("Erreur non gérée :", error);
});

client.login(TOKEN);
