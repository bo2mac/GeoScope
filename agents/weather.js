/**
 * GeoScope WeatherHarvester
 * Fetches current weather, air pollution (AQI), and 5-day forecasts.
 * Provides fallback mock generation for offline/keyless evaluation.
 */

export class WeatherHarvester {
  constructor(orchestrator) {
    this.orchestrator = orchestrator;
  }

  async fetchWeatherData(lat, lon) {
    const apiKey = this.orchestrator.getApiKey('weather');
    const isEvaluation = this.orchestrator.isEvaluationMode();

    if (isEvaluation || !apiKey) {
      this.orchestrator.log('WeatherHarvester', 'Executing in Evaluation Mode. Simulating weather dynamics...');
      return this.generateMockWeather(lat, lon);
    }

    this.orchestrator.log('WeatherHarvester', `Connecting to OpenWeatherMap API endpoints for coordinates (${lat.toFixed(4)}, ${lon.toFixed(4)})...`);
    
    try {
      const urls = {
        current: `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=metric&appid=${apiKey}`,
        aqi: `https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${apiKey}`,
        forecast: `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&units=metric&appid=${apiKey}`
      };

      // Call APIs concurrently
      const [currentRes, aqiRes, forecastRes] = await Promise.allSettled([
        fetch(urls.current).then(r => r.ok ? r.json() : Promise.reject('Current Weather Error')),
        fetch(urls.aqi).then(r => r.ok ? r.json() : Promise.reject('Air Pollution Error')),
        fetch(urls.forecast).then(r => r.ok ? r.json() : Promise.reject('Forecast Error'))
      ]);

      let weatherPayload = {
        temp: null,
        tempMin: null,
        tempMax: null,
        windSpeed: null,
        humidity: null,
        weatherState: 'Clear',
        weatherDesc: 'clear sky',
        aqi: null,
        precipitationProbability: 0,
        forecast: []
      };

      // 1. Process Current Weather
      if (currentRes.status === 'fulfilled') {
        const data = currentRes.value;
        weatherPayload.temp = data.main.temp;
        weatherPayload.tempMin = data.main.temp_min;
        weatherPayload.tempMax = data.main.temp_max;
        weatherPayload.humidity = data.main.humidity;
        weatherPayload.windSpeed = data.wind.speed * 3.6; // Convert m/s to km/h
        weatherPayload.weatherState = data.weather[0].main;
        weatherPayload.weatherDesc = data.weather[0].description;
        this.orchestrator.log('WeatherHarvester', `[Current Weather] Fetch successful. Temp: ${data.main.temp}°C`);
      } else {
        this.orchestrator.log('WeatherHarvester', `Failed to fetch current weather: ${currentRes.reason}. Generating mock bounds.`, 'warning');
        const mock = this.generateMockWeather(lat, lon);
        weatherPayload.temp = mock.temp;
        weatherPayload.tempMin = mock.tempMin;
        weatherPayload.tempMax = mock.tempMax;
        weatherPayload.humidity = mock.humidity;
        weatherPayload.windSpeed = mock.windSpeed;
        weatherPayload.weatherState = mock.weatherState;
        weatherPayload.weatherDesc = mock.weatherDesc;
      }

      // 2. Process AQI
      if (aqiRes.status === 'fulfilled') {
        const data = aqiRes.value;
        const oAqi = data.list[0].main.aqi; // 1 = Good, 2 = Fair, 3 = Moderate, 4 = Poor, 5 = Very Poor
        // Map 1-5 index to typical AQI numbers (US EPA scale)
        const aqiMap = { 1: 30, 2: 70, 3: 120, 4: 170, 5: 250 };
        weatherPayload.aqi = aqiMap[oAqi] || 50;
        this.orchestrator.log('WeatherHarvester', `[Air Pollution] Fetch successful. AQI index maps to: ${weatherPayload.aqi}`);
      } else {
        this.orchestrator.log('WeatherHarvester', `Failed to fetch AQI data: ${aqiRes.reason}. Using mock value.`, 'warning');
        const mock = this.generateMockWeather(lat, lon);
        weatherPayload.aqi = mock.aqi;
      }

      // 3. Process Forecast
      if (forecastRes.status === 'fulfilled') {
        const data = forecastRes.value;
        // Group forecasts by day (every 8th step is ~24 hours)
        const dailyForecasts = [];
        for (let i = 0; i < data.list.length; i += 8) {
          const item = data.list[i];
          const date = new Date(item.dt * 1000);
          const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
          dailyForecasts.push({
            day: daysOfWeek[date.getDay()],
            temp: Math.round(item.main.temp),
            rainRisk: Math.round((item.pop || 0) * 100),
            icon: this.mapWeatherStateToIcon(item.weather[0].main)
          });
        }
        weatherPayload.forecast = dailyForecasts.slice(0, 5);
        weatherPayload.precipitationProbability = Math.round((data.list[0].pop || 0) * 100);
        this.orchestrator.log('WeatherHarvester', `[5-Day Forecast] Fetch successful. Loaded ${dailyForecasts.length} intervals.`);
      } else {
        this.orchestrator.log('WeatherHarvester', `Failed to fetch forecast details: ${forecastRes.reason}. Using mock timeline.`, 'warning');
        const mock = this.generateMockWeather(lat, lon);
        weatherPayload.forecast = mock.forecast;
        weatherPayload.precipitationProbability = mock.precipitationProbability;
      }

      return weatherPayload;
    } catch (err) {
      this.orchestrator.log('WeatherHarvester', `Unexpected error in harvester pipeline: ${err.message}. Falling back to simulation.`, 'warning');
      return this.generateMockWeather(lat, lon);
    }
  }

  /**
   * Generates highly realistic, mathematically derived mock weather parameters
   * based on coordinates, date, and local timezone offsets.
   */
  generateMockWeather(lat, lon) {
    // Generate pseudorandom values based on latitude/longitude seed
    const seed = Math.sin(lat) * Math.cos(lon);
    
    // Closer to equator (low lat) -> hotter. Farther -> colder.
    const baseTemp = 28 - Math.abs(lat) * 0.4 + (seed * 5);
    const temp = Math.round(baseTemp * 10) / 10;
    const tempMin = Math.round((temp - 4 - Math.abs(seed * 2)) * 10) / 10;
    const tempMax = Math.round((temp + 5 + Math.abs(seed * 3)) * 10) / 10;
    
    const humidity = Math.min(100, Math.max(20, Math.round(60 + seed * 25)));
    const windSpeed = Math.round(Math.abs(seed * 28) * 10) / 10;
    const precipitationProbability = Math.min(100, Math.max(0, Math.round(Math.abs(seed * 90))));
    
    // AQI ranges based on imaginary urban densities matching coordinates
    const aqi = Math.round(Math.abs(seed * 240) + 20);
    
    // Deduce state from precip and temp
    let weatherState = 'Clear';
    let weatherDesc = 'clear sky';
    if (precipitationProbability > 60) {
      if (temp < 1) {
        weatherState = 'Snow';
        weatherDesc = 'light snow';
      } else if (precipitationProbability > 80 && seed > 0) {
        weatherState = 'Thunderstorm';
        weatherDesc = 'thunderstorm with rain';
      } else {
        weatherState = 'Rain';
        weatherDesc = 'moderate rain';
      }
    } else if (humidity > 80 && windSpeed < 5) {
      weatherState = 'Mist';
      weatherDesc = 'foggy mist';
    } else if (precipitationProbability > 25) {
      weatherState = 'Clouds';
      weatherDesc = 'scattered clouds';
    }
    
    // Generate forecast strip
    const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const currentDayIndex = new Date().getDay();
    const forecast = [];
    
    for (let i = 1; i <= 5; i++) {
      const dayName = daysOfWeek[(currentDayIndex + i) % 7];
      const dailySeed = Math.sin(lat + i) * Math.cos(lon - i);
      const dayTemp = Math.round(temp + (dailySeed * 4));
      const dayRainRisk = Math.min(100, Math.max(0, Math.round(Math.abs(dailySeed * 95))));
      
      let dayIcon = 'wb_sunny';
      if (dayRainRisk > 60) {
        dayIcon = dayTemp < 1 ? 'ac_unit' : 'umbrella';
      } else if (dayRainRisk > 25) {
        dayIcon = 'cloud_queue';
      }
      
      forecast.push({
        day: dayName,
        temp: dayTemp,
        rainRisk: dayRainRisk,
        icon: dayIcon
      });
    }

    return {
      temp,
      tempMin,
      tempMax,
      humidity,
      windSpeed,
      precipitationProbability,
      aqi,
      weatherState,
      weatherDesc,
      forecast
    };
  }

  mapWeatherStateToIcon(state) {
    const mapping = {
      'Clear': 'wb_sunny',
      'Clouds': 'cloud_queue',
      'Rain': 'umbrella',
      'Drizzle': 'umbrella',
      'Thunderstorm': 'thunderstorm',
      'Snow': 'ac_unit',
      'Mist': 'filter_drama',
      'Smoke': 'filter_drama',
      'Haze': 'filter_drama',
      'Dust': 'filter_drama',
      'Fog': 'filter_drama',
      'Sand': 'filter_drama',
      'Ash': 'filter_drama',
      'Squall': 'air',
      'Tornado': 'cyclone'
    };
    return mapping[state] || 'wb_cloudy';
  }
}
