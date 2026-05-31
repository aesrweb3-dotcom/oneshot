require('dotenv').config();
const { REST, Routes, SlashCommandBuilder } = require('discord.js');

const commands = [
  new SlashCommandBuilder()
    .setName('settweet')
    .setDescription('🔒 [1SHOT only] Set the active tweet for the next rumble')
    .addStringOption(opt =>
      opt.setName('url')
        .setDescription('Full X/Twitter tweet URL')
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('startrumble')
    .setDescription('🔒 [1SHOT only] Start a rumble requiring X engagement'),

  new SlashCommandBuilder()
    .setName('startrumble-open')
    .setDescription('🔒 [1SHOT only] Start a rumble with no X engagement required'),

  new SlashCommandBuilder()
    .setName('endrumble')
    .setDescription('🔒 [1SHOT only] End the current rumble and pick a winner'),

  new SlashCommandBuilder()
    .setName('rumblestatus')
    .setDescription('Check the current rumble status and entry count'),
];

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_BOT_TOKEN);

(async () => {
  try {
    console.log('🔄 Registering slash commands...');
    await rest.put(
      Routes.applicationGuildCommands(
        (await rest.get(Routes.user('@me'))).id,
        process.env.DISCORD_SERVER_ID
      ),
      { body: commands.map(c => c.toJSON()) }
    );
    console.log('✅ Slash commands registered!');
  } catch (error) {
    console.error('❌ Error registering commands:', error);
  }
})();
