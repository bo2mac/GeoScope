# GeoScope Developer & System Instructions

This document lists the technical setup, API usage agreements, and algorithmic fallback rules for developers and agents maintaining or executing the GeoScope location super-app.

---

## 1. Directory Structure

The project is structured as a client-side Progressive Web App (PWA) using Vite + Vanilla HTML/CSS/JS.

```
GeoScope/
├── index.html          # Core single-page interface & structure
├── index.css           # Vanilla CSS styles following Material Design, responsive layout
├── app.js              # Entry point, orchestrates and mounts the app
├── sw.js               # Service Worker for PWA (offline asset caching)
├── agents/             # Agent logic modules
│   ├── orchestrator.js # GeoScope central orchestrator
│   ├── location.js     # LocationAgent for geocoordinates and name lookup
│   ├── weather.js      # WeatherHarvester for OpenWeatherMap and AQI
│   ├── celestial.js    # CelestialCalculator for TimezoneDB and Sunrise-Sunset
│   └── insight.js      # InsightAgent for Gemini 2.5 Flash API connectivity
└── manifest.json       # Web app manifest for PWA installation
```

---

## 2. API Key Management & Fallbacks

To ensure immediate validation and functionality without forcing users to register for multiple external API keys, GeoScope implements a **Dual Mode System**:

1. **Production Mode (API-Driven)**:
   - Activated when API keys are configured in the Settings Panel.
   - Saves keys securely to browser `localStorage`.
   - **Endpoints**:
     - *GeoNames*: `http://api.geonames.org/searchJSON` and `http://api.geonames.org/timezoneJSON`
     - *OpenWeatherMap*: `https://api.openweathermap.org/data/2.5/weather` and `https://api.openweathermap.org/data/2.5/air_pollution` and `https://api.openweathermap.org/data/2.5/forecast`
     - *TimezoneDB*: `https://api.timezonedb.com/v2.1/get-time-zone`
     - *Sunrise-Sunset*: `https://api.sunrise-sunset.org/json`
     - *Gemini API*: `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?key=YOUR_KEY`
2. **Evaluation Mode (Interactive Mock Fallbacks)**:
   - Activated when specific API keys are absent.
   - Rather than returning hardcoded constants, the app calculates realistic values:
     - *Location*: Automatically falls back to standard coordinates (e.g., if geocoding fails, fallback coordinates based on estimated location or standard capital city centroids).
     - *Weather*: Generates randomized yet seasonally/regionally accurate fluctuations around typical ranges.
     - *Timezone*: Resolves using native browser `Intl.DateTimeFormat().resolvedOptions().timeZone`.
     - *Celestial*: Utilizes local astronomical calculations (e.g., standard solar elevation and lunar phase formulas) based on latitude/longitude and current date.
     - *Gemini*: Connects using a client-side prompt engine if a Gemini Key is provided. If no Gemini Key is provided, simulates a typing/streaming mock text engine that outputs smart insights matching the weather state (in the selected language).

---

## 3. Localization Strategy

Supported languages: Bengali (`bn`), English (`en`), Hindi (`hi`).
All structural cards and text elements must update dynamically upon language selection.

- **Static Localization Matrix**:
  Store UI labels (e.g., "Latitude", "Sunset", "Air Quality", "Search Location") in a local JSON structure.
- **Dynamic Translation Fallback**:
  If a returned API string (e.g., weather description, city name) has no native translation in the local matrix, the `InsightAgent` triggers a quick prompt to `gemini-2.5-flash` to translate the short phrase contextually before dashboard updates.

---

## 4. Multi-Agent Step-by-Step Logic Flow

### STEP 1: INITIALIZATION & PERMISSION LAYER
- UI presents language selector. No geolocation prompts occur yet.
- Once language is selected:
  1. Trigger native geolocation popup.
  2. If allowed: Capture `lat`, `lon`, and `altitude`. Log to operations console.
  3. If denied: Display manual input search bar.
     - Search matches are called via `LocationAgent` geocoder.
     - User selects from dropdown results.
  4. Display **Location Verification Preview** showing the city, country name, and raw coordinates.
  5. User clicks "Confirm Location" to advance.

### STEP 2: PROFILE & MULTI-LOCATION SETUP (V2)
- Present "Sign in with Google" button mock-ups / OAuth2 integration.
- Provide "Track Multiple Places" interface where users can search and add up to 3 secondary cities.
- Secondary locations are stored in `localStorage` list.
- User clicks "Harvest Environmental Data" to advance.

### STEP 3: CONCURRENT DATA HARVESTING
- Central Orchestrator fires 5 fetch requests concurrently:
  - `LocationAgent.fetchDetails(lat, lon)`
  - `WeatherHarvester.fetchCurrent(lat, lon)` & `fetchForecast(lat, lon)` & `fetchAQI(lat, lon)`
  - `CelestialCalculator.fetchTimezone(lat, lon)` & `fetchSolarTimes(lat, lon)`
- The system checks response statuses. If a request fails, it outputs:
  `[TIMESTAMP] WARNING: [AgentName] failed to fetch. Falling back to dynamic calculator/local estimation.`
- Displays a checklist of data streams: "Weather: Synced", "Astronomy: Synced", etc.
- User confirms/proceeds (or it auto-advances on complete sync).

### STEP 4: DASHBOARD RENDER
- Visual elements load using CSS transitions.
- The 3-column layout is initiated.
- **Masonry Layout Rules**:
  - Column 1: Card A (Coordinates) & Card E (5-Day Forecast)
  - Column 2: Card B (Climate Hub) & Card C (Environment Tracker)
  - Column 3: Card D (Celestial Orbit) & Nearby Places Carousel

### STEP 5: AI SMART ALERTS (STREAMED)
- Consolidated data package sent to `InsightAgent`.
- Target language rule: Output must be in selected language (`bn`, `en`, or `hi`).
- System initiates an HTTP POST request to the Gemini API endpoint using a chunked reader:
  - Streams the paragraph overview into the alert panel.
  - Streams exactly 3 bullet points step-by-step.
  - Applies a loading state animation to bullet containers until completely rendered.
