import { load } from 'cheerio';
import { writeFile } from 'node:fs/promises';

const root = 'https://fahrplan.events.ccc.de';
async function readPage(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`${response.status}: ${url}`);
  return load(await response.text());
}
const listing = await readPage(`${root}/congress/2026/fahrplan/events/`);
const paths = [...new Set(listing('[data-event-url]').map((index, element) => listing(element).attr('data-event-url')).get())];
if (paths.length < 50) throw new Error('Unexpected programme markup; refusing an incomplete import.');
const imported = [];
let cursor = 0;
await Promise.all(Array.from({ length: 5 }, async () => {
  while (cursor < paths.length) {
    const path = paths[cursor++];
    const dom = await readPage(new URL(path, root));
    const header = dom('main article > header');
    const language = header.find('.bi-translate').parent().text().trim();
    if (!language.toLowerCase().includes('english')) continue;
    const metadata = header.find('[data-event-start]').first();
    const start = new Date(metadata.attr('data-event-start'));
    const end = new Date(metadata.attr('data-event-end'));
    const formatter = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    const day = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', day: 'numeric' }).format(start));
    const slug = metadata.attr('data-event-slug');
    const id = slug?.match(/^40c3-(\d+)-/)?.[1];
    if (!id || !Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) throw new Error(`Missing event metadata: ${path}`);
    const speakers = dom('main a[href*="/speaker/"]').map((index, element) => {
      const card = dom(element);
      return { name: card.find('h3').text().trim(), bio: 'See the official speaker profile for the published biography.', url: new URL(card.attr('href'), root).href };
    }).get().filter(person => person.name);
    imported.push({ id, title: header.find('h1').text().trim(), day, start: formatter.format(start), end: formatter.format(end), room: metadata.attr('data-event-room') || 'Location not published', language, kind: 'Talk', topics: [header.find('.track-bg').first().text().trim() || 'Other'], speakers: speakers.length ? speakers : [{ name: 'Organizer', bio: 'No speaker biography was found; check the official event page.', url: new URL(path, root).href }], summary: '', registration: 'Check the official event page for current access and recording details.', url: new URL(path, root).href });
  }
}));
imported.sort((first, second) => first.day - second.day || first.start.localeCompare(second.start));
await writeFile(new URL('./programme.json', import.meta.url), JSON.stringify({ checkedOn: new Date().toISOString().slice(0, 10), events: imported }, null, 2) + '\n');
console.log(`Imported ${imported.length} English-listed talks from ${paths.length} official events.`);