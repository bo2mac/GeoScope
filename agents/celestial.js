/**
 * GeoScope CelestialCalculator
 * Tracks Sunrise/Sunset times, timezone offsets, daylight savings (DST),
 * local times, and computes Moon phase / Moonrise/Moonset.
 */

export class CelestialCalculator {
  constructor(orchestrator) {
    this.orchestrator = orchestrator;
  }

  async fetchCelestialData(lat, lon) {
    const tzKey = this.orchestrator.getApiKey('timezone');
    const isEvaluation = this.orchestrator.isEvaluationMode();

    this.orchestrator.log('CelestialCalculator', `Resolving solar cycles and timezone metrics for coordinates (${lat.toFixed(4)}, ${lon.toFixed(4)})...`);

    // Let's build concurrent fetches for Timezone and Sunrise/Sunset
    // Sunrise/Sunset API is free and does not require keys.
    const solarUrl = `https://api.sunrise-sunset.org/json?lat=${lat}&lng=${lon}&formatted=0`;
    
    let tzPromise;
    if (!isEvaluation && tzKey) {
      tzPromise = fetch(`https://api.timezonedb.com/v2.1/get-time-zone?key=${tzKey}&format=json&by=position&lat=${lat}&lng=${lon}`)
        .then(r => r.ok ? r.json() : Promise.reject('TimezoneDB Error'));
    } else {
      // Fallback: Use WorldTimeAPI or direct local system timezone
      const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      tzPromise = fetch(`https://worldtimeapi.org/api/timezone/${localTz}`)
        .then(r => r.ok ? r.json() : Promise.reject('WorldTimeAPI Error'))
        .catch(() => {
          // Double fallback if offline or API blocked
          const now = new Date();
          const offsetMinutes = -now.getTimezoneOffset();
          const offsetHours = Math.floor(offsetMinutes / 60);
          const offsetSign = offsetHours >= 0 ? '+' : '-';
          return {
            zoneName: localTz,
            gmtOffset: offsetMinutes * 60,
            dst: now.toString().includes('Daylight') ? '1' : '0',
            formatted: now.toISOString().replace('T', ' ').substring(0, 19)
          };
        });
    }

    const [solarRes, tzRes] = await Promise.allSettled([
      fetch(solarUrl).then(r => r.ok ? r.json() : Promise.reject('Sunrise-Sunset API Error')),
      tzPromise
    ]);

    let celestialPayload = {
      timezone: 'UTC',
      dstOffset: 0,
      isDST: false,
      localTime: new Date().toISOString(),
      sunrise: '06:00 AM',
      sunset: '06:00 PM',
      moonrise: '06:00 PM',
      moonset: '06:00 AM',
      moonPhase: 0.5,
      moonPhaseName: 'Full Moon'
    };

    // 1. Process Timezone / DST
    if (tzRes.status === 'fulfilled') {
      const data = tzRes.value;
      celestialPayload.timezone = data.zoneName || data.timezone || 'UTC';
      
      // Handle TimezoneDB structure
      if (data.gmtOffset !== undefined) {
        celestialPayload.dstOffset = data.dst === '1' ? 3600 : 0;
        celestialPayload.isDST = data.dst === '1';
        celestialPayload.localTime = data.formatted || new Date().toISOString();
      } 
      // Handle WorldTimeAPI structure
      else if (data.utc_offset !== undefined) {
        celestialPayload.isDST = data.dst || false;
        celestialPayload.dstOffset = data.dst ? 3600 : 0;
        celestialPayload.localTime = data.datetime || new Date().toISOString();
      }
      this.orchestrator.log('CelestialCalculator', `[Timezone] Synced. Active Zone: ${celestialPayload.timezone}, DST: ${celestialPayload.isDST ? 'Active' : 'Inactive'}`);
    } else {
      this.orchestrator.log('CelestialCalculator', 'Timezone resolution failed. Fetching system fallback timezone.', 'warning');
      const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      celestialPayload.timezone = localTz;
      celestialPayload.localTime = new Date().toISOString();
    }

    // 2. Process Solar Sunrise/Sunset
    if (solarRes.status === 'fulfilled') {
      const data = solarRes.value;
      if (data.status === 'OK') {
        // Parse UTC ISO times to local timezone times
        const utcSunrise = new Date(data.results.sunrise);
        const utcSunset = new Date(data.results.sunset);
        
        celestialPayload.sunrise = this.formatToLocalTimeString(utcSunrise, celestialPayload.timezone);
        celestialPayload.sunset = this.formatToLocalTimeString(utcSunset, celestialPayload.timezone);
        this.orchestrator.log('CelestialCalculator', `[Sunrise/Sunset] Synced. Sunrise: ${celestialPayload.sunrise}, Sunset: ${celestialPayload.sunset}`);
      } else {
        this.orchestrator.log('CelestialCalculator', `Sunrise-Sunset API responded with status ${data.status}. Generating defaults.`, 'warning');
        celestialPayload.sunrise = '05:45 AM';
        celestialPayload.sunset = '06:15 PM';
      }
    } else {
      this.orchestrator.log('CelestialCalculator', `Failed to retrieve solar cycles: ${solarRes.reason}. Estimating cycles based on latitude.`, 'warning');
      // Latitudes farther from equator fluctuate solar times
      const offsetFactor = Math.sin(lat * Math.PI / 180) * 2; // Hours offset
      const riseHour = 6 - offsetFactor;
      const setHour = 18 + offsetFactor;
      celestialPayload.sunrise = `${Math.floor(riseHour).toString().padStart(2, '0')}:${Math.round((riseHour % 1) * 60).toString().padStart(2, '0')} AM`;
      celestialPayload.sunset = `${Math.floor(setHour - 12).toString().padStart(2, '0')}:${Math.round((setHour % 1) * 60).toString().padStart(2, '0')} PM`;
    }

    // 3. Compute Lunar Phase & Lunar Cycles
    const moonStats = this.calculateLunarDetails(new Date(celestialPayload.localTime));
    celestialPayload.moonPhase = moonStats.fraction;
    celestialPayload.moonPhaseName = moonStats.name;
    celestialPayload.moonrise = moonStats.rise;
    celestialPayload.moonset = moonStats.set;
    
    this.orchestrator.log('CelestialCalculator', `[Lunar Cycle] Calculated. Phase: ${moonStats.name} (${Math.round(moonStats.fraction * 100)}%), Moonrise: ${moonStats.rise}, Moonset: ${moonStats.set}`);

    return celestialPayload;
  }

  /**
   * Compact, client-side astronomical algorithm to compute lunar phase fractions
   * and approximate Moonrise/Moonset times based on the current local date.
   */
  calculateLunarDetails(date) {
    // Known New Moon: 2000-01-06 18:14:00 UTC
    const knownNewMoon = new Date(Date.UTC(2000, 0, 6, 18, 14, 0));
    const timeDiff = date.getTime() - knownNewMoon.getTime();
    
    // Average synodic month (lunar cycle) = 29.530588853 days
    const synodicMonth = 29.530588853 * 24 * 60 * 60 * 1000;
    const rawPhase = (timeDiff % synodicMonth) / synodicMonth;
    const fraction = rawPhase < 0 ? rawPhase + 1 : rawPhase; // Normalise between 0 and 1

    let name = 'New Moon';
    // Map phase fraction to standard name
    if (fraction < 0.03 || fraction > 0.97) name = 'New Moon';
    else if (fraction >= 0.03 && fraction < 0.22) name = 'Waxing Crescent';
    else if (fraction >= 0.22 && fraction < 0.28) name = 'First Quarter';
    else if (fraction >= 0.28 && fraction < 0.47) name = 'Waxing Gibbous';
    else if (fraction >= 0.47 && fraction < 0.53) name = 'Full Moon';
    else if (fraction >= 0.53 && fraction < 0.72) name = 'Waning Gibbous';
    else if (fraction >= 0.72 && fraction < 0.78) name = 'Last Quarter';
    else name = 'Waning Crescent';

    // Approximate moonrise & moonset based on moon phase.
    // New moon rises at sunrise (6am) and sets at sunset (6pm).
    // Full moon rises at sunset (6pm) and sets at sunrise (6am).
    // Delay is roughly 48 minutes per day.
    const moonAgeDays = fraction * 29.53;
    const riseHour = (6 + (moonAgeDays * 24 / 29.53)) % 24;
    const setHour = (18 + (moonAgeDays * 24 / 29.53)) % 24;

    const formatHour = (hr) => {
      const h = Math.floor(hr);
      const m = Math.round((hr % 1) * 60);
      const suffix = h >= 12 ? 'PM' : 'AM';
      const displayHour = h % 12 === 0 ? 12 : h % 12;
      return `${displayHour.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')} ${suffix}`;
    };

    return {
      fraction,
      name,
      rise: formatHour(riseHour),
      set: formatHour(setHour)
    };
  }

  formatToLocalTimeString(utcDate, timeZone) {
    try {
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: timeZone,
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
      return formatter.format(utcDate);
    } catch {
      // Fallback
      const hours = utcDate.getHours();
      const mins = utcDate.getMinutes();
      const suffix = hours >= 12 ? 'PM' : 'AM';
      const displayHour = hours % 12 === 0 ? 12 : hours % 12;
      return `${displayHour.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')} ${suffix}`;
    }
  }
}
