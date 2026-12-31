// Lädt die Icon-Schriften einmalig von Google herunter, damit die App sie selbst ausliefert
// (keine Verbindung der Nutzer zu Google, DSGVO). Aufruf: node scripts/update-icon-fonts.mjs
// Die Symbols-Schrift enthält nur die unten gelisteten Symbole: ein neues Symbol hier
// alphabetisch ergänzen und das Skript erneut ausführen, sonst erscheint sein Name als Text.
import { writeFile } from 'node:fs/promises';

const ROUNDED_SYMBOLS = [
  'ac_unit',
  'add',
  'add_reaction',
  'all_inclusive',
  'arrow_back',
  'arrow_forward',
  'auto_awesome',
  'autorenew',
  'back_hand',
  'badge',
  'balance',
  'bedtime',
  'block',
  'calculate',
  'call_split',
  'campaign',
  'chat',
  'check',
  'chevron_right',
  'close',
  'cottage',
  'dark_mode',
  'delete_sweep',
  'emoji_events',
  'error',
  'event_seat',
  'expand_more',
  'exposure_plus_2',
  'favorite',
  'filter_3',
  'flag',
  'flip',
  'format_list_numbered',
  'front_hand',
  'gavel',
  'gps_fixed',
  'gps_off',
  'group',
  'groups',
  'handshake',
  'healing',
  'history',
  'hourglass_bottom',
  'hourglass_top',
  'how_to_vote',
  'info',
  'key',
  'layers',
  'lightbulb',
  'lock',
  'logout',
  'meeting_room',
  'menu_book',
  'more_horiz',
  'more_vert',
  'move_down',
  'move_to_inbox',
  'paid',
  'palette',
  'pan_tool',
  'person',
  'person_remove',
  'pets',
  'play_arrow',
  'psychology',
  'redeem',
  'refresh',
  'remove',
  'replay',
  'science',
  'send',
  'sentiment_very_dissatisfied',
  'shield',
  'shuffle',
  'skip_next',
  'skull',
  'south',
  'sports_esports',
  'star',
  'stop_circle',
  'style',
  'swap_horiz',
  'swords',
  'sync_alt',
  'theater_comedy',
  'timer',
  'timer_off',
  'touch_app',
  'trending_up',
  'trophy',
  'tune',
  'undo',
  'verified',
  'verified_user',
  'visibility',
  'warning',
  'wb_sunny',
  'wb_twilight',
  'workspace_premium',
];

const FONTS = [
  {
    file: 'src/fonts/material-icons-outlined.woff2',
    css: 'https://fonts.googleapis.com/icon?family=Material+Icons+Outlined',
  },
  {
    file: 'src/fonts/material-symbols-rounded.woff2',
    css:
      'https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..48,400..600,0..1,0' +
      `&icon_names=${ROUNDED_SYMBOLS.join(',')}&display=block`,
  },
];

// Mit Browser-Kennung liefert Google WOFF2 statt TTF
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

for (const font of FONTS) {
  const css = await (await fetch(font.css, { headers: { 'User-Agent': USER_AGENT } })).text();
  const url = css.match(/url\((https:\/\/fonts\.gstatic\.com[^)]+)\)/)?.[1];
  if (!url) {
    throw new Error(`Keine Schrift-URL in ${font.css}`);
  }
  const data = Buffer.from(await (await fetch(url)).arrayBuffer());
  await writeFile(font.file, data);
  console.log(`${font.file} (${Math.round(data.length / 1024)} KB)`);
}
