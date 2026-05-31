// ─── ONESHOT RUMBLE — ELIMINATION ENGINE ────────────────────────────────────

const { EmbedBuilder } = require('discord.js');

// All elimination messages, themed around OneShot's brand
const ELIMINATION_EVENTS = {

  single: [
    // Tequila
    (p) => `🥃 **${p}** ordered a shot of OneShot tequila and asked if they could pay in exposure. Bounced.`,
    (p) => `🍋 **${p}** said the tequila "tastes like regular tequila." They will not be missed.`,
    (p) => `🥃 **${p}** tried to water down their shot when 1SHOT wasn't looking. Caught. Gone.`,
    (p) => `🍾 **${p}** dropped a full bottle of OneShot at the launch party. Security escorted them out personally.`,
    (p) => `🥃 **${p}** asked for a mixer with the tequila. This is a luxury brand. Goodbye.`,

    // Luxury
    (p) => `✈️ **${p}** showed up to the private jet in Crocs. Turned away at the steps.`,
    (p) => `💎 **${p}** tried to sneak into the VIP section using a loyalty card from Nando's. Denied.`,
    (p) => `🕶️ **${p}** wore fake designer. 1SHOT clocked it immediately. Eliminated with respect but firmly.`,
    (p) => `🏨 **${p}** booked the wrong hotel and ended up at a Premier Inn. They're still there.`,
    (p) => `💼 **${p}** showed up to the penthouse meeting in a Zoom shirt and pyjama bottoms. Camera was on.`,

    // Crypto
    (p) => `📉 **${p}** sold their $ONESHOT bag at the bottom. Paper hands don't survive the rumble.`,
    (p) => `🪙 **${p}** asked if OneShot accepts Dogecoin. It does not. They're out.`,
    (p) => `📊 **${p}** tried to explain crypto to 1SHOT. 1SHOT invented their bag. Eliminated.`,
    (p) => `🚀 **${p}** called the top. They were wrong. They're gone.`,
    (p) => `💸 **${p}** got rugged by their own confidence. Classic.`,

    // Funny
    (p) => `😬 **${p}** liked a 2019 tweet while lurking 1SHOT's profile. Caught. Out.`,
    (p) => `📱 **${p}** accidentally quote tweeted instead of retweeting. Rookie error. Eliminated.`,
    (p) => `🤝 **${p}** tried to network at the wrong moment. Read the room. They couldn't.`,
    (p) => `🎤 **${p}** grabbed the mic at the OneShot event and forgot what they were going to say. Painful. Gone.`,
    (p) => `🧾 **${p}** asked for a receipt at a free event. Security was called.`,
  ],

  double: [
    (p1, p2) => `⚔️ **${p1}** and **${p2}** both claimed to be on the VIP list. Neither were. Gone.`,
    (p1, p2) => `🥃 **${p1}** and **${p2}** got into an argument about which tequila is better than OneShot. Escorted out together.`,
    (p1, p2) => `📉 **${p1}** and **${p2}** panic sold at the same time and blamed each other. Both eliminated.`,
    (p1, p2) => `✈️ **${p1}** and **${p2}** missed the private jet because they were still at the airport Wetherspoons.`,
    (p1, p2) => `💎 **${p1}** and **${p2}** tried to split one bottle of OneShot between them. The audacity. Out.`,
    (p1, p2) => `😂 **${p1}** and **${p2}** were caught taking selfies in the bathroom mirror at the launch event. Simultaneously. Eliminated.`,
    (p1, p2) => `🪙 **${p1}** and **${p2}** sent the same copy-paste DM to 1SHOT. He noticed. They're gone.`,
  ],

  triple: [
    (p1, p2, p3) => `🔥 **${p1}**, **${p2}** and **${p3}** all showed up in the same outfit. One was acceptable. Three was a problem.`,
    (p1, p2, p3) => `💀 **${p1}**, **${p2}** and **${p3}** tried to start a group chat with 1SHOT without being invited. Blocked. Eliminated.`,
    (p1, p2, p3) => `🥃 **${p1}**, **${p2}** and **${p3}** ordered water at an open bar. At a tequila launch. Unforgivable.`,
    (p1, p2, p3) => `📉 **${p1}**, **${p2}** and **${p3}** formed a bear coalition. The market — and the rumble — rejected them.`,
    (p1, p2, p3) => `🚨 **${p1}**, **${p2}** and **${p3}** all left early to beat the traffic. At a penthouse party. With no traffic. Dismissed.`,
  ],

  revive: [
    (p) => `🍾 **${p}** just bribed the bouncer with a bottle of OneShot tequila. They're BACK IN! 🔄`,
    (p) => `💎 **${p}** pulled up in a whip so clean that 1SHOT personally let them back in. Revived! 🔄`,
    (p) => `🪙 **${p}** diamond-handed through the chaos and earned their way back. REVIVED! 🔄`,
    (p) => `🥃 **${p}** sent 1SHOT a case of OneShot tequila as an apology. Welcome back. 🔄`,
    (p) => `📈 **${p}** bought the dip and came back stronger. Revived! 🔄`,
  ],

  safe: [
    `😮‍💨 The bouncer checked the list... everyone's good this round. Don't get comfortable.`,
    `🕶️ 1SHOT walked through the room, nodded slowly, and kept moving. Everyone lives. For now.`,
    `🥃 A round of OneShot tequila was passed around. Spirits are high. No eliminations this round.`,
    `💎 The helicopter circled but didn't land. You're all still here. Barely.`,
    `📊 The charts looked good this round. No one got rekt. Yet.`,
  ],

};

// Pick a random item from an array
function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// Shuffle array
function shuffle(arr) {
  return [...arr].sort(() => Math.random() - 0.5);
}

// Run the full elimination game
async function runElimination(channel, players, rumbleId, db) {
  let alive = shuffle(players); // array of { discord_id, x_username, display_name }
  let round = 0;
  const ROUND_DELAY = 5000; // 5 seconds

  // Opening message
  const openEmbed = new EmbedBuilder()
    .setTitle('🥊 THE ONESHOT RUMBLE BEGINS!')
    .setColor(0xFF4500)
    .setDescription(`**${alive.length} players** have entered the arena.\n\nMay the most loyal OneShot member survive. 🍾\n\n*Eliminations start in 5 seconds...*`)
    .setFooter({ text: 'OneShot Rumble Bot • Let the chaos begin' })
    .setTimestamp();

  await channel.send({ embeds: [openEmbed] });
  await sleep(ROUND_DELAY);

  // Elimination loop
  while (alive.length > 1) {
    round++;

    // Decide what kind of round this is
    const roll = Math.random();
    let message = '';
    let eliminated = [];
    let revived = null;

    if (alive.length <= 3) {
      // Always single elimination when few left — more dramatic
      const target = pick(alive);
      eliminated = [target];
      alive = alive.filter(p => p.discord_id !== target.discord_id);
      message = pick(ELIMINATION_EVENTS.single)(formatPlayer(target));

    } else if (roll < 0.05 && alive.length > 2) {
      // 5% chance — safe round
      message = pick(ELIMINATION_EVENTS.safe);

    } else if (roll < 0.15 && alive.length > 4) {
      // 10% chance — revive (only if enough players)
      // First eliminate someone
      const target = pick(alive);
      eliminated = [target];
      alive = alive.filter(p => p.discord_id !== target.discord_id);

      // Then revive a different random eliminated player... 
      // For simplicity revive the just-eliminated player (funny twist)
      revived = target;
      alive.push(target);
      message = pick(ELIMINATION_EVENTS.single)(formatPlayer(target)) + `\n\n` + pick(ELIMINATION_EVENTS.revive)(formatPlayer(revived));
      eliminated = []; // net zero

    } else if (roll < 0.35 && alive.length > 4) {
      // 20% chance — triple elimination
      const targets = shuffle(alive).slice(0, 3);
      eliminated = targets;
      alive = alive.filter(p => !targets.find(t => t.discord_id === p.discord_id));
      message = pick(ELIMINATION_EVENTS.triple)(
        formatPlayer(targets[0]),
        formatPlayer(targets[1]),
        formatPlayer(targets[2])
      );

    } else if (roll < 0.55 && alive.length > 3) {
      // 20% chance — double elimination
      const targets = shuffle(alive).slice(0, 2);
      eliminated = targets;
      alive = alive.filter(p => !targets.find(t => t.discord_id === p.discord_id));
      message = pick(ELIMINATION_EVENTS.double)(
        formatPlayer(targets[0]),
        formatPlayer(targets[1])
      );

    } else {
      // Default — single elimination
      const target = pick(alive);
      eliminated = [target];
      alive = alive.filter(p => p.discord_id !== target.discord_id);
      message = pick(ELIMINATION_EVENTS.single)(formatPlayer(target));
    }

    // Build round embed
    const roundEmbed = new EmbedBuilder()
      .setColor(eliminated.length > 0 ? 0xFF4500 : revived ? 0x00FF88 : 0xFFAA00)
      .setDescription(message)
      .addFields({ name: '💀 Players Remaining', value: `**${alive.length}**`, inline: true })
      .setFooter({ text: `Round ${round} • OneShot Rumble` });

    await channel.send({ embeds: [roundEmbed] });
    await sleep(ROUND_DELAY);
  }

  // We have a winner!
  const winner = alive[0];

  // Save winner to DB
  db.prepare(`UPDATE rumbles SET status = 'ended', ended_at = CURRENT_TIMESTAMP, winner_discord_id = ?, winner_x_username = ? WHERE id = ?`)
    .run(winner.discord_id, winner.x_username, rumbleId);

  const winEmbed = new EmbedBuilder()
    .setTitle('🏆 WE HAVE A WINNER!')
    .setColor(0xFFD700)
    .setDescription(
      `<@${winner.discord_id}> has survived the OneShot Rumble!\n\n` +
      `${winner.x_username ? `🐦 **@${winner.x_username}** on X\n\n` : ''}` +
      `*${round} rounds of pure chaos. One survivor. That's the OneShot way.* 🥃`
    )
    .setFooter({ text: 'OneShot Rumble Bot • See you at the next one' })
    .setTimestamp();

  await channel.send({ embeds: [winEmbed] });

  return winner;
}

function formatPlayer(player) {
  return `<@${player.discord_id}>`;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = { runElimination };
