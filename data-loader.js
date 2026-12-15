// Concert data loader - works with both file:// and http://
// Handles CORS issues when opening index.html directly from file system

async function loadConcertData() {
    const datasets = [];
    
    // Check if we have embedded data (from venue-data.js files)
    if (window.PROGRESJA_DATA) {
        console.log('Loaded Progresja data');
        datasets.push(window.PROGRESJA_DATA);
    }
    
    if (window.HYDROZAGADKA_DATA) {
        console.log('Loaded Hydrozagadka data');
        datasets.push(window.HYDROZAGADKA_DATA);
    }
    
    if (window.PROXIMA_DATA) {
        console.log('Loaded Proxima data');
        datasets.push(window.PROXIMA_DATA);
    }
    
    if (window.CHMURY_DATA) {
        console.log('Loaded Chmury data');
        datasets.push(window.CHMURY_DATA);
    }
    
    if (window.CHODNA25_DATA) {
        console.log('Loaded Chłodna25 data');
        datasets.push(window.CHODNA25_DATA);
    }
    
    if (window.NIEBO_DATA) {
        console.log('Loaded Niebo data');
        datasets.push(window.NIEBO_DATA);
    }
    
    if (window.ODESSA_DATA) {
        console.log('Loaded Odessa data');
        datasets.push(window.ODESSA_DATA);
    }
    
    if (window.PALLADIUM_DATA) {
        console.log('Loaded Palladium data');
        datasets.push(window.PALLADIUM_DATA);
    }
    
    if (window.SPATIF_DATA) {
        console.log('Loaded Spatif data');
        datasets.push(window.SPATIF_DATA);
    }
    
    if (window.STODOLA_DATA) {
        console.log('Loaded Stodoła data');
        datasets.push(window.STODOLA_DATA);
    }
    
    if (window.TORWAR_DATA) {
        console.log('Loaded Torwar data');
        datasets.push(window.TORWAR_DATA);
    }
    
    if (window.VOODOO_DATA) {
        console.log('Loaded Voodoo data');
        datasets.push(window.VOODOO_DATA);
    }
    
    if (window.HYBRYDY_DATA) {
        console.log('Loaded Hybrydy data');
        datasets.push(window.HYBRYDY_DATA);
    }
    
    if (window.LOTNISKO_BEMOWO_DATA) {
        console.log('Loaded Lotnisko Bemowo data');
        datasets.push(window.LOTNISKO_BEMOWO_DATA);
    }
    
    if (window.NARODOWY_DATA) {
        console.log('Loaded Stadion Narodowy data');
        datasets.push(window.NARODOWY_DATA);
    }
    
    if (window.TOR_SLUZEWIEC_DATA) {
        console.log('Loaded Tor Służewiec data');
        datasets.push(window.TOR_SLUZEWIEC_DATA);
    }
    
    if (window.BARDZO_BARDZO_DATA) {
        console.log('Loaded Bardzo Bardzo data');
        datasets.push(window.BARDZO_BARDZO_DATA);
    }
    
    if (window.KLUB_POTOK_DATA) {
        console.log('Loaded Klub Potok data');
        datasets.push(window.KLUB_POTOK_DATA);
    }
    
    if (window.PLAC_DEFILAD_DATA) {
        console.log('Loaded Plac Defilad data');
        datasets.push(window.PLAC_DEFILAD_DATA);
    }
    
    if (window.ARENA_URSYNOW_DATA) {
        console.log('Loaded Arena Ursynow data');
        datasets.push(window.ARENA_URSYNOW_DATA);
    }
    
    if (window.BULWARY_WISLANE_DATA) {
        console.log('Loaded Bułwary Wiślane data');
        datasets.push(window.BULWARY_WISLANE_DATA);
    }
    
    if (window.KONESER_DATA) {
        console.log('Loaded Koneser data');
        datasets.push(window.KONESER_DATA);
    }
    
    if (window.MLODSZA_SIOSTRA_DATA) {
        console.log('Loaded Młodsza Siostra data');
        datasets.push(window.MLODSZA_SIOSTRA_DATA);
    }
    
    if (window.NOWY_SWIAT_MUZYKI_DATA) {
        console.log('Loaded Nowy Świat Muzyki data');
        datasets.push(window.NOWY_SWIAT_MUZYKI_DATA);
    }
    
    if (window.PARK_SOWINSKIEGO_DATA) {
        console.log('Loaded Park Sowińskiego data');
        datasets.push(window.PARK_SOWINSKIEGO_DATA);
    }
    
    if (window.ROMA_DATA) {
        console.log('Loaded Roma data');
        datasets.push(window.ROMA_DATA);
    }
    
    if (window.STUDIO_LUTOSLAWSKIEGO_DATA) {
        console.log('Loaded Studio Lutosławskiego data');
        datasets.push(window.STUDIO_LUTOSLAWSKIEGO_DATA);
    }
    
    if (window.PARK_SZCZESLIWICKI_DATA) {
        console.log('Loaded Park Szczęśliwicki data');
        datasets.push(window.PARK_SZCZESLIWICKI_DATA);
    }
    
    if (window.PRAGA_CENTRUM_DATA) {
        console.log('Loaded Praga Centrum data');
        datasets.push(window.PRAGA_CENTRUM_DATA);
    }
    
    if (window.PROM_KULTURY_DATA) {
        console.log('Loaded Prom Kultury data');
        datasets.push(window.PROM_KULTURY_DATA);
    }
    
    if (window.EXPOXXI_DATA) {
        console.log('Loaded EXPO XXI data');
        datasets.push(window.EXPOXXI_DATA);
    }
    
    if (window.PTAK_EXPO_DATA) {
        console.log('Loaded PTAK Expo data');
        datasets.push(window.PTAK_EXPO_DATA);
    }
    
    if (window.GLOBAL_EXPO_DATA) {
        console.log('Loaded Global Expo data');
        datasets.push(window.GLOBAL_EXPO_DATA);
    }
    
    if (window.HALA_KOLO_DATA) {
        console.log('Loaded Hala Koło data');
        datasets.push(window.HALA_KOLO_DATA);
    }
    
    if (window.HALA_REDUTA_DATA) {
        console.log('Loaded Hala Reduta data');
        datasets.push(window.HALA_REDUTA_DATA);
    }
    
    if (window.PKIN_DATA) {
        console.log('Loaded PKiN data');
        datasets.push(window.PKIN_DATA);
    }
    
    if (window.ELEKTROWNIA_POWISLE_DATA) {
        console.log('Loaded Elektrownia Powiśle data');
        datasets.push(window.ELEKTROWNIA_POWISLE_DATA);
    }
    
    if (window.SOHO_FACTORY_DATA) {
        console.log('Loaded Soho Factory data');
        datasets.push(window.SOHO_FACTORY_DATA);
    }
    
    if (window.ILUZJON_DATA) {
        console.log('Loaded Iluzjon data');
        datasets.push(window.ILUZJON_DATA);
    }
    
    if (window.POLIN_DATA) {
        console.log('Loaded POLIN data');
        datasets.push(window.POLIN_DATA);
    }

    if (window.LOT_KINO_LETNIE_DATA) {
        console.log('Loaded LOT Kino Letnie data');
        datasets.push(window.LOT_KINO_LETNIE_DATA);
    }

    if (window.SCENA_RELAX_DATA) {
        console.log('Loaded Scena Relax data');
        datasets.push(window.SCENA_RELAX_DATA);
    }

    if (window.MECHANIK_DATA) {
        console.log('Loaded Klub Mechanik data');
        datasets.push(window.MECHANIK_DATA);
    }

    for (const data of [
        window.PARDON_TO_TU_DATA, window.BIG_BOOK_CAFE_DATA, window.BIG_BOOK_CAFE_MDM_DATA,
        window.KOPERNIK_DATA, window.FABRYKA_NORBLINA_DATA, window.DSH_DATA, window.ZODIAK_DATA, window.BOK_DATA
    ]) {
        if (data) datasets.push(data);
    }

    if (window.INNE_WARSZAWA_DATA) {
        console.log('Loaded Inne Warszawa data');
        datasets.push(window.INNE_WARSZAWA_DATA);
    }
    
    // If we have embedded data, use it
    if (datasets.length > 0) {
        console.log(`Using ${datasets.length} embedded venue dataset(s)`);
        return datasets;
    }
    
    // Try to fetch JSON files (works on servers/GitHub Pages)
    const jsonFiles = [
        'progresja_concerts.json', 
        'hydrozagadka.json', 
        'proxima.json', 
        'chmury.json',
        'chłodna25.json',
        'niebo.json',
        'odessa.json',
        'palladium.json',
        'spatif.json',
        'stodoła.json',
        'torwar.json',
        'voodoo.json',
        'hybdrydy.json',
        'lotnisko-bemowo.json',
        'narodowy.json',
        'tor-sluzewiec.json',
        'bardzo-bardzo.json',
        'klub-potok.json',
        'plac-defilad.json',
        'arena-ursynow.json',
        'bulwary-wislane.json',
        'koneser.json',
        'mlodsza-siostra.json',
        'nowy-swiat-muzyki.json',
        'park-sowinskiego.json',
        'roma.json',
        'studio-lutoslawskiego.json',
        'park-szczesliwicki.json',
        'praga-centrum.json',
        'prom-kultury.json',
        'expoxxi.json',
        'ptak-expo.json',
        'global-expo.json',
        'hala-kolo.json',
        'hala-reduta.json',
        'pkin.json',
        'elektrownia-powisle.json',
        'soho-factory.json',
        'iluzjon.json',
        'polin.json',
        'lot-kino-letnie.json',
        'scena-relax.json',
        'mechanik.json',
        'pardon-to-tu.json',
        'big-book-cafe.json',
        'big-book-cafe-mdm.json',
        'kopernik.json',
        'fabryka-norblina.json',
        'dsh.json',
        'zodiak.json',
        'bok.json',
        'inne-warszawa.json'
    ];
    
    const root = window.document?.body?.dataset.root || '';
    for (const file of jsonFiles) {
        try {
            const response = await fetch(root + file);
            if (response.ok) {
                const data = await response.json();
                console.log(`Fetched ${file}`);
                datasets.push(data);
            }
        } catch (e) {
            console.log(`Failed to fetch ${file}:`, e.message);
        }
    }
    
    if (datasets.length === 0) {
        console.error('No concert data available!');
    }
    
    return datasets;
}
