let allConcerts = [];
let filteredConcerts = [];
let currentView = 'list';
let currentDate = new Date();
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
    'Stodoła': '10',
    'Torwar': '11',
    'VooDoo Club': '12',
    'Hydrydy': '13',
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
    'Inne (Warszawa)': '46'
};

// Reverse mapping: code to primary venue name (first alias wins)
const CODE_TO_VENUE = {};
for (const [name, code] of Object.entries(VENUE_CODES)) {
    if (!CODE_TO_VENUE[code]) {
        CODE_TO_VENUE[code] = name;
    }
}

// Generate compact concert ID: venueCode-concertId (e.g., "01-3")
// Multi-day occurrences append @YYYY-MM-DD so each day is basketable separately
function getConcertId(concert) {
    const venueCode = getVenueCode(concert.venueName);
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
    return `${start.toLocaleDateString('en-US', opts)} – ${end.toLocaleDateString('en-US', opts)}`;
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

// Find concert by venue code and concert ID (optional @YYYY-MM-DD for multi-day)
function findConcertById(venueCode, concertId) {
    const venueName = CODE_TO_VENUE[venueCode];
    let occurrenceDate = null;
    let idPart = concertId;
    if (typeof concertId === 'string' && concertId.includes('@')) {
        [idPart, occurrenceDate] = concertId.split('@');
    }
    return allConcerts.find(c =>
        c.id == idPart &&
        (c.venueName === venueName || getVenueCode(c.venueName) === venueCode) &&
        (!occurrenceDate || c.date === occurrenceDate)
    );
}

// Generate Google Calendar URL for event
function getGoogleCalendarUrl(concert) {
    const startDate = new Date(concert.date);
    
    // If time is available, parse it (format: "19:00" or "TBA")
    if (concert.time && concert.time !== 'TBA') {
        const [hours, minutes] = concert.time.split(':');
        startDate.setHours(parseInt(hours), parseInt(minutes), 0);
    } else {
        // Default to 20:00 if no time specified
        startDate.setHours(20, 0, 0);
    }
    
    // End time: 3 hours after start
    const endDate = new Date(startDate);
    endDate.setHours(endDate.getHours() + 3);
    
    // Format dates for Google Calendar (YYYYMMDDTHHMMSS)
    const formatGoogleDate = (date) => {
        return date.getFullYear() + 
               String(date.getMonth() + 1).padStart(2, '0') + 
               String(date.getDate()).padStart(2, '0') + 
               'T' + 
               String(date.getHours()).padStart(2, '0') + 
               String(date.getMinutes()).padStart(2, '0') + 
               String(date.getSeconds()).padStart(2, '0');
    };
    
    const title = concert.name + (concert.tour ? ` - ${concert.tour}` : '');
    const location = concert.venueName;
    const details = [
        concert.supportActs ? `Support: ${concert.supportActs.join(', ')}` : '',
        concert.genre ? `Genre: ${concert.genre.join(', ')}` : '',
        concert.priceFrom ? `Price from: ${concert.priceFrom}` : '',
        concert.url ? `More info: ${concert.url}` : ''
    ].filter(Boolean).join('\n');
    
    const params = new URLSearchParams({
        action: 'TEMPLATE',
        text: title,
        dates: `${formatGoogleDate(startDate)}/${formatGoogleDate(endDate)}`,
        location: location,
        details: details
    });
    
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

// Initialize the application
async function init() {
    await loadAllConcerts();
    deserializeFiltersFromURL();
    deserializeBasketFromURL();
    setupEventListeners();
    applyFilters();
    updateLastUpdated();
}

// Load concerts from data loader
async function loadAllConcerts() {
    try {
        console.log('Loading concert data...');
        
        // Use the data loader function
        const results = await loadConcertData();
        
        console.log('Loaded data:', results);
        
        allConcerts = [];
        allVenues = [];
        results.forEach((data) => {
            if (data && data.venue) {
                // Store full venue information
                allVenues.push(data.venue);
                
                if (data.concerts && data.concerts.length > 0) {
                    console.log(`Loading ${data.concerts.length} concerts from ${data.venue.name}`);
                    // Add venue information to each concert
                    const concerts = data.concerts.map(concert => ({
                        ...concert,
                        // Per-concert venueName (bywa "Inne" places) wins over dataset venue
                        venueName: concert.venueName || data.venue.name,
                        venueAddress: data.venue.address,
                        venueWebsite: data.venue.website
                    }));
                    allConcerts.push(...expandMultiDayConcerts(concerts));
                } else {
                    console.log(`No concerts loaded from ${data.venue.name}`);
                }
            }
        });

        console.log(`Total concerts loaded: ${allConcerts.length}`);

        // Sort concerts by date
        allConcerts.sort((a, b) => new Date(a.date) - new Date(b.date));
        
        populateFilters();
        
    } catch (error) {
        console.error('Error loading concerts:', error);
        showError();
    }
}

// Populate filter dropdowns
function populateFilters() {
    // Use all venues, not just those with concerts
    window.allVenueNames = [...new Set([...allVenues.map(v => v.name), ...allConcerts.map(c => c.venueName)])].sort();
    window.allGenres = [...new Set(allConcerts.flatMap(c => c.genre || []))].sort();

    updateVenueDropdown();
    updateGenreDropdown();
}

// Update venue dropdown to show only unselected venues
function updateVenueDropdown() {
    const venueFilter = document.getElementById('venueFilter');
    venueFilter.innerHTML = '<option value="">+ Add venue...</option>';

    const availableVenues = (window.allVenueNames || []).filter(v => !selectedVenues.includes(v));
    availableVenues.forEach(venueName => {
        const option = document.createElement('option');
        option.value = venueName;
        option.textContent = venueName;
        venueFilter.appendChild(option);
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
    pillsContainer.innerHTML = selectedVenues.map(venueName => `
        <div class="venue-pill">
            ${venueName}
            <button class="venue-pill-remove" onclick="removeVenuePill('${venueName.replace(/'/g, "\\\\'")}')" title="Remove ${venueName}">×</button>
        </div>
    `).join('');
}

// Update genre dropdown to show only unselected genres
function updateGenreDropdown() {
    const genreFilter = document.getElementById('genreFilter');
    genreFilter.innerHTML = '<option value="">+ Add genre...</option>';
    
    const availableGenres = window.allGenres.filter(g => !selectedGenres.includes(g));
    availableGenres.forEach(genre => {
        const option = document.createElement('option');
        option.value = genre;
        option.textContent = genre;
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
    pillsContainer.innerHTML = selectedGenres.map(genre => `
        <div class="genre-pill">
            ${genre}
            <button class="genre-pill-remove" onclick="removeGenrePill('${genre.replace(/'/g, "\\\\'")}')" title="Remove ${genre}">×</button>
        </div>
    `).join('');
}

// Serialize filters to URL
function serializeFiltersToURL() {
    const params = new URLSearchParams(window.location.search);
    
    const searchInput = document.getElementById('searchInput').value;
    const venueFilter = selectedVenues.join(',');
    const genreFilter = selectedGenres.join(',');
    const statusFilter = document.getElementById('statusFilter').value;
    const dateFilter = document.getElementById('dateFilter').value;
    const dateFrom = document.getElementById('dateFrom').value;
    const dateTo = document.getElementById('dateTo').value;
    const durationFilter = document.getElementById('durationFilter').value;
    
    // Clear filter params but preserve basket
    ['search', 'venue', 'genre', 'status', 'date', 'from', 'to', 'view', 'duration'].forEach(key => params.delete(key));
    
    if (searchInput) params.set('search', searchInput);
    if (venueFilter) params.set('venue', venueFilter);
    if (genreFilter) params.set('genre', genreFilter);
    if (statusFilter) params.set('status', statusFilter);
    if (dateFilter) params.set('date', dateFilter);
    if (dateFrom) params.set('from', dateFrom);
    if (dateTo) params.set('to', dateTo);
    // singular is the default — omit from URL unless overridden
    if (durationFilter && durationFilter !== 'singular') {
        params.set('duration', durationFilter); // all | multi
    }
    if (currentView !== 'list') params.set('view', currentView);
    
    const newURL = params.toString() ? `${window.location.pathname}?${params.toString()}` : window.location.pathname;
    window.history.replaceState({}, '', newURL);
}

// Deserialize filters from URL
function deserializeFiltersFromURL() {
    const params = new URLSearchParams(window.location.search);
    
    const searchInput = params.get('search');
    const venueFilter = params.get('venue');
    const genreFilter = params.get('genre');
    const statusFilter = params.get('status');
    const dateFilter = params.get('date');
    const dateFrom = params.get('from');
    const dateTo = params.get('to');
    const durationFilter = params.get('duration');
    const view = params.get('view');
    
    if (searchInput) document.getElementById('searchInput').value = searchInput;
    if (venueFilter) {
        selectedVenues = venueFilter.split(',').map(v => v.trim()).filter(v => v);
        renderVenuePills();
        updateVenueDropdown();
    }
    if (genreFilter) {
        selectedGenres = genreFilter.split(',').filter(g => g);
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
    if (dateFrom) document.getElementById('dateFrom').value = dateFrom;
    if (dateTo) document.getElementById('dateTo').value = dateTo;
    if (view) {
        currentView = view;
        switchView(view, false); // false = don't call applyFilters again
    }
}

// View all events on a specific date in list view
function viewAllEventsOnDate(dateStr) {
    // Clear other filters
    document.getElementById('searchInput').value = '';
    selectedVenues = [];
    renderVenuePills();
    updateVenueDropdown();
    document.getElementById('genreFilter').value = '';
    document.getElementById('statusFilter').value = '';
    document.getElementById('durationFilter').value = 'singular';
    
    // Set date filter to custom
    document.getElementById('dateFilter').value = 'custom';
    document.getElementById('customDateRange').style.display = 'flex';
    document.getElementById('dateFrom').value = dateStr;
    document.getElementById('dateTo').value = dateStr;
    
    // Switch to list view and apply filters
    switchView('list');
}

// Open events in new tab with date filter
function openInNewTab(dateStr) {
    const params = new URLSearchParams();
    params.set('date', 'custom');
    params.set('from', dateStr);
    params.set('to', dateStr);
    params.set('view', 'list');
    
    const url = `${window.location.pathname}?${params.toString()}`;
    window.open(url, '_blank');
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
    if (venueData) {
        document.getElementById('venueAddress').textContent = venueData.address || 'N/A';
        
        const websiteLink = document.getElementById('venueWebsite');
        if (venueData.website) {
            websiteLink.href = venueData.website;
            websiteLink.textContent = venueData.website.replace(/^https?:\/\//, '');
            websiteLink.style.display = 'inline';
        } else {
            websiteLink.style.display = 'none';
        }
        
        const coordLink = document.getElementById('venueCoordinates');
        if (venueData.coordinates && venueData.coordinates.latitude && venueData.coordinates.longitude) {
            const lat = venueData.coordinates.latitude;
            const lon = venueData.coordinates.longitude;
            coordLink.href = `https://www.google.com/maps?q=${lat},${lon}`;
            coordLink.textContent = `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
            coordLink.style.display = 'inline';
        } else {
            coordLink.style.display = 'none';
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
        const url = `${window.location.pathname}?${params.toString()}`;
        window.open(url, '_blank');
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
    
    modalTitle.textContent = `Filter by ${genre}?`;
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
        const moreFilters = document.getElementById('moreFiltersSection');
        const toggleBtn = document.getElementById('moreFiltersToggle');
        if (moreFilters.style.display === 'none') {
            moreFilters.style.display = 'block';
            toggleBtn.classList.add('expanded');
        }
        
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
        const url = `${window.location.pathname}?${params.toString()}`;
        window.open(url, '_blank');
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
    const date = new Date(dateStr);
    const formattedDate = date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    
    // Show custom modal
    const modal = document.getElementById('dateFilterModal');
    const modalTitle = document.getElementById('dateModalTitle');
    const filterBtn = document.getElementById('dateModalFilter');
    const newTabBtn = document.getElementById('dateModalNewTab');
    const cancelBtn = document.getElementById('dateModalCancel');
    
    modalTitle.textContent = `Show events for ${formattedDate}?`;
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
        
        // Clear other filters
        document.getElementById('searchInput').value = '';
        selectedVenues = [];
        renderVenuePills();
        updateVenueDropdown();
        selectedGenres = [];
        renderGenrePills();
        updateGenreDropdown();
        document.getElementById('statusFilter').value = '';
        document.getElementById('durationFilter').value = 'singular';
        
        // Set date filter to custom
        document.getElementById('dateFilter').value = 'custom';
        document.getElementById('customDateRange').style.display = 'flex';
        document.getElementById('dateFrom').value = dateStr;
        document.getElementById('dateTo').value = dateStr;
        
        // Switch to list view and apply filters
        if (currentView !== 'list') {
            switchView('list');
        } else {
            applyFilters();
        }
        
        // Update clear button
        updateClearButton();
        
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
    document.getElementById('searchInput').addEventListener('input', () => {
        applyFilters();
        updateClearButton();
    });
    document.getElementById('venueFilter').addEventListener('change', (e) => {
        const selected = e.target.value;
        if (selected) {
            addVenuePill(selected);
            e.target.value = '';
        }
    });
    document.getElementById('genreFilter').addEventListener('change', (e) => {
        const selected = e.target.value;
        if (selected) {
            addGenrePill(selected);
            e.target.value = ''; // Reset to placeholder
        }
    });
    document.getElementById('statusFilter').addEventListener('change', () => {
        applyFilters();
        updateClearButton();
    });
    document.getElementById('durationFilter').addEventListener('change', () => {
        applyFilters();
        updateClearButton();
    });
    
    document.getElementById('dateFilter').addEventListener('change', (e) => {
        // Show/hide custom date inputs
        const customDateRange = document.getElementById('customDateRange');
        if (e.target.value === 'custom') {
            customDateRange.style.display = 'flex';
        } else {
            customDateRange.style.display = 'none';
        }
        applyFilters();
        updateClearButton();
    });
    
    // Add listeners for custom date inputs
    document.getElementById('dateFrom').addEventListener('change', () => {
        applyFilters();
        updateClearButton();
    });
    document.getElementById('dateTo').addEventListener('change', () => {
        applyFilters();
        updateClearButton();
    });

    // More filters toggle
    document.getElementById('moreFiltersToggle').addEventListener('click', () => {
        const moreFilters = document.getElementById('moreFiltersSection');
        const toggleBtn = document.getElementById('moreFiltersToggle');
        
        if (moreFilters.style.display === 'none') {
            moreFilters.style.display = 'block';
            toggleBtn.classList.add('expanded');
        } else {
            moreFilters.style.display = 'none';
            toggleBtn.classList.remove('expanded');
        }
    });

    // Clear filters button
    document.getElementById('clearFiltersBtn').addEventListener('click', clearAllFilters);

    document.getElementById('listViewBtn').addEventListener('click', () => switchView('list'));
    document.getElementById('calendarViewBtn').addEventListener('click', () => switchView('calendar'));
    document.getElementById('mapViewBtn').addEventListener('click', () => switchView('map'));

    document.getElementById('prevMonth').addEventListener('click', () => changeMonth(-1));
    document.getElementById('nextMonth').addEventListener('click', () => changeMonth(1));
    
    // Basket event listeners
    document.getElementById('basketToggle').addEventListener('click', toggleBasketPanel);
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
    const hasDurationOverride = durationFilter && durationFilter !== 'singular';
    
    const hasActiveFilters = searchInput || hasVenueFilter || hasGenreFilter || statusFilter || dateFilter || dateFrom || dateTo || hasDurationOverride;
    
    const clearBtn = document.getElementById('clearFiltersBtn');
    clearBtn.style.display = hasActiveFilters ? 'block' : 'none';
}

// Clear all filters
function clearAllFilters() {
    document.getElementById('searchInput').value = '';
    selectedVenues = [];
    renderVenuePills();
    updateVenueDropdown();
    selectedGenres = [];
    renderGenrePills();
    updateGenreDropdown();
    document.getElementById('statusFilter').value = '';
    document.getElementById('durationFilter').value = 'singular';
    document.getElementById('dateFilter').value = '';
    document.getElementById('dateFrom').value = '';
    document.getElementById('dateTo').value = '';
    document.getElementById('customDateRange').style.display = 'none';
    
    applyFilters();
    updateClearButton();
}

// Apply all filters
function applyFilters() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const statusFilter = document.getElementById('statusFilter').value;
    const dateFilter = document.getElementById('dateFilter').value;
    const durationFilter = document.getElementById('durationFilter').value;

    filteredConcerts = allConcerts.filter(concert => {
        // Filter out past events (before today)
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const concertDate = new Date(concert.date);
        concertDate.setHours(0, 0, 0, 0);
        if (concertDate < today) {
            return false;
        }
        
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
            (concert.genre && concert.genre.some(g => g.toLowerCase().includes(searchTerm))) ||
            concert.venueName.toLowerCase().includes(searchTerm) ||
            (concert.venue && concert.venue.toLowerCase().includes(searchTerm)) ||
            (concert.supportActs && concert.supportActs.some(a => a.toLowerCase().includes(searchTerm)));

        // Venue filter (match if concert is at ANY of the selected venues)
        const venueMatch = selectedVenues.length === 0 ||
            selectedVenues.includes(concert.venueName);

        // Genre filter (match if concert has ANY of the selected genres)
        const genreMatch = selectedGenres.length === 0 ||
            (concert.genre && concert.genre.some(g => selectedGenres.includes(g)));

        // Status filter
        const statusMatch = !statusFilter || concert.status === statusFilter;

        // Duration filter (singular vs multi-day); "all" / "" = no duration filter
        const durationMatch =
            !durationFilter ||
            durationFilter === 'all' ||
            (durationFilter === 'singular' && !concert.multiDay) ||
            (durationFilter === 'multi' && concert.multiDay);

        // Date filter
        const dateMatch = checkDateFilter(concert.date, dateFilter);

        return searchMatch && venueMatch && genreMatch && statusMatch && durationMatch && dateMatch;
    });

    updateResultsCount();
    updateBasketModeUI();
    serializeFiltersToURL();
    
    if (currentView === 'list') {
        renderConcertsList();
    } else if (currentView === 'calendar') {
        renderCalendar();
    } else if (currentView === 'map') {
        updateMapMarkers();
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

function isDateInInclusiveRange(date, from, to) {
    return date >= from && date <= to;
}

// Check date filter
function checkDateFilter(concertDate, filter) {
    if (!filter) return true;

    const today = startOfLocalDay();
    const concert = startOfLocalDay(new Date(concertDate));

    switch (filter) {
        case 'today':
            return concert.getTime() === today.getTime();

        case 'tomorrow': {
            const tomorrow = addLocalDays(today, 1);
            return concert.getTime() === tomorrow.getTime();
        }

        case 'this_weekend': {
            const { from, to } = getThisWeekendRange(today);
            return isDateInInclusiveRange(concert, from, to);
        }

        case 'next_weekend': {
            const { from, to } = getNextWeekendRange(today);
            return isDateInInclusiveRange(concert, from, to);
        }

        case 'this_week': {
            const weekEnd = addLocalDays(today, 7);
            return concert >= today && concert <= weekEnd;
        }

        case 'next_week': {
            const { from, to } = getNextWeekRange(today);
            return isDateInInclusiveRange(concert, from, to);
        }

        case 'this_month':
            return concert.getMonth() === today.getMonth() &&
                concert.getFullYear() === today.getFullYear();

        case 'next_month': {
            const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1);
            const monthAfter = new Date(today.getFullYear(), today.getMonth() + 2, 0);
            return concert >= nextMonth && concert <= monthAfter;
        }

        case 'custom': {
            const dateFrom = document.getElementById('dateFrom').value;
            const dateTo = document.getElementById('dateTo').value;

            if (dateFrom && dateTo) {
                const from = startOfLocalDay(new Date(dateFrom));
                const to = startOfLocalDay(new Date(dateTo));
                to.setHours(23, 59, 59, 999);
                return concert >= from && concert <= to;
            } else if (dateFrom) {
                const from = startOfLocalDay(new Date(dateFrom));
                return concert >= from;
            } else if (dateTo) {
                const to = startOfLocalDay(new Date(dateTo));
                to.setHours(23, 59, 59, 999);
                return concert <= to;
            }
            return true;
        }

        default:
            return true;
    }
}

// Update results count
function updateResultsCount() {
    const count = filteredConcerts.length;
    const total = allConcerts.length;
    const multiDayOccurrences = allConcerts.filter(c => c.multiDay).length;
    const baseLabel = `Showing ${count} of ${total} events`;
    document.getElementById('resultsCount').textContent = multiDayOccurrences
        ? `${baseLabel} (${multiDayOccurrences} multi-day days)`
        : baseLabel;
}

// Switch between list and calendar view
function switchView(view, shouldRender = true) {
    currentView = view;
    
    const listViewBtn = document.getElementById('listViewBtn');
    const calendarViewBtn = document.getElementById('calendarViewBtn');
    const mapViewBtn = document.getElementById('mapViewBtn');
    const listView = document.getElementById('listView');
    const calendarView = document.getElementById('calendarView');
    const mapView = document.getElementById('mapView');

    // Remove active class from all buttons
    listViewBtn.classList.remove('active');
    calendarViewBtn.classList.remove('active');
    mapViewBtn.classList.remove('active');
    
    // Hide all views
    listView.style.display = 'none';
    calendarView.style.display = 'none';
    mapView.style.display = 'none';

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
    } else if (view === 'map') {
        mapViewBtn.classList.add('active');
        mapView.style.display = 'block';
        if (shouldRender) {
            initMap();
            serializeFiltersToURL();
        }
    }
}

// Render concerts list
function renderConcertsList() {
    const container = document.getElementById('listView');
    
    if (filteredConcerts.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <h3>No concerts found</h3>
                <p>Try adjusting your filters or search terms</p>
            </div>
        `;
        return;
    }

    // Group concerts by today/not today
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    // Use local date string instead of UTC to avoid timezone issues
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    
    const todayConcerts = filteredConcerts.filter(c => c.date === todayStr);
    const otherConcerts = filteredConcerts.filter(c => c.date !== todayStr);
    
    let html = '';
    
    // Render today's concerts in special wrapper
    if (todayConcerts.length > 0) {
        html += `
            <div class="today-concerts-wrapper">
                <h2 class="today-concerts-title">Today</h2>
                <div class="today-concerts-grid">
                    ${todayConcerts.map(concert => createConcertCard(concert, true)).join('')}
                </div>
            </div>
        `;
    }
    
    // Render other concerts
    html += otherConcerts.map(concert => createConcertCard(concert, false)).join('');
    
    container.innerHTML = html;
}

// Create concert card HTML
function createConcertCard(concert, isToday = false) {
    const date = new Date(concert.date);
    const day = date.getDate();
    const month = date.toLocaleDateString('en-US', { month: 'short' });
    const year = date.getFullYear();
    
    const genres = concert.genre ? 
        concert.genre.map(g => `<span class="genre-tag clickable" onclick="filterByGenre('${g.replace(/'/g, "\\'")}')"
            title="Click to filter by ${g}">${g}</span>`).join(' ') : '';
    
    const supportActs = concert.supportActs ? 
        `<div class="concert-subtitle">with ${concert.supportActs.join(', ')}</div>` : '';
    
    const tour = concert.tour ? 
        `<div class="concert-subtitle">${concert.tour}</div>` : '';
    
    const price = concert.priceFrom ? 
        `<div class="concert-price">from ${concert.priceFrom}</div>` : '';

    const cardClass = [
        concert.status === 'cancelled' ? 'concert-card cancelled' :
        concert.status === 'sold_out' ? 'concert-card sold-out' : 'concert-card',
        concert.multiDay ? 'multi-day' : ''
    ].filter(Boolean).join(' ');

    const venueDisplay = concert.venue || concert.venueName;
    const venueFilter = concert.venueName; // Use venueName for filtering to match dropdown
    const dateStr = concert.date;
    
    // Get concert ID and check if it's in basket
    const concertId = getConcertId(concert);
    const isInBasket = basket.has(concertId);

    const multiDayBadge = concert.multiDay
        ? `<span class="multi-day-badge" title="Ongoing ${formatMultiDayRange(concert)} · day ${concert.multiDayIndex}/${concert.multiDayTotal}">Multi-day · ${concert.multiDayIndex}/${concert.multiDayTotal}</span>`
        : '';
    const freeBadge = concert.free
        ? `<span class="free-badge" title="Free entry / wstęp wolny">Free</span>`
        : '';
    const untilBadge = concert.ongoing && concert.endDate
        ? `<span class="until-badge" title="Ongoing until ${concert.endDate}">Until ${concert.endDate}</span>`
        : '';

    return `
        <div class="${cardClass}${concert.free ? ' free-entry' : ''}${concert.ongoing ? ' ongoing-entry' : ''}">
            <div class="concert-header">
                <div class="concert-left">
                    <div class="concert-date clickable" onclick="filterByDate('${dateStr}')" title="Click to filter by this date">
                        <span class="day">${day}</span>
                        <span class="month">${month}</span>
                        <span class="year">${year}</span>
                    </div>
                    <div class="concert-title">
                        <h3>${concert.name}${freeBadge}${untilBadge}${multiDayBadge}</h3>
                        ${tour}
                        ${supportActs}
                        <div class="concert-info-line">
                            <strong>⏰</strong> ${concert.time || 'TBA'} <strong>📍</strong> <span class="venue-link clickable" onclick="filterByVenue('${venueFilter.replace(/'/g, "\\'")}')"
                                title="Click to filter by ${venueDisplay}">${venueDisplay}</span>
                        </div>
                    </div>
                </div>
                
                <div class="concert-right">
                    <div class="concert-actions">
                        <div class="event-actions">
                            <button type="button" class="event-actions-btn" onclick="toggleEventActionsMenu(event, this)" aria-expanded="false">
                                Actions
                                <span class="event-actions-caret">▾</span>
                            </button>
                            <div class="event-actions-menu" hidden>
                                <button type="button"
                                    class="event-action-item basket-action ${isInBasket ? 'in-basket' : ''}"
                                    data-concert-id="${concertId}"
                                    onclick="toggleBasketFromAction(event, '${concertId}')">
                                    ${isInBasket ? '✓ In basket' : '🎫 Add to basket'}
                                </button>
                                <a href="${getGoogleCalendarUrl(concert)}" target="_blank" rel="noopener noreferrer"
                                   class="event-action-item"
                                   onclick="event.stopPropagation()">
                                    📅 Add to Calendar
                                </a>
                            </div>
                        </div>
                        ${concert.url ? `<a href="${concert.url}" target="_blank" class="concert-link">View Details</a>` : ''}
                    </div>
                    ${price ? `<div class="concert-price-inline">${price}</div>` : ''}
                    ${genres ? `<div class="concert-genres">${genres}</div>` : ''}
                </div>
            </div>
        </div>
    `;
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
        btn.textContent = inBasket ? '✓ In basket' : '🎫 Add to basket';
    });

    if (typeof updateMapPopupCheckboxes === 'function') {
        updateMapPopupCheckboxes();
    }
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
    serializeBasketToURL();
}

function updateBasketUI() {
    const basketCount = document.getElementById('basketCount');
    const basketItems = document.getElementById('basketItems');
    const basketPanel = document.getElementById('basketPanel');
    
    basketCount.textContent = basket.size;
    
    // Show/hide panel based on basket size
    if (basket.size > 0) {
        basketPanel.style.display = 'block';
    } else {
        basketPanel.style.display = 'none';
    }
    
    // Render basket items
    if (basket.size === 0) {
        basketItems.innerHTML = '<div class="basket-empty">No concerts selected</div>';
        return;
    }
    
    const basketConcerts = allConcerts.filter(c => basket.has(getConcertId(c)));
    basketItems.innerHTML = basketConcerts.map(concert => {
        const concertId = getConcertId(concert);
        const date = new Date(concert.date);
        const formattedDate = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        return `
            <div class="basket-item">
                <div class="basket-item-info">
                    <div class="basket-item-name">${concert.name}</div>
                    <div class="basket-item-details">${formattedDate} · ${concert.venueName}</div>
                </div>
                <button class="basket-item-remove" onclick="removeFromBasket('${concertId}')" title="Remove">×</button>
            </div>
        `;
    }).join('');
}

function removeFromBasket(concertId) {
    basket.delete(concertId);
    syncBasketActionButtons(concertId);
    updateBasketUI();
    serializeBasketToURL();
}

function clearBasket() {
    basket.clear();
    syncBasketActionButtons();
    updateBasketUI();
    serializeBasketToURL();
}

function serializeBasketToURL() {
    const params = new URLSearchParams(window.location.search);
    
    if (basket.size > 0) {
        // Group concerts by venue code
        const byVenue = {};
        Array.from(basket).forEach(id => {
            const dashIdx = id.indexOf('-');
            const venueCode = id.slice(0, dashIdx);
            const concertId = id.slice(dashIdx + 1);
            if (!byVenue[venueCode]) {
                byVenue[venueCode] = [];
            }
            byVenue[venueCode].push(concertId);
        });
        
        // Create compact format: 01-3,5,9|02-7,8 (multi-day: 33-1@2026-08-26)
        const compactBasket = Object.entries(byVenue)
            .map(([code, ids]) => `${code}-${ids.join(',')}`)
            .join('|');
        
        params.set('basket', compactBasket);
    } else {
        params.delete('basket');
    }
    
    const newUrl = `${window.location.pathname}${params.toString() ? '?' + params.toString() : ''}`;
    window.history.replaceState({}, '', newUrl);
}

function deserializeBasketFromURL() {
    const params = new URLSearchParams(window.location.search);
    const basketParam = params.get('basket');
    
    if (basketParam) {
        // Parse compact format: 01-3,5,9|02-7,8
        basketParam.split('|').forEach(venueGroup => {
            const dashIdx = venueGroup.indexOf('-');
            if (dashIdx === -1) return;
            const venueCode = venueGroup.slice(0, dashIdx);
            const idsStr = venueGroup.slice(dashIdx + 1);
            if (idsStr) {
                idsStr.split(',').forEach(concertId => {
                    basket.add(`${venueCode}-${concertId}`);
                });
            }
        });
        
        // Enable basket mode if basket has items
        if (basket.size > 0) {
            isBasketMode = true;
        }
    }
    
    updateBasketUI();
}

function shareBasket() {
    const url = window.location.href;
    navigator.clipboard.writeText(url).then(() => {
        const btn = document.getElementById('shareBasketBtn');
        const originalHTML = btn.innerHTML;
        btn.innerHTML = '<span>✅</span> Copied!';
        setTimeout(() => {
            btn.innerHTML = originalHTML;
        }, 2000);
    }).catch(err => {
        console.error('Failed to copy:', err);
        alert('Could not copy link. Please copy it manually from the address bar.');
    });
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
        .sort((a, b) => {
            const byDate = new Date(a.date) - new Date(b.date);
            if (byDate !== 0) return byDate;
            return String(a.time || '').localeCompare(String(b.time || ''));
        });
}

function openPrintPlan() {
    const concerts = getBasketConcertsSorted();
    if (concerts.length === 0) {
        alert('Your basket is empty.');
        return;
    }

    const byDate = new Map();
    concerts.forEach(concert => {
        if (!byDate.has(concert.date)) byDate.set(concert.date, []);
        byDate.get(concert.date).push(concert);
    });

    const printedAt = new Date().toLocaleString('en-GB', {
        year: 'numeric', month: 'long', day: 'numeric',
        hour: '2-digit', minute: '2-digit'
    });

    const daySections = [...byDate.entries()].map(([dateStr, dayConcerts]) => {
        const date = parseLocalDate(dateStr);
        const heading = date.toLocaleDateString('en-GB', {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
        });
        const rows = dayConcerts.map(concert => {
            const venue = concert.venue || concert.venueName || '';
            const genres = (concert.genre || []).join(', ');
            const multi = concert.multiDay
                ? `<span class="tag">Multi-day · ${concert.multiDayIndex}/${concert.multiDayTotal}</span>`
                : '';
            const free = concert.free ? `<span class="tag">Free</span>` : '';
            return `
                <article class="event">
                    <div class="time">${escapeHtml(concert.time || 'TBA')}</div>
                    <div class="details">
                        <h3>${escapeHtml(concert.name)} ${free}${multi}</h3>
                        <p class="meta">${escapeHtml(venue)}</p>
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
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>My Concert Plan · ${concerts.length} event${concerts.length === 1 ? '' : 's'}</title>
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
    <button type="button" onclick="window.close()">Close</button>
    <button type="button" class="primary" onclick="window.print()">Print</button>
  </div>
  <main class="sheet">
    <header class="plan-header">
      <h1>My Concert Plan</h1>
      <p>${concerts.length} event${concerts.length === 1 ? '' : 's'} · Warsaw · printed ${escapeHtml(printedAt)}</p>
    </header>
    ${daySections}
    <footer class="plan-footer">Warsaw Concerts Calendar · personal plan</footer>
  </main>
</body>
</html>`;

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
        alert('Pop-up blocked. Allow pop-ups for this site to open the print plan.');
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
    
    if (isBasketMode && basket.size > 0) {
        indicator.style.display = 'flex';
        count.textContent = basket.size;
    } else {
        indicator.style.display = 'none';
    }
}

function exitBasketMode() {
    isBasketMode = false;
    updateBasketModeUI();
    applyFilters();
}

// Render calendar
function renderCalendar() {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    
    // Update header
    document.getElementById('currentMonth').textContent = 
        currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    
    // Get calendar data
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const prevLastDay = new Date(year, month, 0);
    
    const firstDayOfWeek = firstDay.getDay();
    const daysInMonth = lastDay.getDate();
    const daysInPrevMonth = prevLastDay.getDate();
    
    // Build calendar
    let calendarHTML = '';
    
    // Day headers
    const dayHeaders = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    dayHeaders.forEach(day => {
        calendarHTML += `<div class="calendar-day-header">${day}</div>`;
    });
    
    // Previous month days
    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
        const day = daysInPrevMonth - i;
        calendarHTML += `<div class="calendar-day other-month">${day}</div>`;
    }
    
    // Current month days
    const today = new Date();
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
                ${eventsOnDay.length > 0 ? `<div class="calendar-day-events">${eventsOnDay.length} event${eventsOnDay.length > 1 ? 's' : ''}</div>` : ''}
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
    // Use local date string instead of UTC to avoid timezone issues
    const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    return filteredConcerts.filter(concert => concert.date === dateStr);
}

// Show events for selected date
function showEventsForDate(date) {
    const events = getEventsForDate(date);
    const container = document.getElementById('calendarEvents');
    const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    
    if (events.length === 0) {
        container.innerHTML = `
            <h3>No events on ${date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</h3>
        `;
        return;
    }
    
    container.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
            <h3>Events on ${date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</h3>
            <div style="display: flex; gap: 0.5rem;">
                <button onclick="viewAllEventsOnDate('${dateStr}')" class="view-all-btn" style="padding: 0.5rem 1rem; background: linear-gradient(135deg, #8b5cf6, #ec4899); color: white; border: none; border-radius: 8px; cursor: pointer; font-weight: 600; font-size: 0.875rem;">View All in List</button>
                <button onclick="openInNewTab('${dateStr}')" class="open-tab-btn" style="padding: 0.5rem 1rem; background: transparent; color: #8b5cf6; border: 2px solid #8b5cf6; border-radius: 8px; cursor: pointer; font-weight: 600; font-size: 0.875rem;">Open in New Tab</button>
            </div>
        </div>
        ${events.map(concert => createConcertCard(concert)).join('')}
    `;
}

// Change calendar month
function changeMonth(direction) {
    currentDate.setMonth(currentDate.getMonth() + direction);
    renderCalendar();
}

// Update last updated timestamp
function updateLastUpdated() {
    const now = new Date();
    document.getElementById('lastUpdated').textContent = 
        now.toLocaleDateString('en-US', { 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
}

// Show error message
function showError() {
    const container = document.getElementById('listView');
    container.innerHTML = `
        <div class="empty-state">
            <h3>Error Loading Concerts</h3>
            <p>There was a problem loading the concert data. Please try refreshing the page.</p>
        </div>
    `;
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
