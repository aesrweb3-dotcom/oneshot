require('dotenv').config();
const { Client, GatewayIntentBits, ButtonBuilder, ButtonStyle, ActionRowBuilder, EmbedBuilder, Events } = require('discord.js');
const express = require('express');
const crypto = require('crypto');
const db = require('./database');
const xapi = require('./xapi');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMembers
  ]
});

const app = express();

// ─── HELPERS ────────────────────────────────────────────────────────────────

function isOneShot(userId) {
  return userId === process.env.ONESHOT_USER_ID;
}

function getActiveRumble() {
  return db.prepare(`SELECT * FROM rumbles WHERE status = 'open' ORDER BY id DESC LIMIT 1`).get();
}

function buildRumbleEmbed(rumble, entryCount = 0) {
  const embed = new EmbedBuilder()
    .setTitle('🥊 ONESHOT RUMBLE IS LIVE!')
    .setColor(0xFF4500)
    .setDescription(rumble.requires_x
      ? '**To enter you must:**\n✅ Follow **@1shot_inc** on X\n✅ Like the tweet\n✅ Retweet the tweet\n✅ Reply to the tweet\n\nThen click **Enter Rumble** below to verify & enter!'
      : 'Click **Enter Rumble** below to enter — no X engagement required for this one!')
    .addFields(
      { name: '👥 Entries', value: `${entryCount}`, inline: true },
      { name: '🔗 Status', value: '🟢 Open', inline: true }
    )
    .setFooter({ text: 'OneShot Rumble Bot • Good luck everyone!' })
    .setTimestamp();

  if (rumble.tweet_url && rumble.requires_x) {
    embed.addFields({ name: '📣 Required Tweet', value: rumble.tweet_url });
  }

  return embed;
}

// ─── SLASH COMMANDS ──────────────────────────────────────────────────────────

client.on(Events.InteractionCreate, async interaction => {
  // Button handler
  if (interaction.isButton() && interaction.customId === 'enter_rumble') {
    await handleEnterRumble(interaction);
    return;
  }

  if (!interaction.isChatInputCommand()) return;

  const { commandName, user } = interaction;

  // ── /settweet ──
  if (commandName === 'settweet') {
    if (!isOneShot(user.id)) {
      return interaction.reply({ content: '🚫 Only 1SHOT can use this command.', ephemeral: true });
    }

    const url = interaction.options.getString('url');
    const tweetId = xapi.extractTweetId(url);

    if (!tweetId) {
      return interaction.reply({ content: '❌ Invalid tweet URL. Please paste a full X/Twitter link.', ephemeral: true });
    }

    // Store as pending tweet (not tied to a rumble yet)
    db.prepare(`INSERT OR REPLACE INTO oauth_states (state, discord_id, rumble_id) VALUES ('__pending_tweet__', ?, ?)`).run(url, null);
    // Use a simple key-value trick in the DB
    db.prepare(`CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)`).run();
    db.prepare(`INSERT OR REPLACE INTO settings VALUES ('pending_tweet_url', ?)`).run(url);
    db.prepare(`INSERT OR REPLACE INTO settings VALUES ('pending_tweet_id', ?)`).run(tweetId);

    return interaction.reply({
      content: `✅ Tweet set!\n🔗 ${url}\n\nNow run **/startrumble** to open the rumble with X verification required.`,
      ephemeral: true
    });
  }

  // ── /startrumble ──
  if (commandName === 'startrumble') {
    if (!isOneShot(user.id)) {
      return interaction.reply({ content: '🚫 Only 1SHOT can use this command.', ephemeral: true });
    }

    const existing = getActiveRumble();
    if (existing) {
      return interaction.reply({ content: '⚠️ A rumble is already open! Run **/endrumble** first.', ephemeral: true });
    }

    db.prepare(`CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)`).run();
    const tweetUrl = db.prepare(`SELECT value FROM settings WHERE key = 'pending_tweet_url'`).get()?.value;
    const tweetId = db.prepare(`SELECT value FROM settings WHERE key = 'pending_tweet_id'`).get()?.value;

    if (!tweetUrl || !tweetId) {
      return interaction.reply({ content: '⚠️ No tweet set! Run **/settweet [url]** first.', ephemeral: true });
    }

    const rumble = db.prepare(`
      INSERT INTO rumbles (tweet_id, tweet_url, requires_x, status, created_by) 
      VALUES (?, ?, 1, 'open', ?) RETURNING *
    `).get(tweetId, tweetUrl, user.id);

    // Clear pending tweet
    db.prepare(`DELETE FROM settings WHERE key IN ('pending_tweet_url', 'pending_tweet_id')`).run();

    const button = new ButtonBuilder()
      .setCustomId('enter_rumble')
      .setLabel('🥊 Enter Rumble')
      .setStyle(ButtonStyle.Danger);

    const row = new ActionRowBuilder().addComponents(button);
    const embed = buildRumbleEmbed(rumble, 0);

    // Post to rumble channel
    const guild = client.guilds.cache.get(process.env.DISCORD_SERVER_ID);
    const channel = guild.channels.cache.find(c => c.name.includes('rumble'));

    if (!channel) {
      return interaction.reply({ content: '❌ Could not find the rumble channel!', ephemeral: true });
    }

    await channel.send({ embeds: [embed], components: [row] });
    await interaction.reply({ content: '✅ Rumble started! X engagement is required.', ephemeral: true });
  }

  // ── /startrumble-open ──
  if (commandName === 'startrumble-open') {
    if (!isOneShot(user.id)) {
      return interaction.reply({ content: '🚫 Only 1SHOT can use this command.', ephemeral: true });
    }

    const existing = getActiveRumble();
    if (existing) {
      return interaction.reply({ content: '⚠️ A rumble is already open! Run **/endrumble** first.', ephemeral: true });
    }

    const rumble = db.prepare(`
      INSERT INTO rumbles (requires_x, status, created_by) 
      VALUES (0, 'open', ?) RETURNING *
    `).get(user.id);

    const button = new ButtonBuilder()
      .setCustomId('enter_rumble')
      .setLabel('🥊 Enter Rumble')
      .setStyle(ButtonStyle.Danger);

    const row = new ActionRowBuilder().addComponents(button);
    const embed = buildRumbleEmbed(rumble, 0);

    const guild = client.guilds.cache.get(process.env.DISCORD_SERVER_ID);
    const channel = guild.channels.cache.find(c => c.name.includes('rumble'));

    if (!channel) {
      return interaction.reply({ content: '❌ Could not find the rumble channel!', ephemeral: true });
    }

    await channel.send({ embeds: [embed], components: [row] });
    await interaction.reply({ content: '✅ Open rumble started! No X engagement required.', ephemeral: true });
  }

  // ── /endrumble ──
  if (commandName === 'endrumble') {
    if (!isOneShot(user.id)) {
      return interaction.reply({ content: '🚫 Only 1SHOT can use this command.', ephemeral: true });
    }

    const rumble = getActiveRumble();
    if (!rumble) {
      return interaction.reply({ content: '⚠️ No active rumble found.', ephemeral: true });
    }

    const entries = db.prepare(`SELECT * FROM entries WHERE rumble_id = ?`).all(rumble.id);

    if (entries.length === 0) {
      db.prepare(`UPDATE rumbles SET status = 'ended', ended_at = CURRENT_TIMESTAMP WHERE id = ?`).run(rumble.id);
      return interaction.reply({ content: '🏁 Rumble ended — no entries were submitted.', ephemeral: true });
    }

    // Pick random winner
    const winner = entries[Math.floor(Math.random() * entries.length)];
    const winnerMember = await interaction.guild.members.fetch(winner.discord_id).catch(() => null);

    db.prepare(`
      UPDATE rumbles SET status = 'ended', ended_at = CURRENT_TIMESTAMP, 
      winner_discord_id = ?, winner_x_username = ? WHERE id = ?
    `).run(winner.discord_id, winner.x_username, rumble.id);

    const winEmbed = new EmbedBuilder()
      .setTitle('🏆 RUMBLE OVER — WE HAVE A WINNER!')
      .setColor(0xFFD700)
      .setDescription(`Congratulations to ${winnerMember ? `<@${winner.discord_id}>` : winner.discord_id}!${winner.x_username ? `\n🐦 @${winner.x_username} on X` : ''}`)
      .addFields({ name: '📊 Total Entries', value: `${entries.length}` })
      .setFooter({ text: 'OneShot Rumble Bot' })
      .setTimestamp();

    const guild = client.guilds.cache.get(process.env.DISCORD_SERVER_ID);
    const channel = guild.channels.cache.find(c => c.name.includes('rumble'));
    await channel.send({ embeds: [winEmbed] });
    await interaction.reply({ content: `✅ Rumble ended! Winner: ${winnerMember?.displayName || winner.discord_id}`, ephemeral: true });
  }

  // ── /rumblestatus ──
  if (commandName === 'rumblestatus') {
    const rumble = getActiveRumble();
    if (!rumble) {
      return interaction.reply({ content: '📭 No rumble is currently active.', ephemeral: true });
    }

    const count = db.prepare(`SELECT COUNT(*) as c FROM entries WHERE rumble_id = ?`).get(rumble.id).c;
    const embed = buildRumbleEmbed(rumble, count);
    return interaction.reply({ embeds: [embed], ephemeral: true });
  }
});

// ─── ENTER RUMBLE BUTTON ─────────────────────────────────────────────────────

async function handleEnterRumble(interaction) {
  await interaction.deferReply({ ephemeral: true });

  const rumble = getActiveRumble();
  if (!rumble) {
    return interaction.editReply({ content: '⚠️ This rumble has already ended.' });
  }

  // Check if already entered
  const existing = db.prepare(`SELECT * FROM entries WHERE rumble_id = ? AND discord_id = ?`).get(rumble.id, interaction.user.id);
  if (existing) {
    return interaction.editReply({ content: '✅ You\'re already entered in this rumble! Good luck! 🤞' });
  }

  // Open rumble — no X required
  if (!rumble.requires_x) {
    db.prepare(`INSERT INTO entries (rumble_id, discord_id) VALUES (?, ?)`).run(rumble.id, interaction.user.id);
    return interaction.editReply({ content: '🎉 You\'re in the rumble! Good luck!' });
  }

  // X-gated rumble — check if already linked
  const linked = db.prepare(`SELECT * FROM linked_accounts WHERE discord_id = ?`).get(interaction.user.id);

  if (linked) {
    // Already linked — run verification directly
    return await runVerification(interaction, linked, rumble);
  }

  // Not linked — send OAuth link
  const state = crypto.randomBytes(16).toString('hex');
  db.prepare(`INSERT INTO oauth_states (state, discord_id, rumble_id) VALUES (?, ?, ?)`).run(state, interaction.user.id, rumble.id);

  const authUrl = xapi.getAuthUrl(state);

  return interaction.editReply({
    content: `🔗 **Connect your X account to enter!**\n\nClick the link below to verify your X engagement:\n${authUrl}\n\n*Once you've connected, your entry will be verified automatically.*`
  });
}

async function runVerification(interaction, linked, rumble) {
  const checks = await xapi.verifyEngagement(linked.access_token, linked.x_user_id, rumble.tweet_id);

  const missing = [];
  if (!checks.following) missing.push('❌ Follow **@1shot_inc** on X');
  if (!checks.liked) missing.push('❌ Like the tweet');
  if (!checks.retweeted) missing.push('❌ Retweet the tweet');
  if (!checks.replied) missing.push('❌ Reply to the tweet');

  if (missing.length > 0) {
    return interaction.editReply({
      content: `🚫 **You haven't completed all the requirements yet!**\n\n${missing.join('\n')}\n\n🔗 Tweet: ${rumble.tweet_url}\n\nComplete all of the above then click **Enter Rumble** again!`
    });
  }

  // All checks passed — enter them
  db.prepare(`INSERT OR IGNORE INTO entries (rumble_id, discord_id, x_username) VALUES (?, ?, ?)`).run(rumble.id, interaction.user.id, linked.x_username);

  return interaction.editReply({
    content: `🎉 **You're in the rumble!**\n\nAll X requirements verified ✅\nX account: @${linked.x_username}\n\nGood luck! 🤞`
  });
}

// ─── OAUTH CALLBACK SERVER ───────────────────────────────────────────────────

app.get('/callback', async (req, res) => {
  const { code, state } = req.query;

  if (!code || !state) {
    return res.send('<h2 style="font-family:sans-serif;color:red">❌ Invalid callback. Please try again from Discord.</h2>');
  }

  const stateRecord = db.prepare(`SELECT * FROM oauth_states WHERE state = ?`).get(state);
  if (!stateRecord) {
    return res.send('<h2 style="font-family:sans-serif;color:red">❌ Invalid or expired link. Please try again from Discord.</h2>');
  }

  try {
    const tokens = await xapi.exchangeCodeForToken(code);
    const profile = await xapi.getMyProfile(tokens.access_token);

    // Save linked account
    db.prepare(`
      INSERT OR REPLACE INTO linked_accounts (discord_id, x_user_id, x_username, access_token, refresh_token)
      VALUES (?, ?, ?, ?, ?)
    `).run(stateRecord.discord_id, profile.id, profile.username, tokens.access_token, tokens.refresh_token || null);

    // Clean up state
    db.prepare(`DELETE FROM oauth_states WHERE state = ?`).run(state);

    // If they were trying to enter a rumble, verify now
    const rumble = stateRecord.rumble_id ? db.prepare(`SELECT * FROM rumbles WHERE id = ? AND status = 'open'`).get(stateRecord.rumble_id) : null;

    if (rumble) {
      const checks = await xapi.verifyEngagement(tokens.access_token, profile.id, rumble.tweet_id);
      const missing = [];
      if (!checks.following) missing.push('Follow @1shot_inc');
      if (!checks.liked) missing.push('Like the tweet');
      if (!checks.retweeted) missing.push('Retweet the tweet');
      if (!checks.replied) missing.push('Reply to the tweet');

      if (missing.length > 0) {
        return res.send(`
          <div style="font-family:sans-serif;max-width:500px;margin:60px auto;text-align:center">
            <h2>🚫 Not quite there yet!</h2>
            <p>You still need to:</p>
            <ul style="text-align:left">${missing.map(m => `<li>${m}</li>`).join('')}</ul>
            <p>Complete the above on X, then go back to Discord and click <strong>Enter Rumble</strong> again.</p>
            <p><a href="${rumble.tweet_url}" target="_blank">📣 Open the tweet</a></p>
          </div>
        `);
      }

      db.prepare(`INSERT OR IGNORE INTO entries (rumble_id, discord_id, x_username) VALUES (?, ?, ?)`).run(rumble.id, stateRecord.discord_id, profile.username);

      return res.send(`
        <div style="font-family:sans-serif;max-width:500px;margin:60px auto;text-align:center">
          <h2>🎉 You're in the rumble!</h2>
          <p>X account <strong>@${profile.username}</strong> verified ✅</p>
          <p>Head back to Discord — good luck! 🤞</p>
        </div>
      `);
    }

    return res.send(`
      <div style="font-family:sans-serif;max-width:500px;margin:60px auto;text-align:center">
        <h2>✅ X account connected!</h2>
        <p>@${profile.username} is now linked to your Discord account.</p>
        <p>Head back to Discord and click <strong>Enter Rumble</strong> again.</p>
      </div>
    `);

  } catch (err) {
    console.error('OAuth callback error:', err.response?.data || err.message);
    return res.send('<h2 style="font-family:sans-serif;color:red">❌ Something went wrong. Please try again from Discord.</h2>');
  }
});

app.get('/health', (req, res) => res.json({ status: 'ok', bot: client.user?.tag }));

// ─── START ───────────────────────────────────────────────────────────────────

client.once(Events.ClientReady, () => {
  console.log(`✅ OneShot Rumble Bot online as ${client.user.tag}`);
});

client.login(process.env.DISCORD_BOT_TOKEN);
app.listen(process.env.PORT || 3000, () => {
  console.log(`🌐 OAuth server running on port ${process.env.PORT || 3000}`);
});
