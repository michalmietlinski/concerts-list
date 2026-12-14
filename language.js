// Translate presentation only. Source titles, IDs, filter values and links stay stable.
let language = 'en';
let locale = 'en-GB';
const plCounts = new Intl.PluralRules('pl');

function tr(en, pl) {
    return language === 'pl' ? pl : en;
}

function eventNoun(count) {
    const polish = { one: 'wydarzenie', few: 'wydarzenia', many: 'wydarzeń' };
    return tr(count === 1 ? 'event' : 'events', polish[plCounts.select(count)]);
}

function eventCount(count) {
    return `${count} ${eventNoun(count)}`;
}

const polishLabels = {
    'Fairs & markets': 'Targi i jarmarki', 'Tours & visits': 'Zwiedzanie i spacery',
    'Stage & comedy': 'Scena i komedia', 'Sports & activities': 'Sport i rekreacja',
    'Talks & literature': 'Spotkania i literatura', Literature: 'Literatura', Discussion: 'Dyskusja',
    Workshop: 'Warsztaty',
    Exhibitions: 'Wystawy', Workshops: 'Warsztaty', Music: 'Muzyka', Film: 'Film', Other: 'Inne',
    Concert: 'Koncert', Live: 'Na żywo', 'Live Music': 'Muzyka na żywo', Exhibition: 'Wystawa',
    Theatre: 'Teatr', Cinema: 'Kino', Event: 'Wydarzenie', Activity: 'Aktywność', Fair: 'Targi',
    Visit: 'Zwiedzanie', Comedy: 'Komedia', Classical: 'Muzyka klasyczna', Dance: 'Taniec',
    Family: 'Rodzinne', Kids: 'Dla dzieci', Festival: 'Festiwal', Art: 'Sztuka', Culture: 'Kultura',
    'Trade Show': 'Targi branżowe', 'Film Music': 'Muzyka filmowa', 'Outdoor Cinema': 'Kino plenerowe',
    'Sports Event': 'Wydarzenie sportowe', Alternative: 'Alternatywa', Electronic: 'Elektronika',
    'Chamber Music': 'Muzyka kameralna', 'Magic Show': 'Pokaz iluzji', Lecture: 'Wykład',
    Song: 'Piosenka', Ballet: 'Balet', Cabaret: 'Kabaret', Conference: 'Konferencja',
    Food: 'Kulinaria', History: 'Historia', Party: 'Impreza', Outdoor: 'W plenerze',
    'Horse Racing': 'Wyścigi konne', 'Special Screening': 'Pokaz specjalny', 'Silent Cinema': 'Kino nieme',
    'Shadow Theatre': 'Teatr cieni', 'Physical Theatre': 'Teatr ruchu', 'Food Festival': 'Festiwal kulinarny',
    Tour: 'Trasa', Viewpoint: 'Punkt widokowy', Attraction: 'Atrakcja', 'Polish Pop': 'Polski pop',
    Documentary: 'Dokument', Christmas: 'Świąteczne', Entertainment: 'Rozrywka', Science: 'Nauka'
};

function labelFor(value) {
    return language === 'pl' && Object.hasOwn(polishLabels, value) ? polishLabels[value] : value;
}

function setLanguage(code) {
    language = code === 'pl' ? 'pl' : 'en';
    locale = tr('en-GB', 'pl-PL');
    document.documentElement.lang = language;
    document.title = tr("Warsaw Events · What's on", 'Warszawa · Wydarzenia');
    for (const el of document.querySelectorAll('[data-pl]')) {
        el.dataset.en ??= el.textContent.trim();
        el.textContent = el.dataset[language];
    }
    for (const el of document.querySelectorAll('[data-pl-aria]')) {
        el.dataset.enAria ??= el.getAttribute('aria-label');
        el.setAttribute('aria-label', tr(el.dataset.enAria, el.dataset.plAria));
    }
    document.getElementById('searchInput').placeholder = tr('Events, artists, venues…', 'Wydarzenia, artyści, miejsca…');
    document.querySelectorAll('[data-lang]').forEach(button =>
        button.setAttribute('aria-pressed', button.dataset.lang === language));
}

function setupLanguage() {
    const saved = readLocal('language');
    setLanguage(saved === 'pl' || saved === 'en' ? saved : navigator.language.split('-')[0]);
    document.querySelectorAll('[data-lang]').forEach(button => {
        button.addEventListener('click', () => {
            if (language === button.dataset.lang) return;
            setLanguage(button.dataset.lang);
            saveLocal('language', language);
            populateFilters();
            renderGenrePills();
            renderVenuePills();
            updateClock();
            updateBasketUI();
            applyFilters();
        });
    });
}
