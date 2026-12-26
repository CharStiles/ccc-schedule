import { createIcons, Search, Bookmark, BookmarkCheck, Download, ExternalLink, ArrowUpRight, CalendarDays, X, TriangleAlert } from 'lucide';
import { events, tours, conflicts } from './data.js';
import './style.css';

const escape = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const icon = name => `<i data-lucide="${name}" aria-hidden="true"></i>`;
let saved;
try { saved = JSON.parse(localStorage.getItem('40c3-saved')); } catch { saved = null; }
const sharedPicks = new URLSearchParams(location.hash.slice(1));
if (sharedPicks.has('favorites')) saved = sharedPicks.get('favorites').split(',');
let selected = new Set(Array.isArray(saved) ? saved.filter(id => events.some(event => event.id === id)) : []);
let day = 'all';
let topic = 'all';
let query = '';
let view = 'all';
let workshopsOnly = false;
let includeMixed = true;
let notice = '';
const topics = [...new Set(events.flatMap(event => event.topics))].sort();

document.querySelector('#app').innerHTML = `
  <header class="masthead"><a class="wordmark" href="#">40C3<span> / YOUR CONGRESS</span></a><a href="https://fahrplan.events.ccc.de/congress/2026/fahrplan/" target="_blank" rel="noreferrer">Official Fahrplan ${icon('arrow-up-right')}</a></header>
  <section class="congress-meta" aria-label="Congress details"><p>Hamburg Messe · December 27-30, 2026</p><p>English-accessible events · All times CET · ${events.length} events</p></section>
  <main><div class="workspace-heading"><div class="view-tabs" role="group" aria-label="Schedule view"><button data-view="all" class="active">Explore</button><button data-view="mine">My Schedule <span id="saved-count"></span></button></div></div>
  <nav class="days" aria-label="Congress day"><button data-day="all" class="active">All days</button>${[27, 28, 29, 30].map((date, index) => `<button data-day="${date}"><small>DAY ${index + 1}</small>Dec ${date}</button>`).join('')}</nav>
  <div class="filters"><label class="search">${icon('search')}<input id="search" type="search" placeholder="Find a talk, speaker, or topic" aria-label="Search events and speaker bios" /></label><label class="topic-label"><span>Topic</span><select id="topic"><option value="all">All topics</option>${topics.map(name => `<option>${name}</option>`).join('')}</select></label><label class="check"><input id="workshops" type="checkbox" /> Workshops only</label><label class="check"><input id="mixed" type="checkbox" /> Include mixed-language options</label></div>
  <div class="content-grid"><section aria-label="Events"><div class="list-heading"><span id="results" aria-live="polite"></span><div><button id="reset" class="icon-button" title="Restore recommended picks" aria-label="Restore recommended picks">${icon('calendar-days')}</button><button id="export" class="icon-button" title="Download selected events as JSON" aria-label="Download selected events as JSON">${icon('download')}</button></div></div><p id="notice" role="status"></p><div id="events"></div></section>
  <aside><section class="aside-section"><p class="eyebrow">BEFORE YOU GO</p><h3>Workshop watchlist</h3><p>No signup instruction is not a guaranteed seat. Community sessions can change.</p><ul><li><strong>CSS / Haskell</strong><span>Locations TBD. Bring a laptop; recheck the event page.</span></li><li><strong>iOS self-defense</strong><span>No signup instruction found. Aimed at iOS users.</span></li><li><strong>Cardistry</strong><span>English/German listed. Confirm English instruction first.</span></li></ul></section><section class="aside-section"><p class="eyebrow">OFF-SITE / BOOKING REQUIRED</p><h3>Science beyond the halls</h3>${tours.map(tour => `<div class="tour"><a href="${tour.url}" target="_blank" rel="noreferrer">${tour.title} ${icon('arrow-up-right')}</a><span class="sold-out">Fully booked when checked</span><p>${tour.detail}</p></div>`).join('')}<a class="text-link" href="https://tickets.hamburg.ccc.de/hackertours/40c3ht/" target="_blank" rel="noreferrer">Check reopened places ${icon('external-link')}</a></section><section class="aside-section"><p class="eyebrow">LANGUAGE / ACCESS</p><h3>English is enough.</h3><p>Main-stage German talks have announced English interpretation. Community workshops do not automatically have it.</p><a class="text-link" href="https://events.ccc.de/congress/2026/infos/talks/#listen-to-talks-in-your-language" target="_blank" rel="noreferrer">Interpretation details ${icon('external-link')}</a><p>Bring wired headphones for the interpretation stream.</p></section></aside></div>
  </main><footer><span>Independent shortlist / checked Dec 19, 2026</span><span>Not the complete Congress programme. Times and availability can change.</span><a href="https://events.ccc.de/congress/2026/" target="_blank" rel="noreferrer">Congress information ${icon('arrow-up-right')}</a></footer>`;

function render() {
  document.querySelector('#mixed').checked = includeMixed;
  const chosen = events.filter(event => selected.has(event.id));
  const visible = events.filter(event => (day === 'all' || event.day === Number(day)) && (topic === 'all' || event.topics.includes(topic)) && (view === 'all' || selected.has(event.id)) && (!workshopsOnly || event.kind === 'Workshop') && (includeMixed || event.language === 'English') && `${event.title} ${event.summary} ${event.topics.join(' ')} ${event.speakers.map(speaker => `${speaker.name} ${speaker.bio} ${speaker.connection || ''}`).join(' ')}`.toLowerCase().includes(query.toLowerCase()));
  document.querySelector('#saved-count').textContent = selected.size;
  document.querySelector('#results').textContent = `${visible.length} ${visible.length === 1 ? 'event' : 'events'} / ${view === 'mine' ? 'your saved picks' : 'explore'}`;
  document.querySelector('#notice').textContent = notice;
  document.querySelector('#events').innerHTML = visible.length ? visible.map(event => {
    const overlaps = conflicts(event, chosen);
    const overnight = event.end < event.start;
    return `<article class="event ${selected.has(event.id) ? 'saved' : ''}"><div class="event-time"><span>DEC ${event.day}</span><strong>${event.start}</strong><span>${event.end}${overnight ? ' (+1 day)' : ''}</span><span class="room">${escape(event.room)}</span></div><div class="event-body"><div class="event-kicker"><span class="kind ${event.kind.toLowerCase()}">${event.kind}</span><span>${escape(event.language)}</span>${event.recommended ? '<span class="recommended">Recommended</span>' : ''}</div><h3>${escape(event.title)}</h3><p class="summary">${escape(event.summary)}</p><div class="tags">${event.topics.map(name => `<span>${name}</span>`).join('')}</div>${overlaps.length ? `<p class="conflict">${icon('triangle-alert')} Overlaps your pick: ${overlaps.map(other => escape(other.title)).join(', ')}</p>` : ''}<details><summary>${escape(event.speakers.map(speaker => speaker.name).join(' / '))}<span>Speaker bio</span></summary><div class="bios">${event.speakers.map(speaker => `<div><h4>${escape(speaker.name)}</h4><p>${escape(speaker.bio)}</p>${speaker.connection ? `<p class="connection">${escape(speaker.connection)}</p>` : ''}<a href="${speaker.url}" target="_blank" rel="noreferrer">${event.kind === 'Workshop' ? 'Organizer / event source' : 'Official speaker profile'} ${icon('external-link')}</a></div>`).join('')}</div></details>${event.kind === 'Workshop' ? `<div class="registration"><strong>Registration & preparation</strong><p>${escape(event.registration)}</p><p>${escape(event.preparation)}</p></div>` : ''}<a class="event-source" href="${event.url}" target="_blank" rel="noreferrer">Official event ${icon('arrow-up-right')}</a></div><button class="save-button" data-save="${event.id}" aria-label="${selected.has(event.id) ? 'Remove' : 'Save'} ${escape(event.title)}" aria-pressed="${selected.has(event.id)}" title="${selected.has(event.id) ? 'Remove from My Schedule' : 'Save to My Schedule'}">${icon(selected.has(event.id) ? 'bookmark-check' : 'bookmark')}</button></article>`;
  }).join('') : `<div class="empty">${icon('search')}<h3>No events match.</h3><p>Try another day or topic, or explore the full shortlist.</p><button id="clear-filters">Clear filters</button></div>`;
  createIcons({ icons: { Search, Bookmark, BookmarkCheck, Download, ExternalLink, ArrowUpRight, CalendarDays, X, TriangleAlert } });
}

function persist() {
  try { localStorage.setItem('40c3-saved', JSON.stringify([...selected])); notice = ''; }
  catch { notice = 'Browser storage is unavailable. Your picks will last only for this session.'; }
}

const shareButton = document.createElement('button');
shareButton.id = 'share';
shareButton.className = 'icon-button';
shareButton.title = 'Copy favorites link for another device';
shareButton.setAttribute('aria-label', shareButton.title);
shareButton.innerHTML = icon('external-link');
document.querySelector('.list-heading > div').append(shareButton);
const toursSection = document.querySelectorAll('.aside-section')[1];
const toursLink = document.createElement('p');
toursLink.innerHTML = '<a class="text-link" href="https://events.ccc.de/congress/2026/infos/hackertours/" target="_blank" rel="noreferrer">All Hackertours</a> / <a class="text-link" href="https://tickets.hamburg.ccc.de/hackertours/40c3ht/" target="_blank" rel="noreferrer">Book a tour</a>';
toursSection.prepend(toursLink);

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.save) {
    const id = button.dataset.save;
    if (selected.has(id)) selected.delete(id); else selected.add(id);
    persist();
  } else if (button.dataset.day) {
    day = button.dataset.day;
    document.querySelectorAll('[data-day]').forEach(tab => tab.classList.toggle('active', tab.dataset.day === day));
  } else if (button.dataset.view) {
    view = button.dataset.view;
    document.querySelectorAll('[data-view]').forEach(tab => tab.classList.toggle('active', tab.dataset.view === view));
  } else if (button.id === 'reset') {
    selected = new Set(events.filter(event => event.recommended).map(event => event.id));
    persist();
    notice = 'Recommended picks restored.';
  } else if (button.id === 'clear-filters') {
    day = 'all'; topic = 'all'; query = ''; workshopsOnly = false;
    document.querySelector('#search').value = '';
    document.querySelector('#topic').value = 'all';
    document.querySelector('#workshops').checked = false;
    document.querySelectorAll('[data-day]').forEach(tab => tab.classList.toggle('active', tab.dataset.day === 'all'));
  } else if (button.id === 'share') {
    const url = new URL(location.href);
    url.hash = new URLSearchParams({ favorites: [...selected].join(',') }).toString();
    history.replaceState(null, '', url);
    if (navigator.clipboard) navigator.clipboard.writeText(url.href).then(() => { notice = 'Favorites link copied. Open it on another device to import these picks.'; render(); }).catch(() => { notice = 'Copy the address from your browser to transfer these favorites.'; render(); });
    notice = 'Favorites are in this page address. This transfers picks, not automatic remote sync.';
  } else if (button.id === 'export') {
    const blob = new Blob([JSON.stringify({ edition: '40C3', timezone: 'Europe/Berlin', checkedOn: '2026-12-19', events: events.filter(item => selected.has(item.id)) }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = 'my-40c3-schedule.json'; link.click(); URL.revokeObjectURL(url);
    notice = 'Your selected events were exported.';
  } else return;
  render();
});
document.querySelector('#search').addEventListener('input', event => { query = event.target.value; render(); });
document.querySelector('#topic').addEventListener('change', event => { topic = event.target.value; render(); });
document.querySelector('#workshops').addEventListener('change', event => { workshopsOnly = event.target.checked; render(); });
document.querySelector('#mixed').addEventListener('change', event => { includeMixed = event.target.checked; render(); });
render();