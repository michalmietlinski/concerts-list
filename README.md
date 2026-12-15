# Warsaw Concerts Calendar 🎵

A beautiful, interactive concert calendar for Warsaw venues.

## Features

- 🔍 **Smart Search** - Search by artist, genre, or venue
- 🎪 **Multi-Venue Support** - View concerts from multiple venues in one place
- 📅 **Calendar View** - Browse concerts by month with interactive calendar
- 📋 **List View** - Detailed list with all concert information
- 🏷️ **Filters** - Filter by venue, genre, status, and date range
- 📱 **Responsive** - Works on desktop, tablet, and mobile

## Quick Start

### Option 1: Open Directly (Easiest)
Open `index.html` or any generated listing in `miejsca/` or `wydarzenia/`.
The HTML contains dates, venues and links without JavaScript. With JavaScript,
the same page gets live filters, calendar, language selection and basket.

### Rebuild the static site
Use Node.js 20+ from the project root. No `npm install`, network access, or server is needed.

```bash
npm run build   # generate HTML and sitemap.xml using today's date in Warsaw
npm run check   # verify the generated files are current without modifying them
```

Edit `_templates/index.html` rather than the generated pages. `build.mjs` uses the
public `*-data.js` files and the same event and date functions as the browser.
Rebuild after data or template changes, and before publishing to roll over
date-sensitive listings (e.g. the weekend). The live interface recalculates dates
on opening the page, but HTML snapshots stay at the last build date.
Commit the regenerated `index.html`, `miejsca/`, `wydarzenia/` and `sitemap.xml`
along with source changes. Only nonempty pages are linked. A rebuild removes
obsolete generated listings, never historical event data.

### Option 2: Local Development Server (Recommended)
For the best experience, run a local web server:

**Using Python:**
```bash
python -m http.server 8000
```

**Using Node.js:**
```bash
npx serve
```

Then open http://localhost:8000 in your browser.

### Option 3: Deploy to GitHub Pages
1. Push this repository to GitHub
2. Go to Settings → Pages
3. Select your branch and save
4. Your site will be live at `https://yourusername.github.io/repo-name/`

## File Structure

```
concerts/
├── index.html              # Main HTML page
├── styles.css              # Styling
├── app.js                  # Main application logic
├── data-loader.js          # Data loading (handles CORS)
├── progresja_concerts.json # Progresja concert data (JSON format)
├── progresja-data.js       # Progresja concert data (JS format)
├── hydrozagadka.json       # Hydrozagadka concert data (JSON format)
├── hydrozagadka-data.js    # Hydrozagadka concert data (JS format)
├── proxima.json            # Proxima concert data (JSON format)
├── proxima-data.js         # Proxima concert data (JS format)
├── chmury.json             # Chmury concert data (JSON format)
├── chmury-data.js          # Chmury concert data (JS format)
├── chłodna25.json          # Chłodna25 concert data (JSON format)
├── chłodna25-data.js       # Chłodna25 concert data (JS format)
├── niebo.json              # Niebo concert data (JSON format)
├── niebo-data.js           # Niebo concert data (JS format)
├── odessa.json             # Odessa concert data (JSON format)
├── odessa-data.js          # Odessa concert data (JS format)
├── palladium.json          # Palladium concert data (JSON format)
├── palladium-data.js       # Palladium concert data (JS format)
├── spatif.json             # Spatif concert data (JSON format)
├── spatif-data.js          # Spatif concert data (JS format)
├── stodoła.json            # Stodoła concert data (JSON format)
├── stodoła-data.js         # Stodoła concert data (JS format)
├── torwar.json             # Torwar concert data (JSON format)
├── torwar-data.js          # Torwar concert data (JS format)
├── voodoo.json             # Voodoo concert data (JSON format)
├── voodoo-data.js          # Voodoo concert data (JS format)
├── hybdrydy.json           # Hybrydy concert data (JSON format)
├── hybdrydy-data.js        # Hybrydy concert data (JS format)
├── lotnisko-bemowo.json    # Lotnisko Bemowo concert data (JSON format)
├── lotnisko-bemowo-data.js # Lotnisko Bemowo concert data (JS format)
├── narodowy.json           # Stadion Narodowy concert data (JSON format)
├── narodowy-data.js        # Stadion Narodowy concert data (JS format)
├── tor-sluzewiec.json      # Tor Służewiec concert data (JSON format)
├── tor-sluzewiec-data.js   # Tor Służewiec concert data (JS format)
├── bardzo-bardzo.json      # Bardzo Bardzo concert data (JSON format)
├── bardzo-bardzo-data.js   # Bardzo Bardzo concert data (JS format)
├── klub-potok.json         # Klub Potok concert data (JSON format)
├── klub-potok-data.js      # Klub Potok concert data (JS format)
├── plac-defilad.json       # Plac Defilad concert data (JSON format)
├── plac-defilad-data.js    # Plac Defilad concert data (JS format)
├── arena-ursynow.json      # Arena Ursynow concert data (JSON format)
├── arena-ursynow-data.js   # Arena Ursynow concert data (JS format)
├── bulwary-wislane.json    # Bułwary Wiślane concert data (JSON format)
├── bulwary-wislane-data.js # Bułwary Wiślane concert data (JS format)
├── koneser.json            # Koneser concert data (JSON format)
├── koneser-data.js         # Koneser concert data (JS format)
├── mlodsza-siostra.json    # Młodsza Siostra concert data (JSON format)
├── mlodsza-siostra-data.js # Młodsza Siostra concert data (JS format)
├── nowy-swiat-muzyki.json  # Nowy Świat Muzyki concert data (JSON format)
├── nowy-swiat-muzyki-data.js # Nowy Świat Muzyki concert data (JS format)
├── park-sowinskiego.json   # Park Sowińskiego concert data (JSON format)
├── park-sowinskiego-data.js # Park Sowińskiego concert data (JS format)
├── roma.json               # Roma concert data (JSON format)
├── roma-data.js            # Roma concert data (JS format)
├── studio-lutoslawskiego.json # Studio Lutosławskiego concert data (JSON format)
├── studio-lutoslawskiego-data.js # Studio Lutosławskiego concert data (JS format)
├── cos-torwar-2.json       # COŚ Torwar 2 concert data (JSON format)
├── cos-torwar-2-data.js    # COŚ Torwar 2 concert data (JS format)
├── park-szczesliwicki.json # Park Szczęśliwicki concert data (JSON format)
├── park-szczesliwicki-data.js # Park Szczęśliwicki concert data (JS format)
├── praga-centrum.json      # Praga Centrum concert data (JSON format)
├── praga-centrum-data.js   # Praga Centrum concert data (JS format)
├── prom-kultury.json       # Prom Kultury concert data (JSON format)
├── prom-kultury-data.js    # Prom Kultury concert data (JS format)
├── expoxxi.json            # EXPO XXI concert data (JSON format)
├── expoxxi-data.js         # EXPO XXI concert data (JS format)
├── ptak-expo.json          # PTAK Expo concert data (JSON format)
├── ptak-expo-data.js       # PTAK Expo concert data (JS format)
├── global-expo.json        # Global Expo concert data (JSON format)
├── global-expo-data.js     # Global Expo concert data (JS format)
├── hala-kolo.json          # Hala Koło concert data (JSON format)
├── hala-kolo-data.js       # Hala Koło concert data (JS format)
├── hala-reduta.json        # Hala Reduta concert data (JSON format)
├── hala-reduta-data.js     # Hala Reduta concert data (JS format)
├── hala-ursynow.json       # Hala Ursynów concert data (JSON format)
├── hala-ursynow-data.js    # Hala Ursynów concert data (JS format)
├── pkin.json               # PKiN concert data (JSON format)
├── pkin-data.js            # PKiN concert data (JS format)
├── elektrownia-powisle.json # Elektrownia Powiśle concert data (JSON format)
├── elektrownia-powisle-data.js # Elektrownia Powiśle concert data (JS format)
├── soho-factory.json       # Soho Factory concert data (JSON format)
├── soho-factory-data.js    # Soho Factory concert data (JS format)
├── iluzjon.json            # Kino Iluzjon concert data (JSON format)
├── iluzjon-data.js         # Kino Iluzjon concert data (JS format)
├── polin.json              # Muzeum POLIN concert data (JSON format)
├── polin-data.js           # Muzeum POLIN concert data (JS format)
└── README.md               # This file
```

## Adding New Venues

When you create a new venue JSON file, you need to convert it to JavaScript format for local file:// usage:

**PowerShell:**
```powershell
echo "window.VENUE_NAME_DATA = " > venue-name-data.js
Get-Content venue-name.json | Add-Content venue-name-data.js
echo ";" | Add-Content venue-name-data.js
```

**Or one-liner:**
```powershell
powershell "echo 'window.VENUE_NAME_DATA = ' > venue-name-data.js; Get-Content venue-name.json | Add-Content venue-name-data.js; echo ';' | Add-Content venue-name-data.js"
```

Then update the following:

1. **data-loader.js** - Add your venue data variable:
```javascript
if (window.VENUE_NAME_DATA) {
    console.log('Loaded Venue Name data');
    datasets.push(window.VENUE_NAME_DATA);
}
```

2. **_templates/index.html** - Add the script tag before `data-loader.js`:
```html
<script src="{{root}}venue-name-data.js"></script>
```

3. **app.js** - Assign the venue a new, stable `VENUE_CODES` entry for basket links.
4. Run `npm run build` and `npm run check`.

## JSON Structure

Each venue JSON file should follow this structure:

```json
{
  "venue": {
    "name": "Venue Name",
    "location": "Warsaw, Poland",
    "address": "Full Address",
    "website": "https://venue-website.com"
  },
  "concerts": [
    {
      "id": 1,
      "name": "Artist Name",
      "date": "2026-07-28",
      "time": "20:00",
      "venue": "Stage Name",
      "genre": ["Rock", "Alternative"],
      "status": "on_sale",
      "tags": ["recommended"],
      "url": "https://venue.com/event-link",
      "priceFrom": "100 PLN"
    }
  ]
}
```

## Technologies Used

- Vanilla JavaScript (no frameworks)
- CSS3 with modern features
- Google Fonts (Poppins & Inter)
- Responsive design with CSS Grid and Flexbox

## Browser Compatibility

- Chrome/Edge 90+
- Firefox 88+
- Safari 14+

## CORS Note

When opening `index.html` directly from your file system (`file://` protocol), browsers block fetch requests for security. This project includes `progresja-data.js` which embeds the JSON data as JavaScript to work around this limitation. When deployed to a web server or GitHub Pages, it will use the JSON files directly.

## License

This is a personal project for tracking concerts in Warsaw.

## Credits

Data sourced from official venue websites and event pages.
