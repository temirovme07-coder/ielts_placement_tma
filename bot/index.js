import 'dotenv/config';
import { Bot, InlineKeyboard } from 'grammy';

const BOT_TOKEN = process.env.BOT_TOKEN;
const WEBAPP_URL = process.env.WEBAPP_URL;

if (!BOT_TOKEN) {
  console.error('Xatolik: .env faylida BOT_TOKEN topilmadi.');
  process.exit(1);
}

if (!WEBAPP_URL) {
  console.error('Xatolik: .env faylida WEBAPP_URL topilmadi.');
  process.exit(1);
}

const bot = new Bot(BOT_TOKEN);

bot.command('start', async (ctx) => {
  const firstName = ctx.from?.first_name || 'Do‘stim';

  const keyboard = new InlineKeyboard().webApp(
    '📝 Testni boshlash',
    WEBAPP_URL
  );

  const welcomeMessage = [
    `Assalomu alaykum, ${firstName}! 👋`,
    '',
    '🎓 *IELTS & English Placement Test* botiga xush kelibsiz!',
    '',
    'Bu yerda siz ingliz tili darajangizni (A1–C1) va taxminiy IELTS balingizni aniqlab, o‘zingizga mos guruhga yozilishingiz mumkin:',
    '• 30 ta bosqichma-bosqich qiyinlashib boruvchi savol',
    '• Grammar, Vocabulary va Reading bo‘limlari',
    '• 20 daqiqa vaqt va tezkor natija',
    '',
    'Boshlash uchun quyidagi tugmani bosing 👇',
  ].join('\n');

  await ctx.reply(welcomeMessage, {
    parse_mode: 'Markdown',
    reply_markup: keyboard,
  });
});

bot.catch((err) => {
  console.error('Bot error:', err);
});

const stopBot = () => {
  bot.stop();
};

process.once('SIGINT', stopBot);
process.once('SIGTERM', stopBot);

bot.start({
  onStart: (botInfo) => {
    console.log(`Bot ishga tushdi: @${botInfo.username}`);
  },
});
