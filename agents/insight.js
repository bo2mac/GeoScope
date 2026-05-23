/**
 * GeoScope InsightAgent
 * Connects to Google Gemini 2.5 Flash API to stream hyper-local summaries
 * and safety/comfort weather recommendations in Bengali, English, and Hindi.
 */

export class InsightAgent {
  constructor(orchestrator) {
    this.orchestrator = orchestrator;
  }

  /**
   * Main entry point to stream weather insights.
   * @param {Object} payload Combined data from all harvesters
   * @param {Function} onChunk Callback for stream updates: (type, text) where type is 'summary' or 'bullet'
   */
  async streamInsights(payload, onChunk) {
    const apiKey = this.orchestrator.getApiKey('gemini');
    const isEvaluation = this.orchestrator.isEvaluationMode();

    const locationName = payload.location.name;
    const country = payload.location.country;
    const lat = payload.location.lat;
    const lon = payload.location.lon;
    const altitude = payload.location.altitude;
    const language = payload.location.language;

    const temp = payload.weather.temp;
    const tempMin = payload.weather.tempMin;
    const tempMax = payload.weather.tempMax;
    const humidity = payload.weather.humidity;
    const windSpeed = payload.weather.windSpeed;
    const precipitationProbability = payload.weather.precipitationProbability;
    const aqi = payload.weather.aqi;
    const weatherState = payload.weather.weatherState;
    const weatherDesc = payload.weather.weatherDesc;
    const sunrise = payload.celestial.sunrise;
    const sunset = payload.celestial.sunset;
    const moonPhaseName = payload.celestial.moonPhaseName;
    
    const forecastSummary = payload.weather.forecast
      .map(f => `${f.day}: ${f.temp}°C (${f.rainRisk}% rain)`)
      .join(', ');

    // Prompt construction
    const prompt = `
You are the AI Environmental Assistant for the GeoScope app.
Analyze the following hyper-local environmental and celestial data for a user in ${locationName}, ${country} (Coordinates: ${lat.toFixed(4)}, ${lon.toFixed(4)}, Altitude: ${altitude}m):
- Current Temperature: ${temp}°C (Min: ${tempMin}°C, Max: ${tempMax}°C)
- Wind Speed: ${windSpeed} km/h
- Relative Humidity: ${humidity}%
- Precipitation/Snow Probability: ${precipitationProbability}%
- Air Quality Index (AQI): ${aqi}
- Weather State: ${weatherState} (${weatherDesc})
- Sunrise: ${sunrise}, Sunset: ${sunset}
- Moon Phase: ${moonPhaseName}
- Forecast: ${forecastSummary}

Generate the response in the user's selected language: ${language} (en = English, bn = Bengali, hi = Hindi).
The response MUST follow this exact format:
[SUMMARY]
Write exactly one paragraph summarizing the ambient environmental and celestial conditions, calling out any interesting factors (like the moon phase, temperature bounds, or sunrise/sunset). Keep it vivid and engaging.

[RECOMMENDATIONS]
Provide exactly 1, 2, or 3 (maximum 3) highly actionable safety/comfort recommendations in the form of bullet points starting with a hyphen (-).
Each recommendation must be tied to specific numbers in the ambient data (e.g. weather state, AQI, temp bounds, precipitation risk).
Example format in English:
- Since the AQI is ${aqi} (Unhealthy), consider wearing an N95 mask if outdoors today.
- With an ${precipitationProbability}% chance of rain, carry an umbrella if heading out.
- Temperatures will peak at ${tempMax}°C, stay hydrated.

Remember:
- Only output the [SUMMARY] and [RECOMMENDATIONS] blocks. Do not add any conversational introductions or meta-text.
- Translate everything dynamically into the chosen language (${language}).
- Stream the response.
    `.trim();

    if (isEvaluation || !apiKey) {
      this.orchestrator.log('InsightAgent', 'Executing in Evaluation Mode. Simulating Gemini stream...');
      return this.simulateGeminiStream(payload, onChunk);
    }

    this.orchestrator.log('InsightAgent', 'Connecting to Google Gemini 2.5 Flash streaming API...');

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?key=${apiKey}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: prompt
                }
              ]
            }
          ]
        })
      });

      if (!response.ok) {
        throw new Error(`Gemini API returned status ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let outputLength = 0;
      let streamedText = '';

      // Set up the state trackers for streaming parsing
      let currentSection = ''; // 'summary' or 'recommendations'
      let currentSummary = '';
      let currentBullets = [];

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // Regex parsing of current JSON array format from Gemini stream
        const textRegex = /"text"\s*:\s*"((?:[^"\\]|\\.)*)"/g;
        let match;
        let parsedTexts = [];
        
        while ((match = textRegex.exec(buffer)) !== null) {
          try {
            const txt = JSON.parse('"' + match[1] + '"');
            parsedTexts.push(txt);
          } catch (e) {
            // ignore partial strings
          }
        }

        const fullResult = parsedTexts.join('');
        if (fullResult.length > outputLength) {
          const newPart = fullResult.substring(outputLength);
          outputLength = fullResult.length;
          streamedText += newPart;

          // Parse streamedText structure in real-time
          this.parseStreamText(streamedText, onChunk);
        }
      }

      this.orchestrator.log('InsightAgent', 'Gemini 2.5 Flash streaming content generation finished successfully.');
    } catch (err) {
      this.orchestrator.log('InsightAgent', `Gemini stream failed: ${err.message}. Falling back to client-side simulated generator.`, 'warning');
      return this.simulateGeminiStream(payload, onChunk);
    }
  }

  /**
   * Real-time stream parsing engine
   */
  parseStreamText(text, onChunk) {
    let summary = '';
    let bullets = [];

    const summaryIndex = text.indexOf('[SUMMARY]');
    const recsIndex = text.indexOf('[RECOMMENDATIONS]');

    if (summaryIndex !== -1) {
      const start = summaryIndex + '[SUMMARY]'.length;
      if (recsIndex !== -1) {
        summary = text.substring(start, recsIndex).trim();
      } else {
        summary = text.substring(start).trim();
      }
    }

    if (recsIndex !== -1) {
      const recsText = text.substring(recsIndex + '[RECOMMENDATIONS]'.length).trim();
      bullets = recsText
        .split('\n')
        .map(b => b.trim())
        .filter(b => b.startsWith('-'))
        .map(b => b.substring(1).trim());
    }

    onChunk({
      summary: summary,
      bullets: bullets
    });
  }

  /**
   * Simulates the typing/streaming of hyper-local weather insights.
   * Supports Bengali, English, and Hindi.
   */
  async simulateGeminiStream(payload, onChunk) {
    const lang = payload.location.language;
    const aqi = payload.weather.aqi;
    const tempMax = payload.weather.tempMax;
    const precip = payload.weather.precipitationProbability;
    const city = payload.location.name;

    // Define localized messages
    const localContent = {
      en: {
        summary: `Currently in ${city}, the atmosphere reflects a ${payload.weather.weatherDesc} state with a temperature around ${payload.weather.temp}°C. Air quality parameters measure at ${aqi} index. Looking celestialward, the Sun sets today at ${payload.celestial.sunset} while the lunar cycle shines in a beautiful ${payload.celestial.moonPhaseName} phase.`,
        bullets: [
          aqi > 100 
            ? `AQI is ${aqi} (Unhealthy for sensitive groups)—Consider wearing a face mask if spending long periods outdoors.`
            : `AQI is ${aqi} (Good/Moderate)—Air quality is safe for normal outdoor activities.`,
          precip > 50
            ? `Precipitation probability is ${precip}%—Don't forget to carry an umbrella as rain is highly likely.`
            : `Precipitation risk is low (${precip}%)—No rain cover is required for your journeys today.`,
          tempMax > 32
            ? `Temperatures peak at ${tempMax}°C—Stay hydrated and limit direct exposure to high sun rays.`
            : `Cooler peaks of ${tempMax}°C—Comfortable weather conditions, light layers recommended.`
        ]
      },
      bn: {
        summary: `বর্তমানে ${city}-তে পরিবেশটি ${payload.weather.weatherDesc} অবস্থায় রয়েছে এবং তাপমাত্রা প্রায় ${payload.weather.temp}°C। বায়ুর মান নির্দেশক (AQI) ${aqi}-এ রেকর্ড করা হয়েছে। আকাশের দিকে তাকালে দেখা যায়, আজকে সূর্য অস্ত যাবে ${payload.celestial.sunset} এ এবং চাঁদের চক্রটি তার সুন্দর ${payload.celestial.moonPhaseName} দশায় অবস্থান করছে।`,
        bullets: [
          aqi > 100
            ? `বায়ুর মান (AQI) হলো ${aqi} (অস্বাস্থ্যকর)—বাইরে দীর্ঘ সময় কাটানোর সময় একটি মাস্ক ব্যবহার করার পরামর্শ দেওয়া হচ্ছে।`
            : `বায়ুর মান (AQI) হলো ${aqi} (ভালো/পরিমিত)—সাধারণ বহিরঙ্গন ক্রিয়াকলাপের জন্য বায়ু সম্পূর্ণ নিরাপদ।`,
          precip > 50
            ? `বৃষ্টির সম্ভাবনা ${precip}%—বাইরে যাওয়ার সময় ছাতা সাথে নিতে ভুলবেন না কারণ বৃষ্টির উচ্চ সম্ভাবনা রয়েছে।`
            : `বৃষ্টির ঝুঁকি খুবই কম (${precip}%)—আজকের ভ্রমণের জন্য বাড়তি ছাতা বা রেইনকোটের প্রয়োজন নেই।`,
          tempMax > 32
            ? `সর্বোচ্চ তাপমাত্রা ${tempMax}°C পর্যন্ত উঠতে পারে—পর্যাপ্ত জল পান করুন এবং সরাসরি সূর্যের আলো এড়িয়ে চলুন।`
            : `তাপমাত্রা সর্বোচ্চ ${tempMax}°C থাকবে—আরামদায়ক আবহাওয়া, কোনো বাড়তি গরম জামাকাপড়ের প্রয়োজন নেই।`
        ]
      },
      hi: {
        summary: `वर्तमान में ${city} में मौसम ${payload.weather.weatherDesc} बना हुआ है, जिसका तापमान लगभग ${payload.weather.temp}°C है। वायु गुणवत्ता सूचकांक (AQI) ${aqi} दर्ज किया गया है। खगोलीय चक्र के अनुसार, आज सूर्यास्त ${payload.celestial.sunset} पर होगा, जबकि चंद्र चक्र अपने सुंदर ${payload.celestial.moonPhaseName} चरण में चमक रहा है।`,
        bullets: [
          aqi > 100
            ? `वायु गुणवत्ता (AQI) ${aqi} (अस्वस्थ) है—बाहर लंबे समय तक रहने पर फेस मास्क पहनने पर विचार करें।`
            : `वायु गुणवत्ता (AQI) ${aqi} (अच्छा/सामान्य) है—बाहरी गतिविधियों के लिए वायु गुणवत्ता बिल्कुल सुरक्षित है।`,
          precip > 50
            ? `बारिश की संभावना ${precip}% है—बाहर जाते समय छाता ले जाना न भूलें, बारिश होने की पूरी संभावना है।`
            : `बारिश का जोखिम कम (${precip}%) है—आज आपकी यात्राओं के लिए किसी रेन कवर की आवश्यकता नहीं है।`,
          tempMax > 32
            ? `तापमान ${tempMax}°C तक पहुंच सकता है—हाइड्रेटेड रहें और सीधी धूप में जाने से बचें।`
            : `अधिकतम तापमान ${tempMax}°C तक रहेगा—मौसम सुहावना रहेगा, हल्के आरामदायक कपड़े पहनने की सलाह दी जाती है।`
        ]
      }
    };

    const activeText = localContent[lang] || localContent.en;

    // Simulate character-by-character typing for the summary
    let sumText = '';
    for (let i = 0; i < activeText.summary.length; i += 3) {
      sumText = activeText.summary.substring(0, i + 3);
      onChunk({
        summary: sumText,
        bullets: []
      });
      await new Promise(resolve => setTimeout(resolve, 15));
    }

    // Wait a brief second, then stream bullets
    let activeBullets = [];
    for (let b = 0; b < activeText.bullets.length; b++) {
      let bText = '';
      for (let i = 0; i < activeText.bullets[b].length; i += 2) {
        bText = activeText.bullets[b].substring(0, i + 2);
        const tempBullets = [...activeBullets, bText];
        onChunk({
          summary: activeText.summary,
          bullets: tempBullets
        });
        await new Promise(resolve => setTimeout(resolve, 10));
      }
      activeBullets.push(activeText.bullets[b]);
      await new Promise(resolve => setTimeout(resolve, 200));
    }
  }
}
