// Map View Module
let map = null;
let markers = [];
let currentMapFilter = 'all';
let currentMapDate = null; // For specific date scrolling

// Initialize map view
function initMap() {
    if (!map) {
        // Center on Warsaw
        map = L.map('map').setView([52.2297, 21.0122], 12);
        
        // Add dark themed tile layer
        L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
            subdomains: 'abcd',
            maxZoom: 19
        }).addTo(map);
        
        // Setup date preset buttons
        document.querySelectorAll('.map-date-preset').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const preset = e.target.dataset.preset;
                currentMapFilter = preset;
                currentMapDate = null; // Clear specific date when using presets
                updateMapDateDisplay();
                updateMapMarkers();
                
                // Update active state
                document.querySelectorAll('.map-date-preset').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
            });
        });
        
        // Setup date navigation buttons
        document.getElementById('mapPrevDate').addEventListener('click', () => {
            if (currentMapFilter === 'all') {
                // Switch to today mode when starting to navigate
                currentMapFilter = 'specific_date';
                currentMapDate = new Date();
                currentMapDate.setHours(0, 0, 0, 0);
            }
            
            // Go to previous day
            if (!currentMapDate) {
                currentMapDate = new Date();
                currentMapDate.setHours(0, 0, 0, 0);
            }
            currentMapDate.setDate(currentMapDate.getDate() - 1);
            currentMapFilter = 'specific_date';
            
            updateMapDateDisplay();
            updateMapMarkers();
            clearPresetSelection();
        });
        
        document.getElementById('mapNextDate').addEventListener('click', () => {
            if (currentMapFilter === 'all') {
                // Switch to today mode when starting to navigate
                currentMapFilter = 'specific_date';
                currentMapDate = new Date();
                currentMapDate.setHours(0, 0, 0, 0);
            }
            
            // Go to next day
            if (!currentMapDate) {
                currentMapDate = new Date();
                currentMapDate.setHours(0, 0, 0, 0);
            }
            currentMapDate.setDate(currentMapDate.getDate() + 1);
            currentMapFilter = 'specific_date';
            
            updateMapDateDisplay();
            updateMapMarkers();
            clearPresetSelection();
        });
        
        // Set default to "All Dates"
        document.querySelector('[data-preset="all"]').classList.add('active');
    }
    
    // Update markers when map view is shown
    updateMapDateDisplay();
    updateMapMarkers();
    
    // Refresh map size after a brief delay to ensure proper rendering
    setTimeout(() => {
        map.invalidateSize();
    }, 100);
}

// Update date display text
function updateMapDateDisplay() {
    const displayEl = document.getElementById('mapDateDisplay');
    
    if (currentMapFilter === 'specific_date' && currentMapDate) {
        const options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' };
        displayEl.textContent = currentMapDate.toLocaleDateString('en-US', options);
    } else if (currentMapFilter === 'today') {
        displayEl.textContent = '📅 Today';
    } else if (currentMapFilter === 'tomorrow') {
        displayEl.textContent = '📅 Tomorrow';
    } else if (currentMapFilter === 'this_weekend') {
        displayEl.textContent = '📅 This Weekend';
    } else if (currentMapFilter === 'this_week') {
        displayEl.textContent = '📅 This Week';
    } else if (currentMapFilter === 'this_month') {
        displayEl.textContent = '📅 This Month';
    } else {
        displayEl.textContent = '📅 All Dates';
    }
}

// Clear preset button selection
function clearPresetSelection() {
    document.querySelectorAll('.map-date-preset').forEach(b => b.classList.remove('active'));
}

// Get filtered concerts for map based on date filter
function getFilteredConcertsForMap() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    return filteredConcerts.filter(concert => {
        const concertDate = new Date(concert.date);
        concertDate.setHours(0, 0, 0, 0);
        
        switch (currentMapFilter) {
            case 'specific_date':
                if (!currentMapDate) return true;
                return concertDate.getTime() === currentMapDate.getTime();
            
            case 'today':
                return concertDate.getTime() === today.getTime();

            case 'tomorrow': {
                const tomorrow = new Date(today);
                tomorrow.setDate(tomorrow.getDate() + 1);
                return concertDate.getTime() === tomorrow.getTime();
            }

            case 'this_weekend': {
                if (typeof getThisWeekendRange === 'function') {
                    const { from, to } = getThisWeekendRange(today);
                    return concertDate >= from && concertDate <= to;
                }
                return true;
            }
            
            case 'this_week': {
                const weekEnd = new Date(today);
                weekEnd.setDate(weekEnd.getDate() + 7);
                return concertDate >= today && concertDate <= weekEnd;
            }
            
            case 'this_month':
                const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0);
                return concertDate >= today && concertDate <= monthEnd;
            
            case 'next_month':
                const nextMonthStart = new Date(today.getFullYear(), today.getMonth() + 1, 1);
                const nextMonthEnd = new Date(today.getFullYear(), today.getMonth() + 2, 0);
                return concertDate >= nextMonthStart && concertDate <= nextMonthEnd;
            
            case 'all':
            default:
                return true;
        }
    });
}

// Update map markers
function updateMapMarkers() {
    if (!map) return;
    
    // Clear existing markers
    markers.forEach(marker => marker.remove());
    markers = [];
    
    // Get concerts to display
    const mapConcerts = getFilteredConcertsForMap();
    
    // Group concerts by venue
    const venueMap = new Map();
    
    mapConcerts.forEach(concert => {
        // Find venue data from allVenues
        const venueData = allVenues.find(v => v.name === concert.venueName);
        
        if (venueData && venueData.coordinates) {
            const venueKey = concert.venueName;
            
            if (!venueMap.has(venueKey)) {
                venueMap.set(venueKey, {
                    venue: venueData,
                    concerts: []
                });
            }
            
            venueMap.get(venueKey).concerts.push(concert);
        }
    });
    
    // Update map info
    const totalEvents = mapConcerts.length;
    const totalVenues = venueMap.size;
    document.getElementById('mapEventCount').textContent = 
        `${totalEvents} event${totalEvents !== 1 ? 's' : ''} at ${totalVenues} venue${totalVenues !== 1 ? 's' : ''}`;
    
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
        map.fitBounds(group.getBounds().pad(0.1));
    }
}

// Create popup content for venue
function createPopupContent(venue, concerts) {
    const maxEventsToShow = 5;
    const sortedConcerts = concerts.sort((a, b) => new Date(a.date) - new Date(b.date));
    const eventsToShow = sortedConcerts.slice(0, maxEventsToShow);
    const remainingCount = concerts.length - maxEventsToShow;
    
    const venueName = venue.name.replace(/'/g, "\\'");
    let html = `<div class="map-popup-venue" onclick="filterByVenue('${venueName}'); document.querySelector('.leaflet-popup-close-button').click();" style="cursor: pointer;" title="Click to filter by ${venue.name}">${venue.name}</div>`;
    
    eventsToShow.forEach(concert => {
        const date = new Date(concert.date);
        const formattedDate = date.toLocaleDateString('en-US', { 
            month: 'short', 
            day: 'numeric',
            year: 'numeric'
        });
        
        const genres = Array.isArray(concert.genre) ? concert.genre.join(', ') : concert.genre || '';
        const concertId = getConcertId(concert);
        const isInBasket = basket.has(concertId);
        const calendarUrl = getGoogleCalendarUrl(concert);
        
        html += `
            <div class="map-popup-event">
                <input type="checkbox" class="map-popup-checkbox" 
                       data-concert-id="${concertId}" 
                       ${isInBasket ? 'checked' : ''}
                       onchange="toggleBasket('${concertId}', this.checked)"
                       title="Add to basket">
                <div class="map-popup-event-content">
                    <div class="map-popup-event-name">${concert.name}</div>
                    <div class="map-popup-event-date">📅 ${formattedDate}</div>
                    ${genres ? `<div class="map-popup-event-genre">🎵 ${genres}</div>` : ''}
                    <a href="${calendarUrl}" target="_blank" class="map-popup-calendar-btn" onclick="event.stopPropagation();" title="Add to Google Calendar">
                        📅 Add to Calendar
                    </a>
                </div>
            </div>
        `;
    });
    
    if (remainingCount > 0) {
        const venueName = venue.name.replace(/'/g, "\\'");
        html += `<div class="map-popup-more" onclick="filterByVenue('${venueName}'); document.querySelector('.leaflet-popup-close-button').click();" style="cursor: pointer;" title="Click to filter by ${venue.name}">+ ${remainingCount} more event${remainingCount !== 1 ? 's' : ''}</div>`;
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
