// Map View Module
let map = null;
let markers = [];

// Initialize map view
function initMap() {
    if (typeof L === 'undefined') {
        document.getElementById('mapEventCount').textContent = 'Map unavailable. Use List to see all matching events.';
        return;
    }
    if (!map) {
        // Center on Warsaw
        map = L.map('map').setView([52.2297, 21.0122], 12);
        
        // Add dark themed tile layer
        L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
            subdomains: 'abcd',
            maxZoom: 19
        }).addTo(map);
        
        // One date filter for all views. Map controls update the main selector too.
        document.querySelectorAll('.map-date-preset').forEach(btn => {
            btn.addEventListener('click', () => selectDate(btn.dataset.preset === 'all' ? '' : btn.dataset.preset));
        });
        const move = days => selectDate('custom', formatLocalDate(addLocalDays(parseLocalDate(activeRange.from), days)));
        document.getElementById('mapPrevDate').addEventListener('click', () => move(-1));
        document.getElementById('mapNextDate').addEventListener('click', () => move(1));
    }
    const date = document.getElementById('dateFilter');
    document.getElementById('mapPrevDate').disabled = activeRange.from <= clock.date;
    document.getElementById('mapDateDisplay').textContent = date.value === 'custom'
        ? [...new Set([activeRange.from, activeRange.to || 'onwards'])].join(' – ')
        : date.selectedOptions[0]?.textContent || 'All dates';
    document.querySelectorAll('.map-date-preset').forEach(btn =>
        btn.classList.toggle('active', btn.dataset.preset === (date.value || 'all')));
    map.invalidateSize();
    updateMapMarkers();
}

// Update map markers
function updateMapMarkers() {
    if (!map) return;
    
    // Clear existing markers
    markers.forEach(marker => marker.remove());
    markers = [];
    
    // Get concerts to display
    const unmapped = [];
    
    // Group concerts by venue
    const venueMap = new Map();
    
    filteredConcerts.forEach(concert => {
        const name = concert.venueName;
        const coords = concert.coordinates || allVenues.find(v => v.name === name)?.coordinates;
        const latitude = Number(coords?.latitude);
        const longitude = Number(coords?.longitude);
        if (!latitude || !longitude || Math.abs(latitude) > 90 || Math.abs(longitude) > 180 || name === 'Inne (Warszawa)') {
            unmapped.push(concert);
            return;
        }
        if (!venueMap.has(name)) {
            venueMap.set(name, {venue: {name, coordinates: {latitude, longitude}}, concerts: []});
        }
        venueMap.get(name).concerts.push(concert);
    });
    
    // Update map info
    const totalEvents = filteredConcerts.length - unmapped.length;
    const totalVenues = venueMap.size;
    document.getElementById('mapEventCount').textContent = 
        `${totalEvents} mapped · ${totalVenues} venue${totalVenues === 1 ? '' : 's'} · ${unmapped.length} without pins`;
    const details = document.getElementById('unmapped');
    details.hidden = !unmapped.length;
    details.querySelector('summary').textContent = `Events without map coordinates (${unmapped.length})`;
    details.querySelector('div').innerHTML = unmapped.map(c => createConcertCard(c)).join('');
    
    // Create markers for each venue with events
    venueMap.forEach((data, venueName) => {
        const { venue, concerts } = data;
        const { latitude, longitude } = venue.coordinates;
        
        // Create custom marker with event count
        const eventCount = concerts.length;
        const markerColor = eventCount > 5 ? '#ec4899' : '#a78bfa';
        
        const marker = L.circleMarker([latitude, longitude], {
            radius: 8 + Math.min(eventCount * 2, 20),
            fillColor: markerColor,
            color: '#fff',
            weight: 2,
            opacity: 1,
            fillOpacity: 0.8
        }).addTo(map);
        
        // Create popup content
        const popupContent = createPopupContent(venue, concerts);
        marker.bindPopup(popupContent, {
            maxWidth: 300,
            className: 'map-popup'
        });
        
        markers.push(marker);
    });
    
    // Fit map to show all markers if there are any
    if (markers.length > 0) {
        const group = new L.featureGroup(markers);
        map.fitBounds(group.getBounds().pad(0.1), { maxZoom: 15 });
    }
}

// Create popup content for venue
function createPopupContent(venue, concerts) {
    const maxEventsToShow = 5;
    const sortedConcerts = concerts.sort((a, b) => new Date(a.date) - new Date(b.date));
    const eventsToShow = sortedConcerts.slice(0, maxEventsToShow);
    const remainingCount = concerts.length - maxEventsToShow;
    
    const venueName = escapeHtml(venue.name);
    const showVenue = `data-venue="${venueName}" onclick="filterByVenue(this.dataset.venue); map.closePopup();"`;
    let html = `<div class="map-popup-venue clickable" ${showVenue}>${venueName}</div>`;
    
    eventsToShow.forEach(concert => {
        const date = parseLocalDate(concert.ongoing ? concert.endDate : concert.date);
        const formattedDate = date.toLocaleDateString('en-US', { 
            month: 'short', 
            day: 'numeric',
            year: 'numeric'
        });
        
        const genres = Array.isArray(concert.genre) ? concert.genre.join(', ') : concert.genre || '';
        const concertId = getConcertId(concert);
        const isInBasket = basket.has(concertId);
        const calendarUrl = getGoogleCalendarUrl({ ...concert, date: displayDay(concert) });
        
        html += `
            <div class="map-popup-event">
                <input type="checkbox" class="map-popup-checkbox" 
                       data-concert-id="${concertId}" 
                       ${isInBasket ? 'checked' : ''}
                       onchange="toggleBasket('${concertId}', this.checked)"
                       title="Add to basket">
                <div class="map-popup-event-content">
                    <div class="map-popup-event-name">${escapeHtml(concert.name)}${concert.free ? ' · Free' : ''}</div>
                    <div class="map-popup-event-date">${concert.ongoing ? 'Until ' : ''}${formattedDate} ${concert.time}</div>
                    ${genres ? `<div class="map-popup-event-genre">${escapeHtml(genres)}</div>` : ''}
                    <a href="${calendarUrl}" target="_blank" class="map-popup-calendar-btn" onclick="event.stopPropagation();" title="Add to Google Calendar">
                        📅 Add to Calendar
                    </a>
                </div>
            </div>
        `;
    });
    
    if (remainingCount > 0) {
        html += `<div class="map-popup-more clickable" ${showVenue}>+ ${remainingCount} more event${remainingCount !== 1 ? 's' : ''}</div>`;
    }
    
    return html;
}

// Update checkboxes in open popups when basket changes
function updateMapPopupCheckboxes() {
    // Update all checkboxes in currently visible popups
    document.querySelectorAll('.map-popup-checkbox').forEach(checkbox => {
        const concertId = checkbox.dataset.concertId;
        checkbox.checked = basket.has(concertId);
    });
}

// Cleanup map when switching views
function cleanupMap() {
    // Map stays initialized, just hidden
}
