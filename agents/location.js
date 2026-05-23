/**
 * GeoScope LocationAgent
 * Handles geolocation access, reverse-lookup, search autocompletion,
 * language storage, and multi-location lists.
 */

export class LocationAgent {
  constructor(orchestrator) {
    this.orchestrator = orchestrator;
    this.language = localStorage.getItem('geoscope_lang') || 'en';
    this.primaryLocation = null;
    this.secondaryLocations = JSON.parse(localStorage.getItem('geoscope_secondary')) || [];
  }

  setLanguage(langCode) {
    this.language = langCode;
    localStorage.setItem('geoscope_lang', langCode);
    this.orchestrator.log('LocationAgent', `Language interface changed to: ${langCode.toUpperCase()}`);
    this.orchestrator.updateUIForLanguage();
  }

  /**
   * Triggers native geolocation request.
   */
  async requestCurrentCoordinates() {
    this.orchestrator.log('LocationAgent', 'Triggering browser Geolocation API request...');
    
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        this.orchestrator.log('LocationAgent', 'Geolocation API is not supported by this browser.', 'warning');
        reject(new Error('Geolocation unsupported'));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const lat = position.coords.latitude;
          const lon = position.coords.longitude;
          const alt = position.coords.altitude !== null ? position.coords.altitude : 0;
          
          this.orchestrator.log('LocationAgent', `Geolocation allowed. Lat: ${lat.toFixed(4)}, Lon: ${lon.toFixed(4)}, Alt: ${alt}m`);
          
          // Reverse-geocode to get City/Country
          const details = await this.reverseGeocode(lat, lon);
          this.primaryLocation = {
            id: 'primary',
            lat,
            lon,
            altitude: alt,
            name: details.name || 'Current Location',
            country: details.country || 'Unknown',
            countryCode: details.countryCode || '',
            language: this.language
          };
          
          resolve(this.primaryLocation);
        },
        (error) => {
          this.orchestrator.log('LocationAgent', `Geolocation permission denied/failed: ${error.message}`, 'warning');
          reject(error);
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });
  }

  /**
   * Resolves Coordinates -> Name and Country.
   * Leverages GeoNames if key exists, otherwise OpenStreetMap Nominatim.
   */
  async reverseGeocode(lat, lon) {
    const username = this.orchestrator.getApiKey('geonames');
    const isEvaluation = this.orchestrator.isEvaluationMode();

    if (isEvaluation || !username) {
      this.orchestrator.log('LocationAgent', 'Reverse-geocoding using OpenStreetMap Nominatim (No key required)...');
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&accept-language=${this.language}`);
        if (!res.ok) throw new Error('Nominatim HTTP Error');
        const data = await res.json();
        
        const address = data.address || {};
        const name = address.city || address.town || address.village || address.suburb || address.state || 'Unknown Place';
        const country = address.country || 'Unknown';
        const countryCode = address.country_code ? address.country_code.toUpperCase() : 'UN';
        
        return { name, country, countryCode };
      } catch (err) {
        this.orchestrator.log('LocationAgent', `Nominatim reverse-geocode failed: ${err.message}. Generating mock name.`, 'warning');
        return this.getMockLocationDetails(lat, lon);
      }
    } else {
      this.orchestrator.log('LocationAgent', `Reverse-geocoding using GeoNames API with username: ${username}...`);
      try {
        const url = `https://secure.geonames.org/findNearbyPlaceNameJSON?lat=${lat}&lng=${lon}&username=${username}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('GeoNames API error');
        const data = await res.json();
        
        if (data.geonames && data.geonames.length > 0) {
          const place = data.geonames[0];
          return {
            name: place.name,
            country: place.countryName,
            countryCode: place.countryCode
          };
        }
        throw new Error('GeoNames returned empty list');
      } catch (err) {
        this.orchestrator.log('LocationAgent', `GeoNames reverse-geocode failed: ${err.message}. Falling back to Nominatim...`, 'warning');
        // fallback
        return this.reverseGeocodeWithOSM(lat, lon);
      }
    }
  }

  async reverseGeocodeWithOSM(lat, lon) {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`);
      const data = await res.json();
      const name = data.address.city || data.address.town || data.address.state || 'Unknown Place';
      return { name, country: data.address.country, countryCode: data.address.country_code?.toUpperCase() };
    } catch {
      return this.getMockLocationDetails(lat, lon);
    }
  }

  /**
   * Search for locations based on query string.
   */
  async searchLocation(query) {
    if (!query || query.trim().length < 3) return [];
    
    const username = this.orchestrator.getApiKey('geonames');
    const isEvaluation = this.orchestrator.isEvaluationMode();

    if (isEvaluation || !username) {
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=5&addressdetails=1&accept-language=${this.language}`);
        if (!res.ok) throw new Error('Nominatim search failed');
        const data = await res.json();
        
        return data.map(item => {
          const address = item.address || {};
          const city = address.city || address.town || address.village || address.state || item.display_name.split(',')[0];
          const country = address.country || 'Unknown';
          return {
            name: city,
            fullName: item.display_name,
            country: country,
            countryCode: address.country_code ? address.country_code.toUpperCase() : 'UN',
            lat: parseFloat(item.lat),
            lon: parseFloat(item.lon),
            altitude: 0
          };
        });
      } catch (err) {
        this.orchestrator.log('LocationAgent', `Search failed: ${err.message}. Using mock autocompletion results.`, 'warning');
        return this.getMockSearchResults(query);
      }
    } else {
      try {
        const url = `https://secure.geonames.org/searchJSON?q=${encodeURIComponent(query)}&maxRows=5&username=${username}`;
        const res = await fetch(url);
        const data = await res.json();
        
        if (data.geonames) {
          return data.geonames.map(place => ({
            name: place.name,
            fullName: `${place.name}, ${place.adminName1 || ''}, ${place.countryName}`,
            country: place.countryName,
            countryCode: place.countryCode,
            lat: parseFloat(place.lat),
            lon: parseFloat(place.lng),
            altitude: 0
          }));
        }
        return [];
      } catch (err) {
        this.orchestrator.log('LocationAgent', `GeoNames search failed: ${err.message}. Falling back to Nominatim...`, 'warning');
        return this.searchLocationWithOSM(query);
      }
    }
  }

  async searchLocationWithOSM(query) {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=5`);
      const data = await res.json();
      return data.map(item => ({
        name: item.display_name.split(',')[0],
        fullName: item.display_name,
        country: item.display_name.split(',').pop().trim(),
        countryCode: 'UN',
        lat: parseFloat(item.lat),
        lon: parseFloat(item.lon),
        altitude: 0
      }));
    } catch {
      return this.getMockSearchResults(query);
    }
  }

  /* Secondary Locations Manager */
  addSecondaryLocation(loc) {
    if (this.secondaryLocations.length >= 3) {
      this.orchestrator.log('LocationAgent', 'Cannot add more than 3 secondary locations', 'warning');
      return false;
    }
    
    // Avoid duplicates
    const exists = this.secondaryLocations.some(l => l.name === loc.name && l.country === loc.country);
    if (exists) return false;
    
    this.secondaryLocations.push({
      id: `sec-${Date.now()}`,
      lat: loc.lat,
      lon: loc.lon,
      altitude: loc.altitude || 0,
      name: loc.name,
      country: loc.country,
      countryCode: loc.countryCode || '',
      language: this.language
    });
    
    localStorage.setItem('geoscope_secondary', JSON.stringify(this.secondaryLocations));
    this.orchestrator.log('LocationAgent', `Added secondary location: ${loc.name}, ${loc.country}`);
    return true;
  }

  removeSecondaryLocation(id) {
    this.secondaryLocations = this.secondaryLocations.filter(loc => loc.id !== id);
    localStorage.setItem('geoscope_secondary', JSON.stringify(this.secondaryLocations));
    this.orchestrator.log('LocationAgent', `Removed location with id: ${id}`);
  }

  /* Mock Helpers */
  getMockLocationDetails(lat, lon) {
    // Generate realistic names for testing coordinates
    if (Math.abs(lat - 22.57) < 0.5) return { name: 'Kolkata', country: 'India', countryCode: 'IN' };
    if (Math.abs(lat - 28.61) < 0.5) return { name: 'New Delhi', country: 'India', countryCode: 'IN' };
    if (Math.abs(lat - 23.81) < 0.5) return { name: 'Dhaka', country: 'Bangladesh', countryCode: 'BD' };
    if (Math.abs(lat - 40.71) < 0.5) return { name: 'New York', country: 'United States', countryCode: 'US' };
    return { name: 'Simulated Coordinates Location', country: 'Earth', countryCode: 'AQ' };
  }

  getMockSearchResults(query) {
    const queryLower = query.toLowerCase();
    const cities = [
      { name: 'Kolkata', fullName: 'Kolkata, West Bengal, India', country: 'India', countryCode: 'IN', lat: 22.5726, lon: 88.3639, altitude: 9 },
      { name: 'Dhaka', fullName: 'Dhaka, Dhaka Division, Bangladesh', country: 'Bangladesh', countryCode: 'BD', lat: 23.8103, lon: 90.4125, altitude: 4 },
      { name: 'New Delhi', fullName: 'New Delhi, Delhi, India', country: 'India', countryCode: 'IN', lat: 28.6139, lon: 77.2090, altitude: 216 },
      { name: 'Mumbai', fullName: 'Mumbai, Maharashtra, India', country: 'India', countryCode: 'IN', lat: 19.0760, lon: 72.8777, altitude: 14 },
      { name: 'London', fullName: 'London, Greater London, United Kingdom', country: 'United Kingdom', countryCode: 'GB', lat: 51.5074, lon: -0.1278, altitude: 11 },
      { name: 'New York', fullName: 'New York City, New York, United States', country: 'United States', countryCode: 'US', lat: 40.7128, lon: -74.0060, altitude: 10 }
    ];

    return cities.filter(c => c.fullName.toLowerCase().includes(queryLower));
  }
}
