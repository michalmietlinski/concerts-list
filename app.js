let allConcerts = [];
let filteredConcerts = [];
let currentView = 'list';
const warsawFormatter = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});
function warsawNow(now = new Date()) {
    const parts = Object.fromEntries(warsawFormatter.formatToParts(now).map(p => [p.type, p.value]));
    return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}
let clock = warsawNow();
let currentDate = parseLocalDate(clock.date);
let activeRange = { from: clock.date, to: '' };
let freeOnly = false;
let newOnly = false;
let picks = null;
let personalBasket = new Set();
let selectedCalendarDate = null;
let selectedGenres = [];
let selectedVenues = [];
let basket = new Set();
let isBasketMode = false;
let allVenues = [];

// Venue code mapping for compact URLs (01-39)
const VENUE_CODES = {
    'Progresja Music Club': '01',
    'Hydrozagadka': '02',
    'Proxima': '03',
    'Chmury': '04',
    'Chłodna 25': '05',
    'Niebo': '06',
    'Klub Odessa': '07',
    'Palladium': '08',
    'Spatif': '09',
    'Klub SPATiF': '09',
    'Stodoła': '10',
    'Torwar': '11',
    'VooDoo Club': '12',
    'Hydrydy': '13',
    'Klub Hybrydy': '13',
    'Lotnisko Bemowo': '14',
    'PGE Narodowy': '15',
    'Tor Służewiec': '16',
    'Bardzo Bardzo': '17',
    'Klub Potok': '18',
    'Plac Defilad': '19',
    'Arena Ursynów': '20',
    'Arena Ursynów (Hala Ursynów)': '20',
    'Hala Ursynów': '20',
    'Bulwary Wiślane': '21',
    'Koneser': '22',
    'Młodsza Siostra': '23',
    'Nowy Świat Muzyki': '24',
    'Park Sowińskiego': '25',
    'Teatr Muzyczny Roma': '26',
    'Studio im. Witolda Lutosławskiego': '27',
    'Coś Torwar 2': '28',
    'Park Szczęśliwicki': '29',
    'Praga Centrum': '30',
    'Prom Kultury Saska Kępa': '31',
    'EXPO XXI': '32',
    'PTAK Expo': '33',
    'Global Expo': '34',
    'Hala Koło': '35',
    'Hala Reduta Banku Polskiego': '36',
    'Pałac Kultury i Nauki': '38',
    'Elektrownia Powiśle': '39',
    'Soho Factory': '40',
    'Kino Iluzjon – Filmoteka Narodowa': '41',
    'Muzeum Historii Żydów Polskich POLIN': '42',
    'LOT Kino Letnie': '43',
    'Scena Relax': '44',
    'Klub Mechanik': '45',
    'Mechanik': '45',
    'Inne (Warszawa)': '46',
    'Pardon, To Tu': '47',
    'Big Book Cafe': '48',
    'Big Book Cafe MDM': '49',
    'Centrum Nauki Kopernik': '50',
    'Fabryka Norblina': '51',
    'Dom Spotkań z Historią': '52',
    'ZODIAK Warszawski Pawilon Architektury': '53',
    'Białołęcki Ośrodek Kultury': '54'
};

// Generate compact concert ID: venueCode-concertId (e.g., "01-3")
// Multi-day occurrences append @YYYY-MM-DD so each day is basketable separately
function getConcertId(concert) {
    const venueCode = concert.datasetCode || getVenueCode(concert.venueName);
    const base = `${venueCode}-${concert.id}`;
    if (concert.multiDay) {
        return `${base}@${concert.date}`;
    }
    return base;
}

function formatLocalDate(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function parseLocalDate(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d);
}

/** Expand concerts with endDate into one occurrence per day (multi-day / ongoing). */
function expandMultiDayConcerts(concerts) {
    const expanded = [];
    for (const concert of concerts) {
        const startStr = concert.date;
        const endStr = concert.endDate;
        // Ongoing exhibitions / visits: one card (still visible under singular filter)
        if (concert.ongoing && endStr) {
            expanded.push({ ...concert, multiDay: false });
            continue;
        }
        if (!endStr || endStr <= startStr) {
            expanded.push({ ...concert, multiDay: false });
            continue;
        }

        const start = parseLocalDate(startStr);
        const end = parseLocalDate(endStr);
        if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
            expanded.push({ ...concert, multiDay: false });
            continue;
        }

        const totalDays = Math.round((end - start) / 86400000) + 1;
        // Hard cap to avoid runaway ranges in bad data
        const maxDays = Math.min(totalDays, 366);
        for (let i = 0; i < maxDays; i++) {
            const day = new Date(start);
            day.setDate(start.getDate() + i);
            expanded.push({
                ...concert,
                date: formatLocalDate(day),
                startDate: startStr,
                endDate: endStr,
                multiDay: true,
                multiDayIndex: i + 1,
                multiDayTotal: maxDays
            });
        }
    }
    return expanded;
}

function formatMultiDayRange(concert) {
    const start = parseLocalDate(concert.startDate || concert.date);
    const end = parseLocalDate(concert.endDate);
    const opts = { month: 'short', day: 'numeric' };
    return `${start.toLocaleDateString(locale, opts)} – ${end.toLocaleDateString(locale, opts)}`;
}

// Get venue code from venue name
function getVenueCode(venueName) {
    // Try exact match first
    if (VENUE_CODES[venueName]) {
        return VENUE_CODES[venueName];
    }
    // Try partial match (for venues with different stage names)
    for (const [name, code] of Object.entries(VENUE_CODES)) {
        if (venueName.includes(name) || name.includes(venueName)) {
            return code;
        }
    }
    // Fallback: use first 2 chars of venue name
    return venueName.toLowerCase().replace(/[^a-z]/g, '').substring(0, 2);
}

function eventType(event) {
    const name = event.name.toLowerCase();
    const genres = (event.genre || []).join(' ').toLowerCase();
    if (/\b(targi|jarmark|kiermasz|bazarek|expo|fair)\b/.test(name)) return 'Fairs & markets';
    if (/zwiedzani|oprowadzani|spacer (z |po |historyczny)|guided tour/.test(name)) return 'Tours & visits';
    if (/warsztat|workshop/.test(name)) return 'Workshops';
    if (/wystaw[ayę]|wernisaż|finisaż|exhibition/.test(name)) return 'Exhibitions';
    if (/spektakl|stand[ -]?up|kabaret|musical|balet|teatr\b/.test(name)) return 'Stage & comedy';
    if (/pokaz film|projekcja|seans|kino plenerowe/.test(name)) return 'Film';
    if (/\b(koncert|concert)\b/.test(name)) return 'Music';
    if (/\bworkshop\b/.test(genres)) return 'Workshops';
    if (/\b(literature|discussion|lecture|conference)\b/.test(genres)) return 'Talks & literature';
    if (/fair|trade show|market|expo|targi/.test(genres)) return 'Fairs & markets';
    if (/visit|sightseeing|guided tour/.test(genres)) return 'Tours & visits';
    if (/theat|comedy|cabaret|stand.up|musical|ballet/.test(genres)) return 'Stage & comedy';
    if (/cinema|film|movie/.test(genres)) return 'Film';
    if (/exhibition|wystawa/.test(genres)) return 'Exhibitions';
    if (/sport|activity|recreation/.test(genres)) return 'Sports & activities';
    if (/concert|music|rock|metal|pop|folk|jazz|punk|classical|rap|electronic|hip.hop|blues|dance|techno|reggae|song|live/.test(genres)) return 'Music';
    return 'Other';
}

function normalizeEvent(row, venue) {
    // Older listings from this feed used 18:00 when the time wasn't supplied.
    const estimated = !row.addedOn && row.organizer === 'calasztuka' && row.time === '18:00';
    const time = !row.ongoing && !estimated && /^([01]?\d|2[0-3]):[0-5]\d$/.test(row.time)
        ? row.time.padStart(5, '0') : '';
    const type = eventType(row);
    const genre = (row.genre || []).filter(g =>
        (!['Live', 'Concert'].includes(g) || type === 'Music') &&
        (g !== 'Exhibition' || type === 'Exhibitions'));
    return {
        ...row, time, type, genre,
        tour: row.tour?.trim().toLowerCase() === row.name.trim().toLowerCase() ? '' : row.tour,
        free: row.free === true || (row.free == null && row.tags?.includes('free')),
        datasetCode: getVenueCode(venue.name),
        venueName: row.venueName || venue.name,
        venueAddress: row.venueAddress || venue.address,
        venueWebsite: venue.website
    };
}

// Generate Google Calendar URL for event
function getGoogleCalendarUrl(concert) {
    const startDate = parseLocalDate(concert.date);
    if (concert.time) {
        const [hours, minutes] = concert.time.split(':');
        startDate.setHours(parseInt(hours), parseInt(minutes), 0);
    }
    const endDate = addLocalDays(startDate, concert.time ? 0 : 1);
    if (concert.time) endDate.setHours(endDate.getHours() + 3);
    
    // Format dates for Google Calendar (YYYYMMDDTHHMMSS)
    const formatGoogleDate = (date) => {
        if (!concert.time) return formatLocalDate(date).replaceAll('-', '');
        return date.getFullYear() + 
               String(date.getMonth() + 1).padStart(2, '0') + 
               String(date.getDate()).padStart(2, '0') + 
               'T' + 
               String(date.getHours()).padStart(2, '0') + 
               String(date.getMinutes()).padStart(2, '0') + 
               String(date.getSeconds()).padStart(2, '0');
    };
    
    const title = concert.name + (concert.tour ? ` - ${concert.tour}` : '');
    const location = [concert.venueName, concert.venueAddress].filter(Boolean).join(', ');
    const details = [
        concert.venue !== concert.venueName ? concert.venue : '',
        admissionInfo(concert),
        concert.supportActs ? `Support: ${concert.supportActs.join(', ')}` : '',
        concert.genre?.length ? `${tr('Genre', 'Gatunek')}: ${concert.genre.map(labelFor).join(', ')}` : '',
        concert.priceFrom ? `${tr('Price from', 'Cena od')}: ${concert.priceFrom}` : '',
        concert.url ? `${tr('More info', 'Szczegóły')}: ${concert.url}` : ''
    ].filter(Boolean).join('\n');
    
    const params = new URLSearchParams({
        action: 'TEMPLATE',
        ctz: 'Europe/Warsaw',
        text: title,
        dates: `${formatGoogleDate(startDate)}/${formatGoogleDate(endDate)}`,
        location: location,
        details: details
    });
    
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

// Initialize the application
async function init() {
    setupLanguage();
    if (!await loadAllConcerts()) return;
    picks = readPicks();
    deserializeFiltersFromURL();
    deserializeBasketFromURL();
    setupEventListeners();
    applyFilters();
    document.documentElement.classList.add('interactive');
    updateClock();
    setInterval(updateClock, 30000);
    document.addEventListener('visibilitychange', updateClock);
}

// The offline HTML build and the browser use the same records and ordering.
function prepareEvents(datasets) {
    const events = datasets.flatMap(({venue, concerts}) =>
        expandMultiDayConcerts(concerts.map(row => normalizeEvent(row, venue))));
    return events.sort((a, b) => a.date.localeCompare(b.date) ||
        (a.time || '99').localeCompare(b.time || '99'));
}

async function loadAllConcerts() {
    try {
        const results = await loadConcertData();
        if (!results.length) throw new Error('No venue data loaded');
        allConcerts = prepareEvents(results);
        allVenues = results.map(data => data.venue);
        populateFilters();
        return true;
    } catch (error) {
        console.error('Error loading concerts:', error);
        if (!document.getElementById('listView').querySelector('article')) showError();
        return false;
    }
}

const venueSearchKeys = new Map();

// Populate filter dropdowns
function populateFilters() {
    // Use all venues, not just those with concerts
    window.allVenueNames = [...new Set([...allVenues.map(v => v.name), ...allConcerts.map(c => c.venueName)])]
        .sort((a, b) => a.localeCompare(b, locale));
    venueSearchKeys.clear();
    for (const venue of allVenues) {
        venueSearchKeys.set(venue.name, venueSearchKey([venue.name, ...(venue.aliases || []), venue.address].join(' ')));
    }
    const byLabel = (a, b) => labelFor(a).localeCompare(labelFor(b), locale);
    window.allGenres = [...new Set(allConcerts.flatMap(c => c.genre || []))].sort(byLabel);
    const types = document.getElementById('typeFilter');
    const selected = types.value;
    types.length = 1;
    for (const type of [...new Set(allConcerts.map(c => c.type))].sort(byLabel)) {
        types.add(new Option(labelFor(type), type));
    }
    types.value = selected;

    updateVenueDropdown();
    updateGenreDropdown();
}

function venueSearchKey(name) {
    return name.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/g, 'l').trim();
}

function matchingVenues(query) {
    const terms = venueSearchKey(query).split(/\s+/);
    return window.allVenueNames.filter(name => {
        if (selectedVenues.includes(name)) return false;
        const key = venueSearchKeys.get(name) || venueSearchKey(name);
        return terms.every(term => key.includes(term));
    });
}

// Only a committed choice changes the filters; the query is temporary.
function updateVenueDropdown() {
    const input = document.getElementById('venueFilter');
    input.placeholder = tr('Find a venue…', 'Szukaj miejsca…');
    input.value = '';
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    document.getElementById('venueMenu').hidden = true;
}

function setupVenuePicker() {
    const input = document.getElementById('venueFilter');
    const menu = document.getElementById('venueMenu');
    const list = document.getElementById('venueOptions');
    let active = -1;

    function highlight(index) {
        const options = list.children;
        if (options[active]) options[active].setAttribute('aria-selected', 'false');
        active = index;
        const option = options[active];
        if (!option) {
            input.removeAttribute('aria-activedescendant');
            return;
        }
        option.setAttribute('aria-selected', 'true');
        input.setAttribute('aria-activedescendant', option.id);
        option.scrollIntoView({ block: 'nearest' });
    }

    function showMatches() {
        const matches = matchingVenues(input.value);
        list.innerHTML = matches.map((name, index) =>
            `<div id="venueOption-${index}" role="option" aria-selected="false">${escapeHtml(name)}</div>`
        ).join('');
        document.getElementById('venueEmpty').hidden = matches.length !== 0;
        menu.hidden = false;
        menu.scrollTop = 0;
        input.setAttribute('aria-expanded', 'true');
        highlight(input.value.trim() && matches.length ? 0 : -1);
    }

    input.addEventListener('focus', showMatches);
    input.addEventListener('click', () => { if (menu.hidden) showMatches(); });
    input.addEventListener('input', showMatches);
    input.addEventListener('blur', updateVenueDropdown);
    input.addEventListener('keydown', event => {
        if (event.isComposing) return;
        if (event.key === 'Escape') {
            event.preventDefault();
            updateVenueDropdown();
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (menu.hidden) showMatches();
            const count = list.children.length;
            if (!count) return;
            if (event.key === 'ArrowDown') highlight((active + 1) % count);
            else highlight(active <= 0 ? count - 1 : active - 1);
        } else if (event.key === 'Enter' && !menu.hidden && active >= 0) {
            event.preventDefault();
            addVenuePill(list.children[active].textContent);
        }
    });

    // Keep focus on the input through a click, without blocking touch scrolling.
    menu.addEventListener('mousedown', event => event.preventDefault());
    list.addEventListener('click', event => {
        const option = event.target.closest('[role="option"]');
        if (option) addVenuePill(option.textContent);
    });
}

// Add venue pill
function addVenuePill(venueName) {
    if (!venueName || selectedVenues.includes(venueName)) return;

    selectedVenues.push(venueName);
    renderVenuePills();
    updateVenueDropdown();
    applyFilters();
    updateClearButton();
}

// Remove venue pill
function removeVenuePill(venueName) {
    selectedVenues = selectedVenues.filter(v => v !== venueName);
    renderVenuePills();
    updateVenueDropdown();
    applyFilters();
    updateClearButton();
}

// Render venue pills
function renderVenuePills() {
    const pillsContainer = document.getElementById('venuePills');
    pillsContainer.innerHTML = selectedVenues.map((venueName, index) => `
        <div class="venue-pill">
            ${escapeHtml(venueName)}
            <button class="venue-pill-remove" onclick="removeVenuePill(selectedVenues[${index}])" title="${tr('Remove','Usuń')} ${escapeHtml(venueName)}">×</button>
        </div>
    `).join('');
}

// Update genre dropdown to show only unselected genres
function updateGenreDropdown() {
    const genreFilter = document.getElementById('genreFilter');
    genreFilter.innerHTML = `<option value="">${tr('+ Add genre…', '+ Dodaj gatunek…')}</option>`;
    
    const availableGenres = window.allGenres.filter(g => !selectedGenres.includes(g));
    availableGenres.forEach(genre => {
        const option = document.createElement('option');
        option.value = genre;
        option.textContent = labelFor(genre);
        genreFilter.appendChild(option);
    });
}

// Add genre pill
function addGenrePill(genre) {
    if (selectedGenres.includes(genre)) return;
    
    selectedGenres.push(genre);
    renderGenrePills();
    updateGenreDropdown();
    applyFilters();
    updateClearButton();
}

// Remove genre pill
function removeGenrePill(genre) {
    selectedGenres = selectedGenres.filter(g => g !== genre);
    renderGenrePills();
    updateGenreDropdown();
    applyFilters();
    updateClearButton();
}

// Render genre pills
function renderGenrePills() {
    const pillsContainer = document.getElementById('genrePills');
    pillsContainer.innerHTML = selectedGenres.map((genre, index) => `
        <div class="genre-pill">
            ${escapeHtml(labelFor(genre))}
            <button class="genre-pill-remove" onclick="removeGenrePill(selectedGenres[${index}])" title="${tr('Remove','Usuń')} ${escapeHtml(labelFor(genre))}">×</button>
        </div>
    `).join('');
}

function readLocal(key) {
    try {
        return JSON.parse(localStorage.getItem(`warsaw-events:${key}`));
    } catch {
        document.getElementById('storageNotice').hidden = false;
        return null;
    }
}

function saveLocal(key, value) {
    try {
        if (value === null) localStorage.removeItem(`warsaw-events:${key}`);
        else localStorage.setItem(`warsaw-events:${key}`, JSON.stringify(value));
    } catch {
        document.getElementById('storageNotice').hidden = false;
    }
}

function readPicks() {
    const saved = readLocal('picks');
    if (!Array.isArray(saved?.venues) || !Array.isArray(saved?.genres)) return null;
    const venues = saved.venues.filter(v => window.allVenueNames.includes(v));
    const genres = saved.genres.filter(g => window.allGenres.includes(g));
    return venues.length || genres.length ? { venues, genres } : null;
}

function usingPicks() {
    const same = (a, b) => a.length === b.length && a.every(value => b.includes(value));
    return !!picks && same(selectedVenues, picks.venues) && same(selectedGenres, picks.genres);
}

function showMoreFilters(show) {
    document.getElementById('moreFiltersSection').style.display = show ? 'block' : 'none';
    const toggle = document.getElementById('moreFiltersToggle');
    toggle.classList.toggle('expanded', show);
    toggle.setAttribute('aria-expanded', show);
}

function updateControls() {
    const date = document.getElementById('dateFilter').value;
    document.querySelectorAll('[data-date-preset]').forEach(btn =>
        btn.setAttribute('aria-pressed', btn.dataset.datePreset === date));
    document.getElementById('freeOnly').setAttribute('aria-pressed', freeOnly);
    document.getElementById('newOnly').setAttribute('aria-pressed', newOnly);
    document.getElementById('myPicks').setAttribute('aria-pressed', usingPicks());
    document.getElementById('savePicks').disabled = usingPicks() || !(selectedVenues.length || selectedGenres.length);
    document.getElementById('forgetPicks').hidden = !picks;
    document.getElementById('picksHint').textContent = picks
        ? `${tr('Saved on this device', 'Zapisano na tym urządzeniu')}: ${[...picks.venues, ...picks.genres.map(labelFor)].join(' · ')}`
        : tr('Choose venues or genres, then save them for one-tap filtering on this device.',
            'Wybierz miejsca lub gatunki i zapisz je na tym urządzeniu. Później wystarczy kliknąć „Ulubione”.');
    const hints = [];
    if (date === 'tonight') hints.push(tr('Starts at 18:00 or later, excluding events already started.', 'Od 18:00, tylko wydarzenia, które jeszcze się nie zaczęły.'));
    if (date === 'this_weekend') hints.push(activeRange.from === activeRange.to ? tr('Sunday only', 'Tylko niedziela') : tr('Saturday & Sunday', 'Sobota i niedziela'));
    if (date === 'custom' && activeRange.to && activeRange.to < activeRange.from) hints.push(tr('Choose an end date on or after today and the start date.', 'Data końcowa nie może być wcześniejsza niż dziś ani niż data początkowa.'));
    if (newOnly) hints.push(tr('Added in the last 7 days. Older listings without an import date are excluded.', 'Dodane w ciągu 7 dni. Pomijamy wpisy bez daty dodania.'));
    if (selectedGenres.length) hints.push(`${tr('Genres','Gatunki')}: ${selectedGenres.map(labelFor).join(', ')}`);
    document.getElementById('filterHint').textContent = hints.join(' · ');
}

function selectDate(value, day = '') {
    document.getElementById('dateFilter').value = value;
    document.getElementById('dateFrom').value = day;
    document.getElementById('dateTo').value = day;
    document.getElementById('customDateRange').style.display = value === 'custom' ? 'flex' : 'none';
    applyFilters();
}

function replaceQuery(params) {
    const url = new URL(window.location.href);
    url.search = params.toString();
    if (url.href === window.location.href) return;
    try {
        window.history.replaceState({}, '', url.href);
    } catch {
        // Some browsers disallow history edits on file:// pages.
    }
}

// Keep a listing's default filters implicit in its path. A cleared preset
// must survive reloads without changing the base directory on file://.
function listingDefaults() {
    return new URLSearchParams(document.body?.dataset.filters);
}

function listingParams(search) {
    const params = new URLSearchParams(search);
    if (!params.has('basket') && !params.has('reset')) {
        for (const [key, value] of listingDefaults()) {
            if (!params.has(key)) params.set(key, value);
        }
    }
    return params;
}

function compactListingParams(params) {
    const defaults = listingDefaults();
    params.delete('reset');
    const matches = !params.has('basket') && [...defaults].every(([key, value]) =>
        params.getAll(key).length === 1 && params.get(key) === value);
    if (matches) {
        for (const key of defaults.keys()) params.delete(key);
    } else if (defaults.size && !params.has('basket')) {
        params.set('reset', '1');
    }
    if (document.body?.dataset.titlePl) {
        const heading = document.getElementById('pageHeading');
        heading.textContent = matches ? heading.dataset[language] : tr('Events', 'Wydarzenia');
        document.title = matches ? tr(document.body.dataset.titleEn, document.body.dataset.titlePl)
            : tr('Warsaw Events', 'Wydarzenia w Warszawie');
    }
}

// Serialize filters to URL
function serializeFiltersToURL() {
    const params = new URLSearchParams(window.location.search);
    
    const searchInput = document.getElementById('searchInput').value;
    const type = document.getElementById('typeFilter').value;
    const statusFilter = document.getElementById('statusFilter').value;
    const dateFilter = document.getElementById('dateFilter').value;
    const dateFrom = document.getElementById('dateFrom').value;
    const dateTo = document.getElementById('dateTo').value;
    const durationFilter = document.getElementById('durationFilter').value;
    
    // Clear filter params but preserve basket
    ['search', 'venue', 'genre', 'status', 'date', 'from', 'to', 'view', 'duration', 'free', 'new', 'type', 'basket'].forEach(key => params.delete(key));
    
    if (searchInput) params.set('search', searchInput);
    selectedVenues.forEach(v => params.append('venue', v));
    selectedGenres.forEach(g => params.append('genre', g));
    if (freeOnly) params.set('free', '1');
    if (newOnly) params.set('new', '1');
    if (type) params.set('type', type);
    if (isBasketMode) params.set('basket', compactBasket());
    if (statusFilter) params.set('status', statusFilter);
    if (dateFilter) params.set('date', dateFilter);
    if (dateFrom) params.set('from', dateFrom);
    if (dateTo) params.set('to', dateTo);
    // singular is the default — omit from URL unless overridden
    if (durationFilter && durationFilter !== (isBasketMode ? 'all' : 'singular')) {
        params.set('duration', durationFilter); // all | multi
    }
    if (currentView !== 'list') params.set('view', currentView);

    compactListingParams(params);
    replaceQuery(params);
}

// Deserialize filters from URL
function deserializeFiltersFromURL() {
    const params = listingParams(window.location.search);
    
    const searchInput = params.get('search');
    // Accept legacy comma lists, but keep commas in actual venue names.
    const values = (key, available) => [...new Set(params.getAll(key).flatMap(v =>
        available.includes(v) ? [v] : v.split(',').map(s => s.trim()).filter(s => available.includes(s))))];
    freeOnly = params.get('free') === '1';
    newOnly = params.get('new') === '1';
    document.getElementById('typeFilter').value = params.get('type') || '';
    const statusFilter = params.get('status');
    const dateFilter = params.get('date');
    const dateFrom = params.get('from');
    const dateTo = params.get('to');
    const durationFilter = params.get('duration');
    const view = params.get('view');
    
    if (searchInput) document.getElementById('searchInput').value = searchInput;
    if (params.has('venue')) {
        selectedVenues = values('venue', window.allVenueNames);
        renderVenuePills();
        updateVenueDropdown();
    }
    if (params.has('genre')) {
        selectedGenres = values('genre', window.allGenres);
        renderGenrePills();
        updateGenreDropdown();
    }
    if (statusFilter) document.getElementById('statusFilter').value = statusFilter;
    // Default is singular; URL can override to all or multi (legacy "" = all)
    if (durationFilter === null) {
        document.getElementById('durationFilter').value = 'singular';
    } else if (durationFilter === '' || durationFilter === 'all') {
        document.getElementById('durationFilter').value = 'all';
    } else {
        document.getElementById('durationFilter').value = durationFilter;
    }
    if (dateFilter) {
        document.getElementById('dateFilter').value = dateFilter;
        if (dateFilter === 'custom') {
            document.getElementById('customDateRange').style.display = 'flex';
        }
    }
    if (dateFilter === 'custom' && dateFrom) document.getElementById('dateFrom').value = dateFrom;
    if (dateFilter === 'custom' && dateTo) document.getElementById('dateTo').value = dateTo;
    if (['list', 'calendar'].includes(view)) {
        currentView = view;
        switchView(view, false); // false = don't call applyFilters again
    }
}

// View all events on a specific date in list view
function viewAllEventsOnDate(dateStr) {
    switchView('list', false);
    selectDate('custom', dateStr);
}

function homeURL(params) {
    const root = document.body?.dataset.root || './';
    const url = new URL(root + (window.location.protocol === 'file:' ? 'index.html' : ''), window.location.href);
    url.search = params.toString();
    return url;
}

// Open events in new tab with date filter
function openInNewTab(dateStr) {
    const params = new URLSearchParams();
    params.set('date', 'custom');
    params.set('from', dateStr);
    params.set('to', dateStr);
    params.set('view', 'list');
    
    window.open(homeURL(params).href, '_blank');
}

// Filter by venue (quick filter from card click) - Show modal
function filterByVenue(venueName) {
    // Find venue data
    const venueData = allVenues.find(v => v.name === venueName);
    
    // Show custom modal
    const modal = document.getElementById('venueFilterModal');
    const modalTitle = document.getElementById('venueModalTitle');
    const filterBtn = document.getElementById('venueModalFilter');
    const newTabBtn = document.getElementById('venueModalNewTab');
    const cancelBtn = document.getElementById('venueModalCancel');
    
    modalTitle.textContent = venueName;
    
    // Populate venue details
    document.getElementById('venueDetails').style.display = venueData ? '' : 'none';
    if (venueData) {
        document.getElementById('venueAddress').textContent = venueData.address || tr('N/A', 'Brak danych');
        
        const websiteLink = document.getElementById('venueWebsite');
        if (venueData.website) {
            websiteLink.href = venueData.website;
            websiteLink.textContent = venueData.website.replace(/^https?:\/\//, '');
            websiteLink.style.display = 'inline';
        } else {
            websiteLink.style.display = 'none';
        }
        
        const coordLink = document.getElementById('venueCoordinates');
        const {latitude: lat, longitude: lon} = venueData.coordinates || {};
        const hasCoordinates = Number.isFinite(lat) && Number.isFinite(lon);
        coordLink.parentElement.style.display = hasCoordinates ? '' : 'none';
        if (hasCoordinates) {
            coordLink.href = `https://www.google.com/maps?q=${lat},${lon}`;
            coordLink.textContent = `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
        }
    }
    
    modal.style.display = 'flex';
    
    // Remove any existing event listeners
    const newFilterBtn = filterBtn.cloneNode(true);
    const newNewTabBtn = newTabBtn.cloneNode(true);
    const newCancelBtn = cancelBtn.cloneNode(true);
    filterBtn.parentNode.replaceChild(newFilterBtn, filterBtn);
    newTabBtn.parentNode.replaceChild(newNewTabBtn, newTabBtn);
    cancelBtn.parentNode.replaceChild(newCancelBtn, cancelBtn);
    
    // Filter in current window — add venue to multi-select (like genres)
    newFilterBtn.addEventListener('click', () => {
        modal.style.display = 'none';
        addVenuePill(venueName);

        // Switch to list view and apply filters
        if (currentView !== 'list') {
            switchView('list');
        }

        // Scroll to top
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    
    // Open in new tab
    newNewTabBtn.addEventListener('click', () => {
        modal.style.display = 'none';
        const params = new URLSearchParams();
        params.set('venue', venueName);
        params.set('view', 'list');
        window.open(homeURL(params).href, '_blank');
    });
    
    // Cancel
    newCancelBtn.addEventListener('click', () => {
        modal.style.display = 'none';
    });
    
    // Close on background click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.style.display = 'none';
        }
    });
}

// Filter by genre (quick filter from card click) - Show modal
function filterByGenre(genre) {
    // Show custom modal
    const modal = document.getElementById('genreFilterModal');
    const modalTitle = document.getElementById('genreModalTitle');
    const addBtn = document.getElementById('genreModalAdd');
    const newTabBtn = document.getElementById('genreModalNewTab');
    const cancelBtn = document.getElementById('genreModalCancel');
    
    modalTitle.textContent = tr(`Filter by ${genre}?`, `Filtrować według gatunku „${labelFor(genre)}”?`);
    modal.style.display = 'flex';
    
    // Remove any existing event listeners
    const newAddBtn = addBtn.cloneNode(true);
    const newNewTabBtn = newTabBtn.cloneNode(true);
    const newCancelBtn = cancelBtn.cloneNode(true);
    addBtn.parentNode.replaceChild(newAddBtn, addBtn);
    newTabBtn.parentNode.replaceChild(newNewTabBtn, newTabBtn);
    cancelBtn.parentNode.replaceChild(newCancelBtn, cancelBtn);
    
    // Add to current filters
    newAddBtn.addEventListener('click', () => {
        modal.style.display = 'none';
        
        // Show more filters section if hidden
        showMoreFilters(true);
        
        // Add genre
        addGenrePill(genre);
        
        // Switch to list view
        if (currentView !== 'list') {
            switchView('list');
        }
        
        // Scroll to top
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    
    // Open in new tab
    newNewTabBtn.addEventListener('click', () => {
        modal.style.display = 'none';
        const params = new URLSearchParams();
        params.set('genre', genre);
        params.set('view', 'list');
        window.open(homeURL(params).href, '_blank');
    });
    
    // Cancel
    newCancelBtn.addEventListener('click', () => {
        modal.style.display = 'none';
    });
    
    // Close on background click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.style.display = 'none';
        }
    });
}

// Filter by date (quick filter from card click)
function filterByDate(dateStr) {
    const date = parseLocalDate(dateStr);
    const formattedDate = date.toLocaleDateString(locale, { month: 'long', day: 'numeric', year: 'numeric' });
    
    // Show custom modal
    const modal = document.getElementById('dateFilterModal');
    const modalTitle = document.getElementById('dateModalTitle');
    const filterBtn = document.getElementById('dateModalFilter');
    const newTabBtn = document.getElementById('dateModalNewTab');
    const cancelBtn = document.getElementById('dateModalCancel');
    
    modalTitle.textContent = tr(`Show events for ${formattedDate}?`, `Pokazać wydarzenia na ${formattedDate}?`);
    modal.style.display = 'flex';
    
    // Remove any existing event listeners
    const newFilterBtn = filterBtn.cloneNode(true);
    const newNewTabBtn = newTabBtn.cloneNode(true);
    const newCancelBtn = cancelBtn.cloneNode(true);
    filterBtn.parentNode.replaceChild(newFilterBtn, filterBtn);
    newTabBtn.parentNode.replaceChild(newNewTabBtn, newTabBtn);
    cancelBtn.parentNode.replaceChild(newCancelBtn, cancelBtn);
    
    // Filter in current window
    newFilterBtn.addEventListener('click', () => {
        modal.style.display = 'none';
        
        viewAllEventsOnDate(dateStr);
        
        // Scroll to top
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    
    // Open in new tab
    newNewTabBtn.addEventListener('click', () => {
        modal.style.display = 'none';
        openInNewTab(dateStr);
    });
    
    // Cancel
    newCancelBtn.addEventListener('click', () => {
        modal.style.display = 'none';
    });
    
    // Close on background click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.style.display = 'none';
        }
    });
}

// Setup event listeners
function setupEventListeners() {
    document.getElementById('searchInput').addEventListener('input', applyFilters);
    document.querySelectorAll('[data-date-preset]').forEach(btn => btn.addEventListener('click', () => {
        const preset = btn.dataset.datePreset;
        selectDate(document.getElementById('dateFilter').value === preset ? '' : preset);
    }));
    document.getElementById('freeOnly').addEventListener('click', () => {
        freeOnly = !freeOnly;
        applyFilters();
    });
    document.getElementById('newOnly').addEventListener('click', () => {
        newOnly = !newOnly;
        applyFilters();
    });
    document.getElementById('savePicks').addEventListener('click', () => {
        picks = { venues: [...selectedVenues], genres: [...selectedGenres] };
        saveLocal('picks', picks);
        updateControls();
    });
    document.getElementById('forgetPicks').addEventListener('click', () => {
        picks = null;
        saveLocal('picks', null);
        updateControls();
    });
    document.getElementById('myPicks').addEventListener('click', () => {
        if (!picks) {
            showMoreFilters(true);
            document.getElementById('venueFilter').focus();
            return;
        }
        const clear = usingPicks();
        selectedVenues = clear ? [] : [...picks.venues];
        selectedGenres = clear ? [] : [...picks.genres];
        updateVenueDropdown();
        updateGenreDropdown();
        renderVenuePills();
        renderGenrePills();
        applyFilters();
    });
    setupVenuePicker();
    document.getElementById('genreFilter').addEventListener('change', (e) => {
        const selected = e.target.value;
        if (selected) {
            addGenrePill(selected);
            e.target.value = ''; // Reset to placeholder
        }
    });
    for (const id of ['statusFilter', 'durationFilter', 'typeFilter', 'dateFrom', 'dateTo']) {
        document.getElementById(id).addEventListener('change', applyFilters);
    }
    document.getElementById('dateFilter').addEventListener('change', e => selectDate(e.target.value));

    // More filters toggle
    document.getElementById('moreFiltersToggle').addEventListener('click', () => {
        showMoreFilters(document.getElementById('moreFiltersSection').style.display === 'none');
    });

    // Clear filters button
    document.getElementById('clearFiltersBtn').addEventListener('click', clearAllFilters);

    document.getElementById('listViewBtn').addEventListener('click', () => switchView('list'));
    document.getElementById('calendarViewBtn').addEventListener('click', () => switchView('calendar'));

    document.getElementById('prevMonth').addEventListener('click', () => changeMonth(-1));
    document.getElementById('nextMonth').addEventListener('click', () => changeMonth(1));
    
    // Basket event listeners
    document.querySelector('.basket-header').addEventListener('click', toggleBasketPanel);
    document.getElementById('shareBasketBtn').addEventListener('click', shareBasket);
    document.getElementById('printBasketBtn').addEventListener('click', openPrintPlan);
    document.getElementById('clearBasketBtn').addEventListener('click', clearBasket);
    document.getElementById('exitBasketMode').addEventListener('click', exitBasketMode);

    document.addEventListener('click', (e) => {
        if (!e.target.closest('.event-actions')) {
            closeAllEventActionsMenus();
        }
    });
}

// Update clear button visibility
function updateClearButton() {
    const searchInput = document.getElementById('searchInput').value;
    const hasVenueFilter = selectedVenues.length > 0;
    const hasGenreFilter = selectedGenres.length > 0;
    const statusFilter = document.getElementById('statusFilter').value;
    const dateFilter = document.getElementById('dateFilter').value;
    const dateFrom = document.getElementById('dateFrom').value;
    const dateTo = document.getElementById('dateTo').value;
    const durationFilter = document.getElementById('durationFilter').value;
    // "singular" is the default — don't treat it as an active filter
    const hasDurationOverride = durationFilter && durationFilter !== (isBasketMode ? 'all' : 'singular');
    
    const hasActiveFilters = freeOnly || newOnly || document.getElementById('typeFilter').value ||
        searchInput || hasVenueFilter || hasGenreFilter || statusFilter || dateFilter || dateFrom || dateTo || hasDurationOverride;
    
    const clearBtn = document.getElementById('clearFiltersBtn');
    clearBtn.style.display = hasActiveFilters ? 'block' : 'none';
}

// Clear all filters
function clearAllFilters() {
    freeOnly = false;
    newOnly = false;
    document.getElementById('typeFilter').value = '';
    document.getElementById('searchInput').value = '';
    selectedVenues = [];
    renderVenuePills();
    updateVenueDropdown();
    selectedGenres = [];
    renderGenrePills();
    updateGenreDropdown();
    document.getElementById('statusFilter').value = '';
    document.getElementById('durationFilter').value = isBasketMode ? 'all' : 'singular';
    selectDate('');
}

// Shared by the static generator and the live filter controls.
function matchesListing(concert, {range, free, type, venues, duration}) {
    if (!overlaps(concert, range)) return false;
    if (free && !concert.free) return false;
    if (type && concert.type !== type) return false;
    if (venues.length && !venues.includes(concert.venueName)) return false;
    return !duration || duration === 'all' ||
        (duration === 'singular' && !concert.multiDay) ||
        (duration === 'multi' && concert.multiDay);
}

// Apply all filters
function applyFilters() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const statusFilter = document.getElementById('statusFilter').value;
    const dateFilter = document.getElementById('dateFilter').value;
    const durationFilter = document.getElementById('durationFilter').value;
    const typeFilter = document.getElementById('typeFilter').value;
    const range = dateRange(dateFilter, clock.date);
    if (range.from !== activeRange.from || range.to !== activeRange.to) {
        currentDate = parseLocalDate(range.from);
        selectedCalendarDate = range.from === range.to ? currentDate : null;
    }
    activeRange = range;
    const listing = {range, free: freeOnly, type: typeFilter, venues: selectedVenues, duration: durationFilter};
    const recent = formatLocalDate(addLocalDays(parseLocalDate(clock.date), -6));
    const isNew = event => event.addedOn >= recent && event.addedOn <= clock.date;
    document.getElementById('newOnly').hidden = !newOnly &&
        !allConcerts.some(c => isNew(c) && overlaps(c, { from: clock.date }));
    filteredConcerts = allConcerts.filter(concert => {
        if (!matchesListing(concert, listing)) return false;
        if (dateFilter === 'tonight' && (!concert.time || concert.time < '18:00' ||
            concert.time < clock.time || concert.status === 'cancelled')) return false;
        if (newOnly && !isNew(concert)) return false;
        
        // Basket mode: only show selected concerts
        if (isBasketMode) {
            const concertId = getConcertId(concert);
            if (!basket.has(concertId)) {
                return false;
            }
        }
        
        // Search filter
        const searchMatch = !searchTerm || 
            concert.name.toLowerCase().includes(searchTerm) ||
            concert.type.toLowerCase().includes(searchTerm) ||
            labelFor(concert.type).toLowerCase().includes(searchTerm) ||
            concert.tour?.toLowerCase().includes(searchTerm) ||
            concert.genre.some(g => g.toLowerCase().includes(searchTerm) || labelFor(g).toLowerCase().includes(searchTerm)) ||
            concert.venueName.toLowerCase().includes(searchTerm) ||
            (concert.venue && concert.venue.toLowerCase().includes(searchTerm)) ||
            (concert.supportActs && concert.supportActs.some(a => a.toLowerCase().includes(searchTerm)));

        // Genre filter (match if concert has ANY of the selected genres)
        const genreMatch = selectedGenres.length === 0 ||
            (concert.genre && concert.genre.some(g => selectedGenres.includes(g)));

        // Status filter
        const statusMatch = !statusFilter || concert.status === statusFilter;

        return searchMatch && genreMatch && statusMatch;
    });

    updateControls();
    updateClearButton();
    updateResultsCount();
    updateBasketModeUI();
    serializeFiltersToURL();
    
    if (currentView === 'list') {
        renderConcertsList();
    } else if (currentView === 'calendar') {
        renderCalendar();
    }
}

// Date range helpers
function startOfLocalDay(date = new Date()) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
}

function addLocalDays(date, days) {
    const d = new Date(date);
    d.setDate(d.getDate() + days);
    return d;
}

/** Saturday–Sunday of the current/upcoming weekend. On Sunday: today only. */
function getThisWeekendRange(today = startOfLocalDay()) {
    const day = today.getDay(); // 0 Sun … 6 Sat
    if (day === 0) {
        return { from: today, to: today };
    }
    if (day === 6) {
        return { from: today, to: addLocalDays(today, 1) };
    }
    const saturday = addLocalDays(today, 6 - day);
    return { from: saturday, to: addLocalDays(saturday, 1) };
}

/** Saturday–Sunday after this weekend. */
function getNextWeekendRange(today = startOfLocalDay()) {
    const day = today.getDay();
    let thisSaturday;
    if (day === 0) {
        thisSaturday = addLocalDays(today, -1);
    } else if (day === 6) {
        thisSaturday = today;
    } else {
        thisSaturday = addLocalDays(today, 6 - day);
    }
    const nextSaturday = addLocalDays(thisSaturday, 7);
    return { from: nextSaturday, to: addLocalDays(nextSaturday, 1) };
}

/** Monday–Sunday of the next calendar week. */
function getNextWeekRange(today = startOfLocalDay()) {
    const day = today.getDay();
    const daysSinceMonday = day === 0 ? 6 : day - 1;
    const thisMonday = addLocalDays(today, -daysSinceMonday);
    const nextMonday = addLocalDays(thisMonday, 7);
    return { from: nextMonday, to: addLocalDays(nextMonday, 6) };
}

// Dates in the feeds are Warsaw calendar days, not UTC instants.
function dateRange(filter, todayStr) {
    const today = parseLocalDate(todayStr);
    let from = today, to = null;
    switch (filter) {
        case 'tonight':
        case 'today': to = today; break;
        case 'tomorrow': from = to = addLocalDays(today, 1); break;
        case 'this_weekend': ({ from, to } = getThisWeekendRange(today)); break;
        case 'next_weekend': ({ from, to } = getNextWeekendRange(today)); break;
        case 'this_week': to = addLocalDays(getNextWeekRange(today).from, -1); break;
        case 'next_week': ({ from, to } = getNextWeekRange(today)); break;
        case 'this_month': to = new Date(today.getFullYear(), today.getMonth() + 1, 0); break;
        case 'next_month':
            from = new Date(today.getFullYear(), today.getMonth() + 1, 1);
            to = new Date(today.getFullYear(), today.getMonth() + 2, 0);
            break;
        case 'custom': {
            const dateFrom = document.getElementById('dateFrom').value;
            return { from: dateFrom > todayStr ? dateFrom : todayStr, to: document.getElementById('dateTo').value };
        }
    }
    return { from: formatLocalDate(from), to: to ? formatLocalDate(to) : '' };
}

function overlaps(event, { from, to }) {
    const lastDay = event.ongoing && event.endDate ? event.endDate : event.date;
    if (lastDay < from || (to && (from > to || event.date > to))) return false;
    if (!event.ongoing) return true;
    const day = displayDay(event, from);
    return day <= lastDay && (!to || day <= to);
}

function displayDay(event, from = activeRange.from) {
    if (!event.ongoing) return event.date;
    let day = event.date < from ? from : event.date;
    // An exhibition may span days when the venue is closed.
    while (day <= event.endDate && (event.closedWeekdays?.includes(parseLocalDate(day).getDay()) ||
        event.closedRanges?.some(([start, end]) => day >= start && day <= end))) {
        day = formatLocalDate(addLocalDays(parseLocalDate(day), 1));
    }
    return day;
}

// Update results count
function updateResultsCount() {
    const count = filteredConcerts.length;
    const free = filteredConcerts.filter(c => c.free).length;
    document.getElementById('resultsCount').textContent =
        eventCount(count) + (free && !freeOnly ? tr(` · ${free} free`, ` · bezpłatne: ${free}`) : '');
}

// Switch between list and calendar view
function switchView(view, shouldRender = true) {
    if (view !== 'calendar') view = 'list';
    currentView = view;
    
    const listViewBtn = document.getElementById('listViewBtn');
    const calendarViewBtn = document.getElementById('calendarViewBtn');
    const listView = document.getElementById('listView');
    const calendarView = document.getElementById('calendarView');

    // Remove active class from all buttons
    listViewBtn.classList.remove('active');
    calendarViewBtn.classList.remove('active');
    
    // Hide all views
    listView.style.display = 'none';
    calendarView.style.display = 'none';

    if (view === 'list') {
        listViewBtn.classList.add('active');
        listView.style.display = 'grid';
        if (shouldRender) {
            renderConcertsList();
            serializeFiltersToURL();
        }
    } else if (view === 'calendar') {
        calendarViewBtn.classList.add('active');
        calendarView.style.display = 'block';
        if (shouldRender) {
            renderCalendar();
            serializeFiltersToURL();
        }
    }
}

// Compact, linked entries for the HTML build and the not-yet-expanded list.
function compactCard(event) {
    const name = escapeHtml(event.name);
    const link = /^https?:\/\//i.test(event.url) ? `<a href="${escapeHtml(event.url)}">${name}</a>` : name;
    const date = event.ongoing ? event.endDate : event.date;
    const info = [
        `${event.ongoing ? tr('Until ', 'Do ') : ''}<time datetime="${date}">${date}</time>`,
        !event.ongoing && concertTime(event),
        escapeHtml(event.venue || event.venueName),
        event.free ? tr('Free', 'Wstęp wolny') : escapeHtml(event.priceFrom),
        escapeHtml(admissionInfo(event)),
        event.status === 'cancelled' && tr('Cancelled', 'Odwołane'),
        event.status === 'sold_out' && tr('Sold out', 'Wyprzedane')
    ].filter(Boolean).join(' · ');
    return `<article class="concert-card${event.free ? ' free-entry' : ''}" data-id="${escapeHtml(getConcertId(event))}"><h3>${link}</h3><p>${info}</p></article>`;
}

// Render concerts list
function renderConcertsList(limit = 60) {
    const container = document.getElementById('listView');
    
    if (filteredConcerts.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <h3>${tr('No matching events','Brak pasujących wydarzeń')}</h3>
                <p>${isBasketMode && !basket.size ? tr('The shared events have ended or are no longer listed.', 'Udostępnione wydarzenia już się zakończyły lub nie ma ich na liście.') : tr('Try another date or clear your filters.', 'Wybierz inną datę lub wyczyść filtry.')}</p>
            </div>
        `;
        return;
    }

    const ongoing = filteredConcerts.filter(c => c.ongoing).sort((a, b) => a.endDate.localeCompare(b.endDate));
    const scheduled = filteredConcerts.filter(c => !c.ongoing);
    const expand = !scheduled.length || ongoing.length <= 3 || container.querySelector('.ongoing-group[open]');
    let html = ongoing.length ? `
        <details class="ongoing-group" ${expand ? 'open' : ''}>
            <summary>${tr('Ongoing events', 'Wydarzenia trwające')} (${ongoing.length}) · ${tr('Check opening hours', 'Sprawdź godziny otwarcia')}</summary>
            ${ongoing.map(event => createConcertCard(event)).join('')}
        </details>` : '';
    let lastDay;
    for (const event of scheduled.slice(0, limit)) {
        if (event.date !== lastDay) {
            const label = parseLocalDate(event.date).toLocaleDateString(locale, {
                weekday: 'long', month: 'short', day: 'numeric'
            });
            html += `<h2 class="day-heading">${event.date === clock.date ? tr('Today · ', 'Dziś · ') : ''}${label}</h2>`;
            lastDay = event.date;
        }
        html += createConcertCard(event);
    }
    if (scheduled.length > limit) {
        // Keep every result in the DOM even before the visitor requests more interactive cards.
        html += `<details class="more-events" ontoggle="if (this.open) renderConcertsList(${limit + 60})">
            <summary class="load-more">${tr('Show more', 'Pokaż więcej')} · ${tr('Remaining', 'Pozostało')}: ${scheduled.length - limit}</summary>
            ${scheduled.slice(limit).map(compactCard).join('')}
        </details>`;
    }
    container.innerHTML = html;
}

function admissionInfo(concert) {
    return [
        concert.registrationRequired && tr('Registration required', 'Obowiązują zapisy'),
        concert.passRequired && tr('Entry pass required', 'Wymagana wejściówka'),
        concert.minAge && `${concert.minAge}+`
    ].filter(Boolean).join(' · ');
}

// Create concert card HTML
function createConcertCard(concert, dayToShow = displayDay(concert)) {
    const date = parseLocalDate(dayToShow);
    const day = date.getDate();
    const month = date.toLocaleDateString(locale, { month: 'short' });
    const year = date.getFullYear();
    
    const genres = concert.genre ? 
        concert.genre.map(g => `<button class="genre-tag clickable" data-genre="${escapeHtml(g)}" onclick="filterByGenre(this.dataset.genre)">${escapeHtml(labelFor(g))}</button>`).join(' ') : '';
    
    const supportActs = concert.supportActs ? 
        `<div class="concert-subtitle">${tr('with', 'oraz')} ${escapeHtml(concert.supportActs.join(', '))}</div>` : '';
    
    const tour = concert.tour ? 
        `<div class="concert-subtitle">${escapeHtml(concert.tour)}</div>` : '';
    
    const price = concert.priceFrom && !concert.free ?
        `<div class="concert-price">${tr('from','od')} ${escapeHtml(concert.priceFrom)}</div>` : '';

    const cardClass = [
        concert.status === 'cancelled' ? 'concert-card cancelled' :
        concert.status === 'sold_out' ? 'concert-card sold-out' : 'concert-card',
        concert.multiDay ? 'multi-day' : ''
    ].filter(Boolean).join(' ');

    const venueDisplay = concert.venue || concert.venueName;
    const admission = admissionInfo(concert);
    const venueFilter = concert.venueName; // Use venueName for filtering to match dropdown
    const dateStr = dayToShow;
    
    // Get concert ID and check if it's in basket
    const concertId = getConcertId(concert);
    const isInBasket = basket.has(concertId);

    const multiDayBadge = concert.multiDay
        ? `<span class="multi-day-badge" title="${formatMultiDayRange(concert)}">${tr('Multi-day', 'Wielodniowe')} · ${concert.multiDayIndex}/${concert.multiDayTotal}</span>`
        : '';
    const freeBadge = concert.free
        ? `<span class="free-badge">${tr('Free','Wstęp wolny')}</span>`
        : '';
    const untilBadge = concert.ongoing && concert.endDate
        ? `<span class="until-badge">${tr('Until','Do')} ${parseLocalDate(concert.endDate).toLocaleDateString(locale)}</span>`
        : '';

    return `
        <div class="${cardClass}${concert.free ? ' free-entry' : ''}${concert.ongoing ? ' ongoing-entry' : ''}" data-id="${escapeHtml(concertId)}">
            <div class="concert-header">
                <div class="concert-left">
                    <button class="concert-date clickable" onclick="filterByDate('${dateStr}')" title="${tr('Filter by','Filtruj według daty')} ${dateStr}">
                        <span class="day">${day}</span>
                        <span class="month">${month}</span>
                        <span class="year">${year}</span>
                    </button>
                    <div class="concert-title">
                        <div class="type-label">${labelFor(concert.type)}</div>
                        <h3>${escapeHtml(concert.name)}${freeBadge}${untilBadge}${multiDayBadge}</h3>
                        ${tour}
                        ${supportActs}
                        ${admission ? `<div class="concert-subtitle">${escapeHtml(admission)}</div>` : ''}
                        <div class="concert-info-line">
                            <strong>${concertTime(concert)}</strong> ·
                            <button class="venue-link clickable" data-venue="${escapeHtml(venueFilter)}"
                                onclick="filterByVenue(this.dataset.venue)">${escapeHtml(venueDisplay)}</button>
                        </div>
                    </div>
                </div>
                
                <div class="concert-right">
                    <div class="concert-actions">
                        <div class="event-actions">
                            <button type="button" class="event-actions-btn" onclick="toggleEventActionsMenu(event, this)" aria-expanded="false">
                                ${tr('Actions','Opcje')}
                                <span class="event-actions-caret">▾</span>
                            </button>
                            <div class="event-actions-menu" hidden>
                                <button type="button"
                                    class="event-action-item basket-action ${isInBasket ? 'in-basket' : ''}"
                                    data-concert-id="${concertId}"
                                    onclick="toggleBasketFromAction(event, '${concertId}')">
                                    ${basketActionLabel(isInBasket)}
                                </button>
                                <a href="${getGoogleCalendarUrl({ ...concert, date: dateStr })}" target="_blank" rel="noopener noreferrer"
                                   class="event-action-item"
                                   onclick="event.stopPropagation()">
                                    📅 ${tr('Add to Calendar','Dodaj do kalendarza')}
                                </a>
                            </div>
                        </div>
                        ${concert.url ? `<a href="${escapeHtml(concert.url)}" target="_blank" rel="noopener noreferrer" class="concert-link">${tr('View details','Szczegóły')}</a>` : ''}
                    </div>
                    ${price ? `<div class="concert-price-inline">${price}</div>` : ''}
                    ${genres ? `<div class="concert-genres">${genres}</div>` : ''}
                </div>
            </div>
        </div>
    `;
}

function concertTime(concert) {
    return concert.ongoing ? tr('Check hours', 'Sprawdź godziny') : concert.time || tr('Time TBA', 'Godzina nieznana');
}

function basketActionLabel(selected) {
    return selected ? tr('✓ In basket', '✓ W koszyku') : tr('🎫 Add to basket', '🎫 Dodaj do koszyka');
}

function toggleEventActionsMenu(event, button) {
    event.stopPropagation();
    const menu = button.parentElement.querySelector('.event-actions-menu');
    const card = button.closest('.concert-card');
    const wasOpen = !menu.hidden;

    closeAllEventActionsMenus();

    if (!wasOpen) {
        menu.hidden = false;
        button.setAttribute('aria-expanded', 'true');
        button.classList.add('open');
        if (card) card.classList.add('actions-open');
    }
}

function closeAllEventActionsMenus() {
    document.querySelectorAll('.event-actions-menu').forEach(menu => {
        menu.hidden = true;
    });
    document.querySelectorAll('.event-actions-btn').forEach(btn => {
        btn.setAttribute('aria-expanded', 'false');
        btn.classList.remove('open');
    });
    document.querySelectorAll('.concert-card.actions-open').forEach(card => {
        card.classList.remove('actions-open');
    });
}

function syncBasketActionButtons(concertId = null) {
    const selector = concertId
        ? `.basket-action[data-concert-id="${concertId}"]`
        : '.basket-action';

    document.querySelectorAll(selector).forEach(btn => {
        const id = btn.getAttribute('data-concert-id');
        const inBasket = basket.has(id);
        btn.classList.toggle('in-basket', inBasket);
        btn.textContent = basketActionLabel(inBasket);
    });

}

function toggleBasketFromAction(event, concertId) {
    event.stopPropagation();
    toggleBasket(concertId, !basket.has(concertId));
}

// Basket Management Functions
function toggleBasket(concertId, isChecked) {
    if (isChecked) {
        basket.add(concertId);
    } else {
        basket.delete(concertId);
    }
    syncBasketActionButtons(concertId);
    updateBasketUI();
    saveBasket();
}

function updateBasketUI() {
    const basketCount = document.getElementById('basketCount');
    const basketItems = document.getElementById('basketItems');
    const basketPanel = document.getElementById('basketPanel');
    
    basketCount.textContent = basket.size;
    document.getElementById('basketTitle').textContent = isBasketMode ? tr('Shared basket','Udostępniony koszyk') : tr('My basket','Mój koszyk');
    
    // Show/hide panel based on basket size
    if (basket.size > 0) {
        basketPanel.style.display = 'block';
    } else {
        basketPanel.style.display = 'none';
    }
    
    // Render basket items
    if (basket.size === 0) {
        basketItems.innerHTML = '';
        return;
    }
    
    const basketConcerts = getBasketConcertsSorted();
    basketItems.innerHTML = basketConcerts.map(concert => {
        const concertId = getConcertId(concert);
        const date = parseLocalDate(concert.ongoing ? concert.endDate : concert.date);
        const formattedDate = date.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
        return `
            <div class="basket-item">
                <div class="basket-item-info">
                    <div class="basket-item-name">${escapeHtml(concert.name)}</div>
                    <div class="basket-item-details">${concert.ongoing ? tr('Until ', 'Do ') : ''}${formattedDate} · ${escapeHtml(concert.venue || concert.venueName)}</div>
                </div>
                <button class="basket-item-remove" onclick="removeFromBasket('${concertId}')" title="${tr('Remove','Usuń')}">×</button>
            </div>
        `;
    }).join('');
}

function removeFromBasket(concertId) {
    toggleBasket(concertId, false);
}

function clearBasket() {
    basket.clear();
    syncBasketActionButtons();
    updateBasketUI();
    saveBasket();
}

function saveBasket() {
    if (isBasketMode) applyFilters();
    else saveLocal('basket', [...basket]);
}

function compactBasket() {
    const byVenue = new Map();
    for (const id of basket) {
        const dash = id.indexOf('-');
        const code = id.slice(0, dash);
        if (!byVenue.has(code)) byVenue.set(code, []);
        byVenue.get(code).push(id.slice(dash + 1));
    }
    return [...byVenue].map(([code, ids]) => `${code}-${ids.join(',')}`).join('|');
}

function availableBasket(ids) {
    const requested = new Set(Array.isArray(ids) ? ids : []);
    const result = new Set();
    const available = allConcerts.filter(event => overlaps(event, { from: clock.date }));
    const currentIds = new Set(available.map(getConcertId));
    for (const event of available) {
        const id = getConcertId(event);
        if (requested.has(id)) result.add(id);
        // Old mixed-venue links sometimes used a code belonging to another dataset.
        if (event.datasetCode === '46') {
            const legacy = getConcertId({ ...event, datasetCode: null });
            if (!currentIds.has(legacy) && requested.has(legacy)) result.add(id);
        }
    }
    return result;
}

function deserializeBasketFromURL() {
    const params = new URLSearchParams(window.location.search);
    const basketParam = params.get('basket');
    personalBasket = availableBasket(readLocal('basket'));
    basket = personalBasket;
    if (params.has('basket')) {
        const shared = [];
        // Parse compact format: 01-3,5,9|02-7,8
        basketParam.split('|').forEach(venueGroup => {
            const dashIdx = venueGroup.indexOf('-');
            if (dashIdx === -1) return;
            const venueCode = venueGroup.slice(0, dashIdx);
            const idsStr = venueGroup.slice(dashIdx + 1);
            if (idsStr) {
                idsStr.split(',').forEach(concertId => {
                    shared.push(`${venueCode}-${concertId}`);
                });
            }
        });
        
        basket = availableBasket(shared);
        isBasketMode = true;
        if (!params.has('duration')) document.getElementById('durationFilter').value = 'all';
    }
    
    updateBasketUI();
}

async function shareBasket() {
    const url = homeURL(new URLSearchParams({ basket: compactBasket() }));
    try {
        await navigator.clipboard.writeText(url.href);
        const btn = document.getElementById('shareBasketBtn');
        const label = btn.lastElementChild;
        label.textContent = tr('Copied!', 'Skopiowano!');
        setTimeout(() => {
            label.textContent = label.dataset[language];
        }, 2000);
    } catch {
        window.prompt(tr('Copy this basket link:', 'Skopiuj link do koszyka:'), url.href);
    }
}

function escapeHtml(text) {
    return String(text ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function getBasketConcertsSorted() {
    return allConcerts
        .filter(c => basket.has(getConcertId(c)))
        .map(c => c.ongoing ? { ...c, date: displayDay(c, clock.date) } : c)
        .sort((a, b) => {
            const byDate = new Date(a.date) - new Date(b.date);
            if (byDate !== 0) return byDate;
            return String(a.time || '').localeCompare(String(b.time || ''));
        });
}

function openPrintPlan() {
    const concerts = getBasketConcertsSorted();
    if (concerts.length === 0) {
        alert(tr('Your basket is empty.', 'Koszyk jest pusty.'));
        return;
    }

    const byDate = new Map();
    concerts.forEach(concert => {
        if (!byDate.has(concert.date)) byDate.set(concert.date, []);
        byDate.get(concert.date).push(concert);
    });

    const printedAt = new Date().toLocaleString(locale, {
        timeZone: 'Europe/Warsaw',
        year: 'numeric', month: 'long', day: 'numeric',
        hour: '2-digit', minute: '2-digit'
    });

    const daySections = [...byDate.entries()].map(([dateStr, dayConcerts]) => {
        const date = parseLocalDate(dateStr);
        const heading = date.toLocaleDateString(locale, {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
        });
        const rows = dayConcerts.map(concert => {
            const venue = concert.venue || concert.venueName || '';
            const genres = concert.genre.map(labelFor).join(', ');
            const multi = concert.multiDay
                ? `<span class="tag">${tr('Multi-day','Wielodniowe')} · ${concert.multiDayIndex}/${concert.multiDayTotal}</span>`
                : '';
            const free = concert.free ? `<span class="tag">${tr('Free','Wstęp wolny')}</span>` : '';
            const admission = admissionInfo(concert);
            return `
                <article class="event">
                    <div class="time">${escapeHtml(concertTime(concert))}</div>
                    <div class="details">
                        <h3>${escapeHtml(concert.name)} ${free}${multi}</h3>
                        <p class="meta">${escapeHtml(venue)}${concert.ongoing ? ` · ${tr('Until','Do')} ${concert.endDate}` : ''}</p>
                        ${admission ? `<p class="meta">${escapeHtml(admission)}</p>` : ''}
                        ${concert.tour ? `<p class="tour">${escapeHtml(concert.tour)}</p>` : ''}
                        ${genres ? `<p class="genres">${escapeHtml(genres)}</p>` : ''}
                        ${concert.url ? `<p class="link">${escapeHtml(concert.url)}</p>` : ''}
                    </div>
                </article>`;
        }).join('');

        return `
            <section class="day">
                <h2>${escapeHtml(heading)}</h2>
                ${rows}
            </section>`;
    }).join('');

    const html = `<!DOCTYPE html>
<html lang="${language}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${tr('My Event Plan','Mój plan wydarzeń')} · ${eventCount(concerts.length)}</title>
<style>
  :root {
    --ink: #1a1a1a;
    --muted: #555;
    --line: #d6d3d1;
    --paper: #ffffff;
    --accent: #0f766e;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: "Segoe UI", "Helvetica Neue", Arial, sans-serif;
    color: var(--ink);
    background: #f5f5f4;
    line-height: 1.45;
  }
  .toolbar {
    position: sticky;
    top: 0;
    display: flex;
    gap: 0.75rem;
    justify-content: flex-end;
    padding: 0.75rem 1.25rem;
    background: rgba(255,255,255,0.95);
    border-bottom: 1px solid var(--line);
    z-index: 10;
  }
  .toolbar button {
    appearance: none;
    border: 1px solid var(--line);
    background: #fff;
    color: var(--ink);
    font-weight: 600;
    padding: 0.55rem 1rem;
    border-radius: 8px;
    cursor: pointer;
  }
  .toolbar button.primary {
    background: var(--accent);
    border-color: var(--accent);
    color: #fff;
  }
  .sheet {
    max-width: 820px;
    margin: 1.5rem auto 3rem;
    background: var(--paper);
    padding: 2rem 2.25rem 2.5rem;
    border: 1px solid var(--line);
    box-shadow: 0 8px 24px rgba(0,0,0,0.06);
  }
  header.plan-header {
    border-bottom: 2px solid var(--ink);
    padding-bottom: 1rem;
    margin-bottom: 1.75rem;
  }
  header.plan-header h1 {
    margin: 0 0 0.35rem;
    font-size: 1.75rem;
    letter-spacing: -0.02em;
  }
  header.plan-header p {
    margin: 0;
    color: var(--muted);
    font-size: 0.95rem;
  }
  .day {
    margin-bottom: 1.75rem;
    break-inside: avoid;
  }
  .day h2 {
    margin: 0 0 0.85rem;
    font-size: 1.05rem;
    color: var(--accent);
    border-bottom: 1px solid var(--line);
    padding-bottom: 0.35rem;
  }
  .event {
    display: grid;
    grid-template-columns: 4.5rem 1fr;
    gap: 0.85rem;
    padding: 0.7rem 0;
    border-bottom: 1px dotted var(--line);
    break-inside: avoid;
  }
  .event:last-child { border-bottom: none; }
  .time {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    font-size: 0.95rem;
  }
  .details h3 {
    margin: 0 0 0.2rem;
    font-size: 1.05rem;
    font-weight: 700;
  }
  .meta, .tour, .genres, .link {
    margin: 0.15rem 0 0;
    font-size: 0.9rem;
    color: var(--muted);
  }
  .link {
    word-break: break-all;
    font-size: 0.8rem;
  }
  .tag {
    display: inline-block;
    margin-left: 0.35rem;
    padding: 0.1rem 0.4rem;
    border: 1px solid var(--line);
    border-radius: 4px;
    font-size: 0.7rem;
    font-weight: 700;
    text-transform: uppercase;
    color: var(--muted);
    vertical-align: middle;
  }
  footer.plan-footer {
    margin-top: 2rem;
    padding-top: 0.75rem;
    border-top: 1px solid var(--line);
    color: var(--muted);
    font-size: 0.8rem;
  }
  @media print {
    body { background: #fff; }
    .toolbar { display: none !important; }
    .sheet {
      margin: 0;
      max-width: none;
      border: none;
      box-shadow: none;
      padding: 0;
    }
    a { color: inherit; text-decoration: none; }
  }
</style>
</head>
<body>
  <div class="toolbar">
    <button type="button" onclick="window.close()">${tr('Close','Zamknij')}</button>
    <button type="button" class="primary" onclick="window.print()">${tr('Print','Drukuj')}</button>
  </div>
  <main class="sheet">
    <header class="plan-header">
      <h1>${tr('My Event Plan','Mój plan wydarzeń')}</h1>
      <p>${eventCount(concerts.length)} · ${tr('Warsaw · printed','Warszawa · wydrukowano')} ${escapeHtml(printedAt)}</p>
    </header>
    ${daySections}
    <footer class="plan-footer">${tr('Warsaw Events · personal plan','Warszawa · plan osobisty')}</footer>
  </main>
</body>
</html>`;

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
        alert(tr('Pop-up blocked. Allow pop-ups for this site to open the print plan.', 'Zezwól na wyskakujące okna, aby otworzyć plan do druku.'));
        return;
    }
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
}

function toggleBasketPanel() {
    const content = document.getElementById('basketContent');
    const toggle = document.getElementById('basketToggle');
    
    toggle.setAttribute('aria-expanded', content.style.display === 'none');
    if (content.style.display === 'none') {
        content.style.display = 'flex';
        toggle.classList.add('open');
    } else {
        content.style.display = 'none';
        toggle.classList.remove('open');
    }
}

function updateBasketModeUI() {
    const indicator = document.getElementById('basketModeIndicator');
    const count = document.getElementById('basketModeCount');
    
    if (isBasketMode) {
        indicator.style.display = 'flex';
        count.textContent = eventCount(basket.size);
    } else {
        indicator.style.display = 'none';
    }
}

function exitBasketMode() {
    isBasketMode = false;
    basket = personalBasket;
    updateBasketUI();
    clearAllFilters();
}

// Render calendar
function renderCalendar() {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    
    // Update header
    document.getElementById('currentMonth').textContent = 
        currentDate.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
    
    // Get calendar data
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const prevLastDay = new Date(year, month, 0);
    
    const firstDayOfWeek = (firstDay.getDay() + 6) % 7;
    const daysInMonth = lastDay.getDate();
    const daysInPrevMonth = prevLastDay.getDate();
    
    // Build calendar
    let calendarHTML = '';
    
    // Day headers
    const dayHeaders = tr(['Mon','Tue','Wed','Thu','Fri','Sat','Sun'], ['Pon','Wt','Śr','Czw','Pt','Sob','Ndz']);
    dayHeaders.forEach(day => {
        calendarHTML += `<div class="calendar-day-header">${day}</div>`;
    });
    
    // Previous month days
    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
        const day = daysInPrevMonth - i;
        calendarHTML += `<div class="calendar-day other-month">${day}</div>`;
    }
    
    // Current month days
    const today = parseLocalDate(clock.date);
    for (let day = 1; day <= daysInMonth; day++) {
        const currentDay = new Date(year, month, day);
        const eventsOnDay = getEventsForDate(currentDay);
        const allCancelled = eventsOnDay.length > 0 && eventsOnDay.every(e => e.status === 'cancelled');
        
        let classes = ['calendar-day'];
        if (currentDay.toDateString() === today.toDateString()) {
            classes.push('today');
        }
        if (eventsOnDay.length > 0) {
            classes.push('has-events');
        }
        if (allCancelled) {
            classes.push('all-cancelled');
        }
        if (selectedCalendarDate && currentDay.toDateString() === selectedCalendarDate.toDateString()) {
            classes.push('selected');
        }
        
        calendarHTML += `
            <div class="${classes.join(' ')}" data-date="${currentDay.toISOString()}">
                <div class="calendar-day-number">${day}</div>
                ${eventsOnDay.length > 0 ? `<div class="calendar-day-events">${eventsOnDay.length}<span> ${eventNoun(eventsOnDay.length)}</span></div>` : ''}
            </div>
        `;
    }
    
    // Next month days
    const remainingDays = 42 - (firstDayOfWeek + daysInMonth);
    for (let day = 1; day <= remainingDays; day++) {
        calendarHTML += `<div class="calendar-day other-month">${day}</div>`;
    }
    
    document.getElementById('calendarGrid').innerHTML = calendarHTML;
    
    // Add click handlers to days
    document.querySelectorAll('.calendar-day[data-date]').forEach(dayEl => {
        dayEl.addEventListener('click', (e) => {
            const dateStr = e.currentTarget.getAttribute('data-date');
            selectedCalendarDate = new Date(dateStr);
            showEventsForDate(selectedCalendarDate);
            
            // Update selected state
            document.querySelectorAll('.calendar-day').forEach(d => d.classList.remove('selected'));
            e.currentTarget.classList.add('selected');
        });
    });
    
    // Show events for selected date or clear
    if (selectedCalendarDate && 
        selectedCalendarDate.getMonth() === month && 
        selectedCalendarDate.getFullYear() === year) {
        showEventsForDate(selectedCalendarDate);
    } else {
        document.getElementById('calendarEvents').innerHTML = '';
    }
}

// Get events for a specific date
function getEventsForDate(date) {
    const day = formatLocalDate(date);
    if (day < activeRange.from || (activeRange.to && day > activeRange.to)) return [];
    return filteredConcerts.filter(event => overlaps(event, { from: day, to: day }));
}

// Show events for selected date
function showEventsForDate(date) {
    const events = getEventsForDate(date);
    const container = document.getElementById('calendarEvents');
    const dateStr = formatLocalDate(date);
    const label = date.toLocaleDateString(locale, { month: 'long', day: 'numeric', year: 'numeric' });
    
    if (events.length === 0) {
        container.innerHTML = `
            <h3>${tr('No events on','Brak wydarzeń:')} ${label}</h3>
        `;
        return;
    }
    
    container.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
            <h3>${tr('Events on','Wydarzenia:')} ${label}</h3>
            <div style="display: flex; gap: 0.5rem;">
                <button onclick="viewAllEventsOnDate('${dateStr}')" class="view-all-btn" style="padding: 0.5rem 1rem; background: linear-gradient(135deg, #8b5cf6, #ec4899); color: white; border: none; border-radius: 8px; cursor: pointer; font-weight: 600; font-size: 0.875rem;">${tr('View All in List','Pokaż na liście')}</button>
                <button onclick="openInNewTab('${dateStr}')" class="open-tab-btn" style="padding: 0.5rem 1rem; background: transparent; color: #8b5cf6; border: 2px solid #8b5cf6; border-radius: 8px; cursor: pointer; font-weight: 600; font-size: 0.875rem;">${tr('Open in New Tab','Otwórz w nowej karcie')}</button>
            </div>
        </div>
        ${events.map(concert => createConcertCard(concert, dateStr)).join('')}
    `;
}

// Change calendar month
function changeMonth(direction) {
    currentDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
    currentDate.setMonth(currentDate.getMonth() + direction);
    renderCalendar();
}

function updateClock() {
    const previous = clock;
    clock = warsawNow();
    const day = parseLocalDate(clock.date).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' });
    document.getElementById('warsawClock').textContent = `${day} · ${clock.time} ${tr('Warsaw','Warszawa')}`;
    if (clock.date !== previous.date) {
        personalBasket = availableBasket([...personalBasket]);
        basket = isBasketMode ? availableBasket([...basket]) : personalBasket;
        updateBasketUI();
    }
    if (clock.date !== previous.date ||
        (clock.time !== previous.time && document.getElementById('dateFilter').value === 'tonight')) {
        applyFilters();
    }
}

// Show error message
function showError() {
    const container = document.getElementById('listView');
    container.innerHTML = `
        <div class="empty-state">
            <h3>${tr('Error loading events', 'Błąd wczytywania wydarzeń')}</h3>
            <p>${tr('Please try refreshing the page.', 'Spróbuj odświeżyć stronę.')}</p>
        </div>
    `;
}

// The local static build loads these functions without a DOM.
if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
}
