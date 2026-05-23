# GeoScope Multi-Agent Architecture

GeoScope is engineered as a client-side multi-agent system executing within a Progressive Web App (PWA). Each agent behaves as an autonomous unit with a defined responsibility, strict input/output interfaces, and independent state management.

```mermaid
graph TD
    User([User Interaction]) --> Orchestrator[GeoScope Orchestrator]
    Orchestrator --> LocationAgent[LocationAgent]
    LocationAgent --> |Coordinates & Language| Orchestrator
    
    Orchestrator --> WeatherHarvester[WeatherHarvester]
    Orchestrator --> CelestialCalculator[CelestialCalculator]
    
    WeatherHarvester --> |Weather, Forecast & AQI| Orchestrator
    CelestialCalculator --> |Solar, Lunar & Timezone| Orchestrator
    
    Orchestrator --> |Full Aggregated Data| InsightAgent[InsightAgent / AI Assistant]
    InsightAgent --> |Streamed Bullet Alerts & Paragraph| Orchestrator
    
    Orchestrator --> UI[Dashboard View / Console Logs]
```

---

## 1. GeoScope Orchestrator (Central Controller)
- **Role**: Coordinates the entire application lifecycle, handles system-wide state transitions, triggers agent pipelines, and updates the UI components.
- **State Managed**:
  - Current Step (1: Onboarding/Permissions, 2: Profile & Multi-location, 3: Harvesting, 4: Dashboard Active, 5: Alerts Streamed)
  - API configuration keys (stored in `localStorage`)
  - Active Location Context (Primary vs. secondary tracked locations)
  - System logs stream for the Agent Operations Console
- **Key Operations**:
  - `initializeSystem()`: Sets up listeners, checks cached credentials, starts step transitions.
  - `executeHarvestPipeline()`: Runs `WeatherHarvester` and `CelestialCalculator` concurrently once location coordinates are validated.
  - `triggerAIAlerts()`: Feeds consolidated data to `InsightAgent` and establishes stream buffers.

---

## 2. LocationAgent
- **Role**: Acquires, reverse-geocodes, and validates locations. Manages the interface language setting.
- **Inputs**:
  - Language selection: `"en"` | `"bn"` | `"hi"`
  - Geolocation permission decision (Allow / Deny)
  - Text search query string (Manual search fallback)
- **Outputs**:
  - `LocationContext` object:
    ```json
    {
      "id": "primary",
      "lat": 22.5726,
      "lon": 88.3639,
      "name": "Kolkata",
      "country": "IN",
      "countryCode": "IN",
      "language": "bn",
      "altitude": 9.0
    }
    ```
- **External Web APIs**:
  - GeoNames API / OpenStreetMap Nominatim API (for name-to-coordinate geocoding and coordinate-to-name reverse geocoding)
  - Native HTML5 Geolocation API (`navigator.geolocation.getCurrentPosition`)

---

## 3. WeatherHarvester
- **Role**: Gathers and compiles all weather and air quality conditions.
- **Inputs**:
  - `LocationContext` (Latitude, Longitude)
- **Outputs**:
  - `WeatherPayload` object:
    ```json
    {
      "temp": 32.5,
      "tempMin": 28.0,
      "tempMax": 35.0,
      "windSpeed": 4.1,
      "humidity": 78,
      "precipitationProbability": 0.85,
      "aqi": 140,
      "forecast": [
        { "day": "Mon", "temp": 31, "rainRisk": 40, "icon": "rain" },
        ...
      ]
    }
    ```
- **External Web APIs**:
  - OpenWeatherMap Current Weather API (current temperature, wind speed, relative humidity, cloudiness)
  - OpenWeatherMap Air Pollution API (AQI metrics and sub-pollutant categories)
  - OpenWeatherMap 5-Day / 3-Hour Forecast API (extrapolating rain risk and daily temp bounds)

---

## 4. CelestialCalculator
- **Role**: Tracks astronomical positions (Sun & Moon transitions) and resolves localized timezone/DST offsets.
- **Inputs**:
  - `LocationContext` (Latitude, Longitude)
- **Outputs**:
  - `CelestialPayload` object:
    ```json
    {
      "timezone": "Asia/Kolkata",
      "dstOffset": 0,
      "isDST": false,
      "localTime": "2026-05-23T12:46:18",
      "sunrise": "05:02 AM",
      "sunset": "06:12 PM",
      "moonrise": "02:15 PM",
      "moonset": "01:30 AM",
      "moonPhase": 0.25,
      "moonPhaseName": "Waxing Crescent"
    }
    ```
- **External Web APIs**:
  - TimezoneDB API / WorldTimeAPI (for DST offset, timezone string, and verified localized timestamp)
  - Sunrise-Sunset API (for coordinate-specific astronomical solar rises and sets)
  - Client-side Astronomical Math Algorithms (fallback MoonCalc implementation to compute precise lunar phase & rise/set angles dynamically)

---

## 5. InsightAgent (AI Environmental Assistant)
- **Role**: Processes the combined geo-environmental data to formulate actionable, hyper-localized guidance.
- **Inputs**:
  - Merged dashboard payload (`LocationContext` + `WeatherPayload` + `CelestialPayload`)
  - Target language constraint: `"en"` | `"bn"` | `"hi"`
- **Outputs**:
  - Real-time text stream consisting of:
    - 1 synthesized location overview paragraph.
    - Exactly 3 actionable safety/comfort bullet recommendations indexed directly to the gathered stats.
- **External LLM**:
  - Google Gemini 2.5 Flash API (`gemini-2.5-flash`) executing with streaming response chunking.
