/**
 * GeoScope central Orchestrator
 * Controls application flow, coordinates agents, manages local state,
 * handles translation lookups, and outputs operations logs.
 */

import { LocationAgent } from './location.js';
import { WeatherHarvester } from './weather.js';
import { CelestialCalculator } from './celestial.js';
import { InsightAgent } from './insight.js';

export class Orchestrator {
  constructor() {
    this.locationAgent = new LocationAgent(this);
    this.weatherHarvester = new WeatherHarvester(this);
    this.celestialCalculator = new CelestialCalculator(this);
    this.insightAgent = new InsightAgent(this);

    this.activeLocation = null;
    this.harvestedPayload = null;
    this.systemLogs = [];
    
    // Translation matrix for English, Bengali, and Hindi
    this.translations = {
      en: {
        appTitle: "GeoScope",
        appTagline: "Multi-Agent Location Super-App",
        onboardingTitle: "Welcome to GeoScope",
        onboardingSubtitle: "Your hyper-local environmental & astronomical intelligence engine.",
        btnNextLang: "Proceed to Location Sync",
        locationPromptTitle: "Location Permission Required",
        locationPromptText: "GeoScope requires geocoordinates to sync weather, astronomical, and environmental data for your current location.",
        btnAllowLocation: "Allow Location Access",
        dividerText: "OR SEARCH MANUALLY",
        previewTitle: "Verify Detected Location",
        previewLabel: "Detected Location",
        lblLat: "Latitude",
        lblLon: "Longitude",
        lblAlt: "Altitude",
        btnConfirmLocation: "Confirm & Proceed",
        profileTitle: "Profile & Multi-Location Sync",
        oauthDesc: "Sync your dashboard settings, search history, and coordinates across devices securely.",
        btnOauthText: "Sign in with Google",
        oauthSuccess: "Signed in as Demo User",
        lblMultiLocation: "Want to track multiple places? (Add up to 3)",
        btnHarvestText: "Harvest Environmental Data",
        harvestTitle: "Orchestrating Data Harvesters",
        harvestDesc: "Connecting to spatial APIs concurrently...",
        btnDashboardText: "Generate GeoScope Dashboard",
        lblSwitchView: "Switch Location View:",
        lblAgentStatusTitle: "Orchestrator Agent Status",
        lblRoleLocation: "Permissions & Geocoding",
        lblRoleWeather: "Atmospheric Metrics",
        lblRoleCelestial: "Astro Math & Time",
        lblRoleInsight: "AI Safety & Comfort",
        lblCardCoordTitle: "Geocoordinates",
        lblCardForecastTitle: "5-Day Environmental Forecast",
        lblCardClimateTitle: "Climate Hub",
        lblMinMax: "Bounds (Min / Max)",
        lblWind: "Wind Speed",
        lblHumidity: "Relative Humidity",
        lblCardEnvTitle: "Environment Tracker",
        lblAqi: "Air Quality Index (AQI)",
        lblPrecip: "Precipitation / Snow Risk",
        lblCardCelestialTitle: "Celestial Orbit",
        lblSunCycle: "Solar Cycle",
        lblSunrise: "Sunrise",
        lblSunset: "Sunset",
        lblMoonCycle: "Lunar Cycle",
        lblMoonPhase: "Moon Phase",
        lblCardPlacesTitle: "Nearby Places of Interest",
        lblBadgeAi: "AI Environmental Assistant",
        lblConsoleTitle: "Agent Operations Console",
        sponsored: "Sponsored",
        searching: "Searching locations...",
        confirmText: "Confirm Location",
        noSecondaryText: "Primary",
        dstActive: "DST ACTIVE",
        dstInactive: "DST INACTIVE",
        refreshText: "Refresh"
      },
      bn: {
        appTitle: "জিওস্কোপ",
        appTagline: "মাল্টি-এজেন্ট লোকেশন সুপার-অ্যাপ",
        onboardingTitle: "জিওস্কোপ-এ স্বাগতম",
        onboardingSubtitle: "আপনার হাইপার-লোকাল পরিবেশগত এবং জ্যোতির্বিদ্যা সংক্রান্ত বুদ্ধিমত্তা ইঞ্জিন।",
        btnNextLang: "অবস্থান সিঙ্ক করতে এগিয়ে যান",
        locationPromptTitle: "অবস্থানের অনুমতি প্রয়োজন",
        locationPromptText: "আপনার বর্তমান অবস্থানের আবহাওয়া, জ্যোতির্বিদ্যা এবং পরিবেশগত তথ্য সিঙ্ক করার জন্য জিওস্কোপ-এর জিও-স্থানাঙ্ক প্রয়োজন।",
        btnAllowLocation: "অবস্থান অ্যাক্সেসের অনুমতি দিন",
        dividerText: "অথবা ম্যানুয়ালি অনুসন্ধান করুন",
        previewTitle: "সনাক্ত করা অবস্থান যাচাই করুন",
        previewLabel: "সনাক্ত করা অবস্থান",
        lblLat: "অক্ষাংশ",
        lblLon: "দ্রাঘিমাংশ",
        lblAlt: "উচ্চতা",
        btnConfirmLocation: "নিশ্চিত করুন এবং এগিয়ে যান",
        profileTitle: "প্রোফাইল এবং মাল্টি-অবস্থান সিঙ্ক",
        oauthDesc: "আপনার ড্যাশবোর্ড সেটিংস, অনুসন্ধানের ইতিহাস এবং স্থানাঙ্কগুলি নিরাপদে ডিভাইস জুড়ে সিঙ্ক করুন।",
        btnOauthText: "গুগল দিয়ে সাইন ইন করুন",
        oauthSuccess: "ডেমো ইউজার হিসেবে সাইন ইন করেছেন",
        lblMultiLocation: "একাধিক অবস্থান ট্র্যাক করতে চান? (অনূর্ধ্ব ৩টি)",
        btnHarvestText: "পরিবেশগত তথ্য সংগ্রহ করুন",
        harvestTitle: "ডাটা হারভেস্টার সমন্বয় করা হচ্ছে",
        harvestDesc: "একই সাথে স্থানিক এপিআই (API) এর সাথে সংযোগ স্থাপন করা হচ্ছে...",
        btnDashboardText: "জিওস্কোপ ড্যাশবোর্ড তৈরি করুন",
        lblSwitchView: "অবস্থান পরিবর্তন করুন:",
        lblAgentStatusTitle: "অরকেস্ট্রেটর এজেন্ট স্ট্যাটাস",
        lblRoleLocation: "অনুমতি এবং জিওকোডিং",
        lblRoleWeather: "বায়ুমণ্ডলীয় পরিমাপ",
        lblRoleCelestial: "জ্যোতির্বিদ্যা গণিত ও সময়",
        lblRoleInsight: "এআই নিরাপত্তা ও স্বস্তি",
        lblCardCoordTitle: "জিও-স্থানাঙ্ক",
        lblCardForecastTitle: "৫-দিনের পরিবেশগত পূর্বাভাস",
        lblCardClimateTitle: "ক্লাইমেট হাব",
        lblMinMax: "সীমা (সর্বনিম্ন / সর্বোচ্চ)",
        lblWind: "বাতাসের গতিবেগ",
        lblHumidity: "আপেক্ষিক আর্দ্রতা",
        lblCardEnvTitle: "এনভায়রনমেন্ট ট্র্যাকার",
        lblAqi: "বায়ু গুণমান সূচক (AQI)",
        lblPrecip: "বৃষ্টিপাত / তুষারপাতের ঝুঁকি",
        lblCardCelestialTitle: "মহাজাগতিক কক্ষপথ",
        lblSunCycle: "সৌর চক্র",
        lblSunrise: "সূর্যোদয়",
        lblSunset: "সূর্যাস্ত",
        lblMoonCycle: "চন্দ্র চক্র",
        lblMoonPhase: "চন্দ্রের দশা",
        lblCardPlacesTitle: "আশেপাশের দর্শনীয় স্থান",
        lblBadgeAi: "এআই পরিবেশগত সহকারী",
        lblConsoleTitle: "এজেন্ট অপারেশনস কনসোল",
        sponsored: "স্পনসরড",
        searching: "অবস্থান খোঁজা হচ্ছে...",
        confirmText: "অবস্থান নিশ্চিত করুন",
        noSecondaryText: "প্রধান",
        dstActive: "ডিএসটি সক্রিয়",
        dstInactive: "ডিএসটি নিষ্ক্রিয়",
        refreshText: "রিফ্রেশ"
      },
      hi: {
        appTitle: "जियोस्कोप",
        appTagline: "मल्टी-एजेंट लोकेशन सुपर-ऐप",
        onboardingTitle: "जियोस्कोप में आपका स्वागत है",
        onboardingSubtitle: "आपका हाइपर-लोकल पर्यावरणीय और खगोलीय खुफिया इंजन।",
        btnNextLang: "स्थान समन्वयन के लिए आगे बढ़ें",
        locationPromptTitle: "स्थान की अनुमति आवश्यक है",
        locationPromptText: "जियोस्कोप को आपके वर्तमान स्थान के मौसम, खगोलीय और पर्यावरणीय डेटा को सिंक करने के लिए जियो-निर्देशांक की आवश्यकता होती है।",
        btnAllowLocation: "स्थान पहुंच की अनुमति दें",
        dividerText: "या मैन्युअल रूप से खोजें",
        previewTitle: "detected स्थान सत्यापित करें",
        previewLabel: "पहचाना गया स्थान",
        lblLat: "अक्षांश",
        lblLon: "देशांतर",
        lblAlt: "ऊंचाई",
        btnConfirmLocation: "पुष्टि करें और आगे बढ़ें",
        profileTitle: "प्रोफ़ाइल और मल्टी-लोकेशन सिंक",
        oauthDesc: "अपने डैशबोर्ड सेटिंग्स, खोज इतिहास और निर्देशांकों को सुरक्षित रूप से डिवाइसों में सिंक करें।",
        btnOauthText: "गूगल के साथ साइन इन करें",
        oauthSuccess: "डेमो यूजर के रूप में साइन इन हैं",
        lblMultiLocation: "कई स्थानों को ट्रैक करना चाहते हैं? (अधिकतम 3)",
        btnHarvestText: "पर्यावरण डेटा संकलित करें",
        harvestTitle: "डेटा हार्वेस्टर का समन्वय",
        harvestDesc: "समान समय पर स्थानिक एपीआई से कनेक्ट किया जा रहा है...",
        btnDashboardText: "जियोस्कोप डैशबोर्ड जनरेट करें",
        lblSwitchView: "स्थान दृश्य बदलें:",
        lblAgentStatusTitle: "ऑर्केस्ट्रेटर एजेंट स्थिति",
        lblRoleLocation: "अनुमतियां और जियोकोडिंग",
        lblRoleWeather: "वायुमंडलीय संकेतक",
        lblRoleCelestial: "खगोल गणित और समय",
        lblRoleInsight: "एआई सुरक्षा और आराम",
        lblCardCoordTitle: "जियो-निर्देशांक",
        lblCardForecastTitle: "5-दिवसीय पर्यावरणीय पूर्वानुमान",
        lblCardClimateTitle: "क्लाइमेट हब",
        lblMinMax: "सीमा (न्यूनतम / अधिकतम)",
        lblWind: "हवा की गति",
        lblHumidity: "सापेक्ष आर्द्रता",
        lblCardEnvTitle: "पर्यावरण ट्रैकर",
        lblAqi: "वायु गुणवत्ता सूचकांक (AQI)",
        lblPrecip: "वर्षा / हिमपात का जोखिम",
        lblCardCelestialTitle: "खगोलीय कक्षा",
        lblSunCycle: "सौर चक्र",
        lblSunrise: "सूर्योदय",
        lblSunset: "सूर्यास्त",
        lblMoonCycle: "चंद्र चक्र",
        lblMoonPhase: "चंद्रमा की कला",
        lblCardPlacesTitle: "आस-पास के रुचि के स्थान",
        lblBadgeAi: "एआई पर्यावरण सहायक",
        lblConsoleTitle: "एजेंट संचालन कंसोल",
        sponsored: "प्रायोजित",
        searching: "स्थान खोजे जा रहे हैं...",
        confirmText: "स्थान की पुष्टि करें",
        noSecondaryText: "मुख्य",
        dstActive: "डीएसटी सक्रिय",
        dstInactive: "डीएसटी निष्क्रिय",
        refreshText: "रिफ्रेश"
      }
    };
  }

  initialize() {
    this.log('Orchestrator', 'Orchestration kernel initialized successfully.');
    this.updateUIForLanguage();
    this.bindEvents();
    
    // Check if configuration exists in localStorage
    const savedEvaluation = localStorage.getItem('geoscope_force_evaluation');
    if (savedEvaluation !== null) {
      document.getElementById('toggle-force-evaluation').checked = savedEvaluation === 'true';
    }
  }

  bindEvents() {
    // Language setup button (Step 1A -> 1B)
    document.getElementById('btn-next-lang').addEventListener('click', () => {
      const selectedLang = document.getElementById('language-select').value;
      this.locationAgent.setLanguage(selectedLang);
      
      // Sync the header selector
      document.getElementById('header-language-select').value = selectedLang;
      
      // Advance onboarding
      this.transitionOnboardingStep('step-language', 'step-location');
    });

    // Header language change
    document.getElementById('header-language-select').addEventListener('change', (e) => {
      const selectedLang = e.target.value;
      this.locationAgent.setLanguage(selectedLang);
      document.getElementById('language-select').value = selectedLang;
      
      // If we already have payload, re-trigger AI stream to translate details dynamically
      if (this.harvestedPayload) {
        this.runInsightStreaming();
      }
    });

    // Native Location Permission Request
    document.getElementById('btn-request-location').addEventListener('click', async () => {
      this.setAgentStatus('LocationAgent', 'fetching');
      try {
        const coords = await this.locationAgent.requestCurrentCoordinates();
        this.setAgentStatus('LocationAgent', 'synced');
        this.showLocationPreview(coords);
      } catch (err) {
        this.setAgentStatus('LocationAgent', 'failed');
        // Geolocation failed or denied -> Show manual search fields
        document.getElementById('manual-search-container').classList.remove('hidden');
      }
    });

    // Manual search input change listener
    const searchInput = document.getElementById('manual-search-input');
    const clearBtn = document.getElementById('btn-clear-search');
    let debounceTimer;

    searchInput.addEventListener('input', (e) => {
      const val = e.target.value;
      if (val.length > 0) clearBtn.classList.remove('hidden');
      else clearBtn.classList.add('hidden');

      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(async () => {
        if (val.trim().length >= 3) {
          const results = await this.locationAgent.searchLocation(val);
          this.displaySearchResults(results, 'search-results-dropdown');
        } else {
          document.getElementById('search-results-dropdown').classList.add('hidden');
        }
      }, 400);
    });

    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      clearBtn.classList.add('hidden');
      document.getElementById('search-results-dropdown').classList.add('hidden');
    });

    // Confirm location card button
    document.getElementById('btn-confirm-location').addEventListener('click', () => {
      this.transitionOnboardingStep('step-preview', 'step-profile-v2');
      this.setupV2ProfileUI();
    });

    // Google Sign-In Mock
    document.getElementById('btn-google-oauth').addEventListener('click', () => {
      this.log('Orchestrator', 'Initiating Google OAuth2 security validation...');
      document.getElementById('btn-google-oauth').classList.add('disabled');
      
      setTimeout(() => {
        document.getElementById('oauth-success-badge').classList.remove('hidden');
        document.getElementById('btn-google-oauth').classList.add('hidden');
        this.log('Orchestrator', 'Google OAuth2 validation successful. Profile credentials mapped.', 'success');
      }, 1000);
    });

    // Multi-location Input autocompletion
    const secondaryInput = document.getElementById('secondary-location-input');
    let secondaryDebounce;
    secondaryInput.addEventListener('input', (e) => {
      const val = e.target.value;
      clearTimeout(secondaryDebounce);
      secondaryDebounce = setTimeout(async () => {
        if (val.trim().length >= 3) {
          const results = await this.locationAgent.searchLocation(val);
          this.displaySearchResults(results, 'secondary-results-dropdown', true);
        } else {
          document.getElementById('secondary-results-dropdown').classList.add('hidden');
        }
      }, 400);
    });

    // Harvest pipeline launch
    document.getElementById('btn-initialize-pipeline').addEventListener('click', () => {
      this.transitionOnboardingStep('step-profile-v2', 'step-harvest-status');
      this.launchHarvestingPipeline();
    });

    // Generate Dashboard button
    document.getElementById('btn-generate-dashboard').addEventListener('click', () => {
      document.getElementById('onboarding-overlay').classList.remove('active');
      this.renderDashboard();
    });

    // System Refresh
    document.getElementById('btn-refresh').addEventListener('click', () => {
      this.refreshApp();
    });

    // Settings Toggle modal trigger
    document.getElementById('btn-settings-toggle').addEventListener('click', () => {
      this.openSettingsModal();
    });
    document.getElementById('btn-close-settings').addEventListener('click', () => {
      document.getElementById('settings-modal').classList.remove('active');
    });
    document.getElementById('btn-save-settings').addEventListener('click', () => {
      this.saveSettings();
    });

    // Operations Console Toggle
    document.getElementById('btn-toggle-console').addEventListener('click', () => {
      const consoleNode = document.getElementById('ops-console');
      const iconNode = document.querySelector('.console-toggle-icon');
      if (consoleNode.classList.contains('collapsed')) {
        consoleNode.classList.remove('collapsed');
        consoleNode.classList.add('expanded');
      } else {
        consoleNode.classList.remove('expanded');
        consoleNode.classList.add('collapsed');
      }
    });

    document.getElementById('btn-clear-console').addEventListener('click', () => {
      document.getElementById('console-logs-stream').innerHTML = '';
      this.systemLogs = [];
    });
  }

  /* Log system */
  log(agent, message, type = 'info') {
    const timestamp = new Date().toTimeString().split(' ')[0];
    const logObj = { timestamp, agent, event: message, type };
    this.systemLogs.push(logObj);

    // Format for terminal display
    const logLine = document.createElement('div');
    logLine.className = 'console-log-line font-mono';
    
    let typeClass = 'log-success';
    if (type === 'warning') typeClass = 'log-warning';
    if (type === 'error') typeClass = 'log-error';
    
    logLine.innerHTML = `<span class="log-time">[${timestamp}]</span> <span class="${typeClass}">[${agent}]</span> ${message}`;
    
    const stream = document.getElementById('console-logs-stream');
    if (stream) {
      stream.appendChild(logLine);
      stream.scrollTop = stream.scrollHeight;
    }

    // Also output to dev console in JSON style for developers
    console.log(`[${timestamp}] JSON Log:`, JSON.stringify(logObj));
  }

  /* Status Badge controller */
  setAgentStatus(agentId, status) {
    // status: waiting | fetching | synced | failed
    const cardMap = {
      LocationAgent: 'card-agent-location',
      WeatherHarvester: 'card-agent-weather',
      CelestialCalculator: 'card-agent-celestial',
      InsightAgent: 'card-agent-insight'
    };

    const card = document.getElementById(cardMap[agentId]);
    if (!card) return;
    
    const badge = card.querySelector('.agent-status-badge');
    badge.className = `agent-status-badge ${status}`;
    badge.innerText = status.charAt(0).toUpperCase() + status.slice(1);
    
    // Also sync the checklist in step 3 if active
    const checkMap = {
      LocationAgent: 'chk-geonames',
      WeatherHarvester: 'chk-weather',
      CelestialCalculator: 'chk-solar', // also lunar & timezone
    };
    const chk = document.getElementById(checkMap[agentId]);
    if (chk) {
      chk.className = status;
      const icon = chk.querySelector('.status-icon');
      if (status === 'synced') icon.innerText = 'check_circle';
      else if (status === 'fetching') icon.innerText = 'sync';
      else if (status === 'failed') icon.innerText = 'error';
      else icon.innerText = 'pending';
    }
  }

  /* Transition between onboarding slides */
  transitionOnboardingStep(fromId, toId) {
    document.getElementById(fromId).classList.remove('active');
    document.getElementById(toId).classList.add('active');
  }

  /* Verification display */
  showLocationPreview(loc) {
    document.getElementById('step-location').classList.remove('active');
    document.getElementById('step-preview').classList.add('active');
    
    document.getElementById('preview-city-country').innerText = `${loc.name}, ${loc.country}`;
    document.getElementById('preview-lat').innerText = loc.lat.toFixed(4);
    document.getElementById('preview-lon').innerText = loc.lon.toFixed(4);
    document.getElementById('preview-alt').innerText = loc.altitude ? `${loc.altitude}m` : '--';
    
    this.activeLocation = loc;
  }

  /* Result dropdowns */
  displaySearchResults(results, containerId, isMultiTrack = false) {
    const container = document.getElementById(containerId);
    container.innerHTML = '';
    
    if (results.length === 0) {
      container.classList.add('hidden');
      return;
    }

    container.classList.remove('hidden');
    results.forEach(res => {
      const item = document.createElement('div');
      item.className = 'dropdown-item';
      item.innerHTML = `<span class="material-icons-round">location_on</span> <div><strong>${res.name}</strong>, <span style="font-size:0.75rem">${res.fullName}</span></div>`;
      
      item.addEventListener('click', () => {
        container.classList.add('hidden');
        if (isMultiTrack) {
          const success = this.locationAgent.addSecondaryLocation(res);
          if (success) {
            this.renderSecondaryChips();
            document.getElementById('secondary-location-input').value = '';
          }
        } else {
          this.setAgentStatus('LocationAgent', 'synced');
          this.showLocationPreview({
            id: 'primary',
            lat: res.lat,
            lon: res.lon,
            altitude: res.altitude,
            name: res.name,
            country: res.country,
            countryCode: res.countryCode,
            language: this.locationAgent.language
          });
        }
      });
      container.appendChild(item);
    });
  }

  /* Multi track UI updates */
  setupV2ProfileUI() {
    // Load pre-existing chips
    this.renderSecondaryChips();
  }

  renderSecondaryChips() {
    const container = document.getElementById('selected-locations-chips');
    container.innerHTML = '';
    
    this.locationAgent.secondaryLocations.forEach(loc => {
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.innerHTML = `${loc.name}, ${loc.countryCode} <span class="material-icons-round chip-close">close</span>`;
      chip.querySelector('.chip-close').addEventListener('click', () => {
        this.locationAgent.removeSecondaryLocation(loc.id);
        this.renderSecondaryChips();
      });
      container.appendChild(chip);
    });
  }

  /* API Key Handlers */
  getApiKey(service) {
    return localStorage.getItem(`geoscope_key_${service}`);
  }

  isEvaluationMode() {
    const forceEval = document.getElementById('toggle-force-evaluation').checked;
    return forceEval;
  }

  openSettingsModal() {
    document.getElementById('key-gemini').value = this.getApiKey('gemini') || '';
    document.getElementById('key-weather').value = this.getApiKey('weather') || '';
    document.getElementById('key-timezone').value = this.getApiKey('timezone') || '';
    document.getElementById('key-geonames').value = this.getApiKey('geonames') || '';
    document.getElementById('settings-modal').classList.add('active');
  }

  saveSettings() {
    localStorage.setItem('geoscope_key_gemini', document.getElementById('key-gemini').value);
    localStorage.setItem('geoscope_key_weather', document.getElementById('key-weather').value);
    localStorage.setItem('geoscope_key_timezone', document.getElementById('key-timezone').value);
    localStorage.setItem('geoscope_key_geonames', document.getElementById('key-geonames').value);
    
    const forceEval = document.getElementById('toggle-force-evaluation').checked;
    localStorage.setItem('geoscope_force_evaluation', forceEval ? 'true' : 'false');
    
    document.getElementById('settings-modal').classList.remove('active');
    this.log('Orchestrator', 'System credentials database updated.');
  }

  /* STEP 3 PIPELINE RUNNER */
  async launchHarvestingPipeline() {
    this.log('Orchestrator', 'Firing concurrent geo-environmental data harvesting arrays...');
    
    const lat = this.activeLocation.lat;
    const lon = this.activeLocation.lon;
    
    // Update statuses to fetching
    this.setAgentStatus('WeatherHarvester', 'fetching');
    this.setAgentStatus('CelestialCalculator', 'fetching');
    
    const progressNode = document.getElementById('harvest-progress');
    progressNode.style.width = '20%';
    
    // Check GeoNames checklist status specifically
    document.getElementById('chk-geonames').className = 'synced';
    document.getElementById('chk-geonames').querySelector('.status-icon').innerText = 'check_circle';
    
    // Load timezone & solar times in parallel
    const pWeather = this.weatherHarvester.fetchWeatherData(lat, lon);
    progressNode.style.width = '40%';
    
    const pCelestial = this.celestialCalculator.fetchCelestialData(lat, lon);
    progressNode.style.width = '70%';

    try {
      const [weatherData, celestialData] = await Promise.all([pWeather, pCelestial]);
      
      this.harvestedPayload = {
        location: this.activeLocation,
        weather: weatherData,
        celestial: celestialData
      };
      
      this.setAgentStatus('WeatherHarvester', 'synced');
      this.setAgentStatus('CelestialCalculator', 'synced');
      
      // Update Step 3 checklist items to synced
      document.getElementById('chk-weather').className = 'synced';
      document.getElementById('chk-weather').querySelector('.status-icon').innerText = 'check_circle';
      document.getElementById('chk-timezone').className = 'synced';
      document.getElementById('chk-timezone').querySelector('.status-icon').innerText = 'check_circle';
      document.getElementById('chk-solar').className = 'synced';
      document.getElementById('chk-solar').querySelector('.status-icon').innerText = 'check_circle';
      document.getElementById('chk-lunar').className = 'synced';
      document.getElementById('chk-lunar').querySelector('.status-icon').innerText = 'check_circle';
      
      progressNode.style.width = '100%';
      this.log('Orchestrator', 'Global environmental harvesting sync complete.', 'success');
      
      // Enable dashboard button
      const btn = document.getElementById('btn-generate-dashboard');
      btn.classList.remove('disabled');
      btn.removeAttribute('disabled');
    } catch (err) {
      this.log('Orchestrator', `Data collection sequence error: ${err.message}`, 'error');
      this.setAgentStatus('WeatherHarvester', 'failed');
      this.setAgentStatus('CelestialCalculator', 'failed');
    }
  }

  /* STEP 4 DASHBOARD RENDER */
  renderDashboard() {
    this.log('Orchestrator', 'Constructing responsive graphical cards...');
    const data = this.harvestedPayload;
    
    // 1. Meta Bar Updates
    document.getElementById('meta-location-string').innerText = `${data.location.name}, ${data.location.country}`;
    document.getElementById('meta-time-string').innerText = data.celestial.localTime.substring(11, 16);
    
    const dstBadge = document.getElementById('badge-dst');
    const lang = this.locationAgent.language;
    if (data.celestial.isDST) {
      dstBadge.className = 'badge badge-active';
      dstBadge.innerText = this.translations[lang].dstActive;
    } else {
      dstBadge.className = 'badge badge-inactive';
      dstBadge.innerText = this.translations[lang].dstInactive;
    }

    // Initialize real-time time ticking inside metadata bar
    this.startMetaClock(data.celestial.timezone);

    // 2. Card A: Geocoordinates
    document.getElementById('val-lat').innerText = `${data.location.lat.toFixed(4)}°`;
    document.getElementById('val-lon').innerText = `${data.location.lon.toFixed(4)}°`;
    document.getElementById('val-alt').innerText = data.location.altitude !== 0 ? `${data.location.altitude} m` : '--';

    // 3. Card B: Climate Hub
    document.getElementById('val-temp').innerText = Math.round(data.weather.temp);
    document.getElementById('val-temp-minmax').innerText = `${Math.round(data.weather.tempMin)}°C / ${Math.round(data.weather.tempMax)}°C`;
    document.getElementById('val-wind').innerText = `${data.weather.windSpeed} km/h`;
    document.getElementById('val-humidity').innerText = `${data.weather.humidity}%`;
    
    const weatherIcon = document.getElementById('icon-weather-main');
    weatherIcon.innerText = this.weatherHarvester.mapWeatherStateToIcon(data.weather.weatherState);

    // 4. Card C: Environment Tracker
    const aqiVal = data.weather.aqi;
    document.getElementById('val-aqi').innerText = aqiVal;
    
    const aqiBadge = document.getElementById('badge-aqi');
    const aqiPointer = document.getElementById('pointer-aqi');
    
    // Percentage for gauge slider
    const aqiPercent = Math.min(100, (aqiVal / 300) * 100);
    aqiPointer.style.left = `${aqiPercent}%`;

    if (aqiVal <= 50) {
      aqiBadge.className = 'aqi-badge badge-good';
      aqiBadge.innerText = lang === 'bn' ? 'ভালো' : (lang === 'hi' ? 'अच्छा' : 'Good');
    } else if (aqiVal <= 100) {
      aqiBadge.className = 'aqi-badge badge-moderate';
      aqiBadge.innerText = lang === 'bn' ? 'পরিমিত' : (lang === 'hi' ? 'मध्यम' : 'Moderate');
    } else {
      aqiBadge.className = 'aqi-badge badge-unhealthy';
      aqiBadge.innerText = lang === 'bn' ? 'অস্বাস্থ্যকর' : (lang === 'hi' ? 'अस्वस्थ' : 'Unhealthy');
    }

    // Precipitation Risk Gauge
    document.getElementById('val-precip').innerText = `${data.weather.precipitationProbability}%`;
    const fillPrecip = document.getElementById('fill-precip');
    // stroke-dasharray = 125. stroke-dashoffset = 125 (0%) to 0 (100%)
    const offset = 125 - (data.weather.precipitationProbability / 100) * 125;
    fillPrecip.style.strokeDashoffset = offset;

    // 5. Card D: Celestial Orbit
    document.getElementById('val-sunrise').innerText = data.celestial.sunrise;
    document.getElementById('val-sunset').innerText = data.celestial.sunset;
    document.getElementById('val-moon-phase').innerText = this.translateMoonPhase(data.celestial.moonPhaseName);
    document.getElementById('val-moon-rise-set').innerText = `${data.celestial.moonrise} / ${data.celestial.moonset}`;

    // 6. Card E: 5-Day Forecast
    this.renderForecastCards();

    // 7. Nearby Places Carousel
    this.renderNearbyPlaces();

    // 8. Trigger V2 Location Switcher Bar if active
    this.renderLocationSwitcherBar();

    // 9. Phase 5: Stream AI Insights
    this.runInsightStreaming();
  }

  renderForecastCards() {
    const strip = document.getElementById('forecast-strip');
    strip.innerHTML = '';
    
    this.harvestedPayload.weather.forecast.forEach(item => {
      const card = document.createElement('div');
      card.className = 'forecast-day-card';
      card.innerHTML = `
        <span class="forecast-day-name">${item.day}</span>
        <span class="material-icons-round forecast-icon">${item.icon}</span>
        <span class="forecast-temp">${item.temp}°C</span>
        <span class="forecast-precip"><span class="material-icons-round" style="font-size:10px">umbrella</span>${item.rainRisk}%</span>
      `;
      strip.appendChild(card);
    });
  }

  renderNearbyPlaces() {
    const carousel = document.getElementById('places-carousel');
    carousel.innerHTML = '';
    
    // Generate 4 interesting places close to coordinate
    const lat = this.activeLocation.lat;
    const lon = this.activeLocation.lon;

    const places = [
      { name: 'Eco Nature Park', type: 'park', dist: 1.2, img: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=300&q=80', icon: 'forest' },
      { name: 'City Science Centre', type: 'museum', dist: 3.4, img: 'https://images.unsplash.com/photo-1544644181-1484b3fdfc62?auto=format&fit=crop&w=300&q=80', icon: 'museum' },
      { name: 'Sunset Lake Viewpoint', type: 'sight', dist: 2.1, img: 'https://images.unsplash.com/photo-1466692476868-aef1dfb1e735?auto=format&fit=crop&w=300&q=80', icon: 'visibility' },
      { name: 'Heritage Town Plaza', type: 'landmark', dist: 4.8, img: 'https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=300&q=80', icon: 'fort' }
    ];

    places.forEach(place => {
      const card = document.createElement('div');
      card.className = 'place-card';
      card.innerHTML = `
        <div class="place-img-wrapper">
          <img src="${place.img}" alt="${place.name}" class="place-img" onerror="this.style.display='none'">
          <span class="material-icons-round place-fallback-img">${place.icon}</span>
        </div>
        <div class="place-info">
          <div class="place-name">${place.name}</div>
          <div class="place-distance">${place.dist} km away</div>
        </div>
      `;
      carousel.appendChild(card);
    });
  }

  /* Location switch bar (V2 feature) */
  renderLocationSwitcherBar() {
    const bar = document.getElementById('location-manager-bar');
    const container = document.getElementById('location-view-chips');
    container.innerHTML = '';

    if (this.locationAgent.secondaryLocations.length === 0) {
      bar.classList.add('hidden');
      return;
    }

    bar.classList.remove('hidden');

    // Create chip for Primary Location
    const primaryChip = document.createElement('button');
    primaryChip.className = `chip-toggle ${this.activeLocation.id === 'primary' ? 'active' : ''}`;
    primaryChip.innerText = this.translations[this.locationAgent.language].noSecondaryText;
    primaryChip.addEventListener('click', () => {
      this.switchActiveView('primary');
    });
    container.appendChild(primaryChip);

    // Create chips for saved secondary locations
    this.locationAgent.secondaryLocations.forEach(loc => {
      const chip = document.createElement('button');
      chip.className = `chip-toggle ${this.activeLocation.id === loc.id ? 'active' : ''}`;
      chip.innerText = loc.name;
      chip.addEventListener('click', () => {
        this.switchActiveView(loc.id);
      });
      container.appendChild(chip);
    });
  }

  async switchActiveView(locId) {
    if (this.activeLocation.id === locId) return;

    this.log('Orchestrator', `Switching dashboard view context to location ID: ${locId}...`);

    let targetLoc;
    if (locId === 'primary') {
      targetLoc = this.locationAgent.primaryLocation;
    } else {
      targetLoc = this.locationAgent.secondaryLocations.find(l => l.id === locId);
    }

    this.activeLocation = targetLoc;

    // Run harvester step 3 for this location
    this.setAgentStatus('WeatherHarvester', 'fetching');
    this.setAgentStatus('CelestialCalculator', 'fetching');

    try {
      const pWeather = this.weatherHarvester.fetchWeatherData(targetLoc.lat, targetLoc.lon);
      const pCelestial = this.celestialCalculator.fetchCelestialData(targetLoc.lat, targetLoc.lon);

      const [weatherData, celestialData] = await Promise.all([pWeather, pCelestial]);
      
      this.harvestedPayload = {
        location: this.activeLocation,
        weather: weatherData,
        celestial: celestialData
      };
      
      this.setAgentStatus('WeatherHarvester', 'synced');
      this.setAgentStatus('CelestialCalculator', 'synced');
      
      // Rerender dashboard components
      this.renderDashboard();
    } catch (err) {
      this.log('Orchestrator', `Failed to transition view to target location: ${err.message}`, 'error');
    }
  }

  /* STEP 5: AI INSIGHTS GENERATION */
  async runInsightStreaming() {
    this.setAgentStatus('InsightAgent', 'fetching');
    
    const summaryText = document.getElementById('ai-summary-text');
    const bulletList = document.getElementById('ai-recommendations-list');
    const indicator = document.getElementById('ai-generating-indicator');

    summaryText.innerText = '';
    bulletList.innerHTML = '';
    indicator.classList.remove('hidden');

    try {
      await this.insightAgent.streamInsights(this.harvestedPayload, (chunk) => {
        // Update summary text
        if (chunk.summary) {
          summaryText.innerText = chunk.summary;
        }
        
        // Update recommendations bullets
        if (chunk.bullets && chunk.bullets.length > 0) {
          bulletList.innerHTML = '';
          chunk.bullets.forEach(b => {
            const li = document.createElement('li');
            li.innerText = b;
            bulletList.appendChild(li);
          });
        }
      });

      indicator.classList.add('hidden');
      this.setAgentStatus('InsightAgent', 'synced');
    } catch (err) {
      this.log('Orchestrator', `Insight generator error: ${err.message}`, 'error');
      this.setAgentStatus('InsightAgent', 'failed');
      indicator.classList.add('hidden');
    }
  }

  /* Clock function for timezone rendering */
  startMetaClock(timezone) {
    if (this.metaClockInterval) clearInterval(this.metaClockInterval);
    
    const updateTime = () => {
      try {
        const timeStr = new Date().toLocaleTimeString('en-US', {
          timeZone: timezone,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false
        });
        document.getElementById('meta-time-string').innerText = timeStr;
      } catch {
        // Fallback
        document.getElementById('meta-time-string').innerText = new Date().toTimeString().split(' ')[0];
      }
    };
    
    updateTime();
    this.metaClockInterval = setInterval(updateTime, 1000);
  }

  /* Dynamic UI Translators */
  updateUIForLanguage() {
    const lang = this.locationAgent.language;
    const t = this.translations[lang] || this.translations.en;

    // Direct UI string bindings
    document.title = `${t.appTitle} - ${t.appTagline}`;
    document.querySelector('.app-title').innerText = t.appTitle;
    document.querySelector('.app-tagline').innerText = t.appTagline;

    document.getElementById('onboarding-title').innerText = t.onboardingTitle;
    document.getElementById('onboarding-subtitle').innerText = t.onboardingSubtitle;
    document.querySelector('#btn-next-lang .btn-text').innerText = t.btnNextLang;
    
    document.getElementById('location-prompt-title').innerText = t.locationPromptTitle;
    document.getElementById('location-prompt-text').innerText = t.locationPromptText;
    document.querySelector('#btn-request-location span:not(.material-icons-round)').innerText = t.btnAllowLocation;
    document.getElementById('divider-text').innerText = t.dividerText;
    
    document.getElementById('preview-title').innerText = t.previewTitle;
    document.getElementById('preview-lbl-place').innerText = t.previewLabel;
    document.getElementById('btn-confirm-text').innerText = t.btnConfirmLocation;

    document.getElementById('profile-title').innerText = t.profileTitle;
    document.getElementById('oauth-desc').innerText = t.oauthDesc;
    document.getElementById('btn-oauth-text').innerText = t.btnOauthText;
    document.getElementById('oauth-user-name').innerText = t.oauthSuccess;
    document.getElementById('lbl-multi-location').innerText = t.lblMultiLocation;
    document.getElementById('btn-harvest-text').innerText = t.btnHarvestText;

    document.getElementById('harvest-title').innerText = t.harvestTitle;
    document.getElementById('harvest-desc').innerText = t.harvestDesc;
    document.getElementById('btn-dashboard-text').innerText = t.btnDashboardText;

    document.getElementById('lbl-switch-view').innerText = t.lblSwitchView;
    document.getElementById('lbl-agent-status-title').innerText = t.lblAgentStatusTitle;
    document.getElementById('lbl-role-location').innerText = t.lblRoleLocation;
    document.getElementById('lbl-role-weather').innerText = t.lblRoleWeather;
    document.getElementById('lbl-role-celestial').innerText = t.lblRoleCelestial;
    document.getElementById('lbl-role-insight').innerText = t.lblRoleInsight;

    document.getElementById('lbl-card-coord-title').innerText = t.lblCardCoordTitle;
    document.getElementById('lbl-card-forecast-title').innerText = t.lblCardForecastTitle;
    document.getElementById('lbl-card-climate-title').innerText = t.lblCardClimateTitle;
    document.getElementById('lbl-minmax').innerText = t.lblMinMax;
    document.getElementById('lbl-wind').innerText = t.lblWind;
    document.getElementById('lbl-humidity').innerText = t.lblHumidity;
    document.getElementById('lbl-card-env-title').innerText = t.lblCardEnvTitle;
    document.getElementById('lbl-aqi').innerText = t.lblAqi;
    document.getElementById('lbl-precip').innerText = t.lblPrecip;
    document.getElementById('lbl-card-celestial-title').innerText = t.lblCardCelestialTitle;
    document.getElementById('lbl-sun-cycle').innerText = t.lblSunCycle;
    document.getElementById('lbl-sunrise').innerText = t.lblSunrise;
    document.getElementById('lbl-sunset').innerText = t.lblSunset;
    document.getElementById('lbl-moon-cycle').innerText = t.lblMoonCycle;
    document.getElementById('lbl-moon-phase').innerText = t.lblMoonPhase;
    document.getElementById('lbl-card-places-title').innerText = t.lblCardPlacesTitle;
    document.getElementById('lbl-badge-ai').innerText = t.lblBadgeAi;
    document.getElementById('lbl-console-title').innerText = t.lblConsoleTitle;
    document.querySelector('.refresh-btn-text').innerText = t.refreshText;

    document.querySelectorAll('.ad-label').forEach(el => el.innerText = t.sponsored);

    // If dashboard already exists, translate the dynamic contents
    if (this.harvestedPayload) {
      document.getElementById('val-moon-phase').innerText = this.translateMoonPhase(this.harvestedPayload.celestial.moonPhaseName);
      
      const dstBadge = document.getElementById('badge-dst');
      if (this.harvestedPayload.celestial.isDST) {
        dstBadge.innerText = t.dstActive;
      } else {
        dstBadge.innerText = t.dstInactive;
      }
      this.renderLocationSwitcherBar();
    }
  }

  translateMoonPhase(phaseName) {
    const lang = this.locationAgent.language;
    const mapping = {
      bn: {
        'New Moon': 'নতুন চাঁদ (অমাবস্যা)',
        'Waxing Crescent': 'ক্রমবর্ধমান অর্ধচন্দ্র',
        'First Quarter': 'প্রথম চতুর্থাংশ',
        'Waxing Gibbous': 'ক্রমবর্ধমান কুঁজযুক্ত চাঁদ',
        'Full Moon': 'পূর্ণিমা',
        'Waning Gibbous': 'ক্ষয়িষ্ণু কুঁজযুক্ত চাঁদ',
        'Last Quarter': 'শেষ চতুর্থাংশ',
        'Waning Crescent': 'ক্ষয়িষ্ণু অর্ধচন্দ্র'
      },
      hi: {
        'New Moon': 'नया चाँद (अमावस्या)',
        'Waxing Crescent': 'बालचंद्र',
        'First Quarter': 'प्रथम चतुर्थांश',
        'Waxing Gibbous': 'कुबड़ा चाँद',
        'Full Moon': 'पूर्णिमा',
        'Waning Gibbous': 'घटता कुबड़ा चाँद',
        'Last Quarter': 'अंतिम चतुर्थांश',
        'Waning Crescent': 'घटता बालचंद्र'
      }
    };
    return mapping[lang]?.[phaseName] || phaseName;
  }

  /* Full reset of the pipeline */
  refreshApp() {
    this.log('Orchestrator', 'Force refreshing and clearing location cache maps...');
    
    // Clear caches in memory
    this.harvestedPayload = null;
    this.activeLocation = null;
    
    if (this.metaClockInterval) clearInterval(this.metaClockInterval);
    
    // Set status back to waiting
    this.setAgentStatus('LocationAgent', 'waiting');
    this.setAgentStatus('WeatherHarvester', 'waiting');
    this.setAgentStatus('CelestialCalculator', 'waiting');
    this.setAgentStatus('InsightAgent', 'waiting');
    
    // Reset Checklist UI
    document.getElementById('chk-geonames').className = 'waiting';
    document.getElementById('chk-geonames').querySelector('.status-icon').innerText = 'pending';
    document.getElementById('chk-weather').className = 'waiting';
    document.getElementById('chk-weather').querySelector('.status-icon').innerText = 'pending';
    document.getElementById('chk-timezone').className = 'waiting';
    document.getElementById('chk-timezone').querySelector('.status-icon').innerText = 'pending';
    document.getElementById('chk-solar').className = 'waiting';
    document.getElementById('chk-solar').querySelector('.status-icon').innerText = 'pending';
    document.getElementById('chk-lunar').className = 'waiting';
    document.getElementById('chk-lunar').querySelector('.status-icon').innerText = 'pending';

    // Show onboarding back on top
    const overlay = document.getElementById('onboarding-overlay');
    overlay.classList.add('active');
    
    // Reset steps
    document.getElementById('step-language').classList.remove('active');
    document.getElementById('step-location').classList.remove('active');
    document.getElementById('step-preview').classList.remove('active');
    document.getElementById('step-profile-v2').classList.remove('active');
    document.getElementById('step-harvest-status').classList.remove('active');
    
    document.getElementById('step-language').classList.add('active');
    
    // Reset forms
    document.getElementById('manual-search-container').classList.add('hidden');
    document.getElementById('manual-search-input').value = '';
    document.getElementById('btn-clear-search').classList.add('hidden');
    document.getElementById('search-results-dropdown').classList.add('hidden');
    
    document.getElementById('btn-google-oauth').classList.remove('disabled', 'hidden');
    document.getElementById('oauth-success-badge').classList.add('hidden');
    document.getElementById('secondary-location-input').value = '';
    document.getElementById('secondary-results-dropdown').classList.add('hidden');
    
    document.getElementById('harvest-progress').style.width = '0%';
    document.getElementById('btn-generate-dashboard').classList.add('disabled');
    document.getElementById('btn-generate-dashboard').setAttribute('disabled', 'true');
    
    this.log('Orchestrator', 'App state cleared. Ready for initialization.');
  }
}
