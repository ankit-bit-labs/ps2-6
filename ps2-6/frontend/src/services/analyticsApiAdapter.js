// Backend-ready data service adapter.
// Currently persists everything in localStorage under DEMO DATA mode.
// When a REST backend is connected later, configure backendBaseUrl in Settings
// (or set VITE_API_BASE_URL) and flip backendMode to "rest-api".

import { createInitialDemoDataset } from "./analyticsDemoData.js";

const STORAGE_KEY = "power_monitor_portal_state_v1";
const SESSION_KEY = "power_monitor_session_v1";

function safeParse(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function loadPortalState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = safeParse(raw);
      if (parsed && parsed.areas && parsed.consumers && parsed.transformers) {
        return {
          ...parsed,
          settings: {
            weatherProvider: parsed.settings?.weatherApiUrl ? "custom-url" : "sample",
            weatherCity: "",
            weatherApiUrl: "",
            ...parsed.settings,
          },
        };
      }
    }
  } catch {
    // Fallback cleanly if storage is unavailable
  }
  const initial = createInitialDemoDataset();
  savePortalState(initial);
  return initial;
}

export function savePortalState(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in demo mode
  }
}

export function resetPortalState() {
  const fresh = createInitialDemoDataset();
  savePortalState(fresh);
  return fresh;
}

export function loadSession() {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (raw) {
      const parsed = safeParse(raw);
      if (typeof parsed?.isAuthenticated === "boolean") return parsed;
    }
  } catch {
    // ignore
  }
  return { isAuthenticated: true, signedInAt: new Date().toISOString() };
}

export function saveSession(session) {
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore
  }
}

// Future-ready REST endpoint contract helpers
export function getApiEndpointConfig(settings) {
  const baseUrl = (settings?.backendBaseUrl || import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
  return {
    baseUrl,
    enabled: Boolean(baseUrl && settings?.backendMode === "rest-api"),
    endpoints: {
      dashboard: `${baseUrl}/api/dashboard/summary`,
      consumption: `${baseUrl}/api/consumption`,
      areas: `${baseUrl}/api/areas`,
      peakDemand: `${baseUrl}/api/demand/peak`,
      consumers: `${baseUrl}/api/consumers/anomalies`,
      transformers: `${baseUrl}/api/transformers`,
      weather: `${baseUrl}/api/weather`,
      transfers: `${baseUrl}/api/reports/transfers`,
      profile: `${baseUrl}/api/account/profile`,
    },
  };
}

// Map WMO weather codes (Open-Meteo) to clean human-readable conditions
function wmoCodeToCondition(code) {
  const n = Number(code);
  if (n === 0) return "Clear Sky";
  if (n === 1) return "Mainly Clear";
  if (n === 2) return "Partly Cloudy";
  if (n === 3) return "Overcast Cloudy";
  if (n === 45 || n === 48) return "Foggy & Cloudy";
  if (n >= 51 && n <= 57) return "Light Drizzle";
  if (n >= 61 && n <= 65) return "Rain Showers";
  if (n >= 66 && n <= 67) return "Freezing Rain";
  if (n >= 71 && n <= 77) return "Snowfall";
  if (n >= 80 && n <= 82) return "Heavy Rain Showers";
  if (n >= 85 && n <= 86) return "Snow Showers";
  if (n >= 95) return "Thunderstorm & Rain";
  return "Partly Sunny";
}

function formatDayShort(isoDate) {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("en-IN", { weekday: "short" });
}

function formatDateLabel(isoDate) {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

function titleCase(str) {
  return String(str || "")
    .split(" ")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

// Normalize responses from Open-Meteo, OpenWeatherMap, WeatherAPI.com, or custom JSON endpoints
function normalizeWeatherResponse(data, fallbackLocation) {
  if (!data || typeof data !== "object") {
    throw new Error("Empty or invalid JSON response");
  }

  const nowStamp = new Date().toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  // 1. Open-Meteo schema
  if (data.current && typeof data.current.temperature_2m === "number") {
    const temp = Number(data.current.temperature_2m.toFixed(1));
    const feelsLike =
      typeof data.current.apparent_temperature === "number"
        ? Number(data.current.apparent_temperature.toFixed(1))
        : temp;
    const forecast = [];
    if (data.daily?.time?.length) {
      for (let i = 0; i < Math.min(5, data.daily.time.length); i++) {
        const high = Math.round(data.daily.temperature_2m_max?.[i] ?? temp);
        const low = Math.round(data.daily.temperature_2m_min?.[i] ?? temp);
        forecast.push({
          day: formatDayShort(data.daily.time[i]),
          temp: Math.round((high + low) / 2),
          high,
          low,
          condition: wmoCodeToCondition(data.daily.weather_code?.[i] ?? data.current.weather_code),
          rainChance: Math.round(data.daily.precipitation_probability_max?.[i] ?? 0),
        });
      }
    }

    return {
      location: fallbackLocation || `${Number(data.latitude).toFixed(2)}, ${Number(data.longitude).toFixed(2)}`,
      updatedAt: nowStamp,
      current: {
        temperature: temp,
        feelsLike,
        humidity: Math.round(data.current.relative_humidity_2m ?? 0),
        rainfall: Number((data.current.precipitation ?? data.current.rain ?? 0).toFixed(1)),
        windSpeed: Number((data.current.wind_speed_10m ?? 0).toFixed(1)),
        condition: wmoCodeToCondition(data.current.weather_code),
      },
      forecast: forecast.length ? forecast : null,
      providerLabel: "Open-Meteo Live API",
    };
  }

  // 2. OpenWeatherMap current weather schema
  if (data.main && typeof data.main.temp === "number") {
    // Handle Kelvin automatically if units param wasn't supplied
    const toC = (v) => (v > 100 ? Number((v - 273.15).toFixed(1)) : Number(v.toFixed(1)));
    const temp = toC(data.main.temp);
    const feelsLike = typeof data.main.feels_like === "number" ? toC(data.main.feels_like) : temp;
    const windSpeedKmh =
      typeof data.wind?.speed === "number" ? Number((data.wind.speed * 3.6).toFixed(1)) : 0;
    const rainfall = Number((data.rain?.["1h"] ?? data.rain?.["3h"] ?? 0).toFixed(1));
    const desc = data.weather?.[0]?.description || data.weather?.[0]?.main || "Clear";

    return {
      location: data.name
        ? `${data.name}${data.sys?.country ? `, ${data.sys.country}` : ""}`
        : fallbackLocation || "Configured Location",
      updatedAt: nowStamp,
      current: {
        temperature: temp,
        feelsLike,
        humidity: Math.round(data.main.humidity ?? 0),
        rainfall,
        windSpeed: windSpeedKmh,
        condition: titleCase(desc),
      },
      forecast: null,
      providerLabel: "OpenWeatherMap API",
    };
  }

  // 3. WeatherAPI.com schema
  if (data.current && typeof data.current.temp_c === "number") {
    const forecast = [];
    const days = data.forecast?.forecastday || [];
    for (let i = 0; i < Math.min(5, days.length); i++) {
      const fd = days[i];
      forecast.push({
        day: formatDayShort(fd.date),
        temp: Math.round(fd.day?.avgtemp_c ?? data.current.temp_c),
        high: Math.round(fd.day?.maxtemp_c ?? data.current.temp_c),
        low: Math.round(fd.day?.mintemp_c ?? data.current.temp_c),
        condition: fd.day?.condition?.text || "Partly Cloudy",
        rainChance: Math.round(fd.day?.daily_chance_of_rain ?? 0),
      });
    }

    return {
      location: data.location?.name
        ? `${data.location.name}${data.location.region ? `, ${data.location.region}` : ""}`
        : fallbackLocation || "Configured Location",
      updatedAt: nowStamp,
      current: {
        temperature: Number(data.current.temp_c.toFixed(1)),
        feelsLike: Number((data.current.feelslike_c ?? data.current.temp_c).toFixed(1)),
        humidity: Math.round(data.current.humidity ?? 0),
        rainfall: Number((data.current.precip_mm ?? 0).toFixed(1)),
        windSpeed: Number((data.current.wind_kph ?? 0).toFixed(1)),
        condition: data.current.condition?.text || "Clear",
      },
      forecast: forecast.length ? forecast : null,
      providerLabel: "WeatherAPI Feed",
    };
  }

  // 4. Custom normalized JSON schema: { temperature, humidity, rainfall, windSpeed, condition, feelsLike?, location?, forecast?, daily? }
  if (typeof data.temperature === "number") {
    return {
      location: data.location || fallbackLocation || "Custom Weather API",
      updatedAt: nowStamp,
      current: {
        temperature: Number(data.temperature.toFixed(1)),
        feelsLike:
          typeof data.feelsLike === "number"
            ? Number(data.feelsLike.toFixed(1))
            : Number(data.temperature.toFixed(1)),
        humidity: Math.round(Number(data.humidity ?? 0)),
        rainfall: Number(Number(data.rainfall ?? 0).toFixed(1)),
        windSpeed: Number(Number(data.windSpeed ?? 0).toFixed(1)),
        condition: data.condition || "Clear",
      },
      forecast: Array.isArray(data.forecast) && data.forecast.length ? data.forecast.slice(0, 5) : null,
      daily: Array.isArray(data.daily) && data.daily.length ? data.daily : null,
      providerLabel: "Custom Weather API",
    };
  }

  throw new Error(
    "Unrecognized JSON format. Supported: Open-Meteo, OpenWeatherMap, WeatherAPI, or { temperature, humidity, rainfall, windSpeed, condition }."
  );
}

// Fetch live weather based on user's chosen provider/location or custom API URL
export async function fetchConfiguredWeather(settings) {
  const provider =
    settings?.weatherProvider ||
    (settings?.weatherApiUrl?.trim() ? "custom-url" : settings?.weatherCity?.trim() ? "open-meteo" : "sample");

  if (provider === "sample") {
    return {
      ok: false,
      source: "sample",
      reason: "Using sample weather data. Select a live city or add a Weather API URL to show real weather.",
    };
  }

  // Mode 1: Open-Meteo live city weather (no API key required)
  if (provider === "open-meteo") {
    const city = (settings?.weatherCity || "").trim();
    if (!city) {
      return {
        ok: false,
        source: "sample",
        reason: "Enter a city name to load live weather data.",
      };
    }
    try {
      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`
      );
      if (!geoRes.ok) throw new Error(`Geocoding HTTP ${geoRes.status}`);
      const geoJson = await geoRes.json();
      const place = geoJson?.results?.[0];
      if (!place) {
        throw new Error(`City "${city}" was not found`);
      }

      const label = [place.name, place.admin1, place.country_code].filter(Boolean).join(", ");
      const forecastUrl =
        `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
        `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,weather_code,wind_speed_10m` +
        `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
        `&past_days=25&forecast_days=5&timezone=auto`;

      const wxRes = await fetch(forecastUrl);
      if (!wxRes.ok) throw new Error(`Weather API HTTP ${wxRes.status}`);
      const wxJson = await wxRes.json();

      // Use latest 5 forecast days anchored to the API's own current date (immune to client clock skew)
      const apiTodayIso = (wxJson.current?.time || new Date().toISOString()).slice(0, 10);
      const dailyTimes = wxJson.daily?.time || [];
      const foundIdx = dailyTimes.findIndex((t) => t >= apiTodayIso);
      const todayIdx = foundIdx >= 0 ? foundIdx : Math.max(0, dailyTimes.length - 5);
      const slicedDaily = {
        time: dailyTimes.slice(todayIdx, todayIdx + 5),
        weather_code: (wxJson.daily?.weather_code || []).slice(todayIdx, todayIdx + 5),
        temperature_2m_max: (wxJson.daily?.temperature_2m_max || []).slice(todayIdx, todayIdx + 5),
        temperature_2m_min: (wxJson.daily?.temperature_2m_min || []).slice(todayIdx, todayIdx + 5),
        precipitation_probability_max: (wxJson.daily?.precipitation_probability_max || []).slice(
          todayIdx,
          todayIdx + 5
        ),
      };

      const normalized = normalizeWeatherResponse(
        { ...wxJson, daily: slicedDaily },
        label
      );

      // Build trailing 30-day history array when available for the demand correlation chart
      const histSliceStart = Math.max(0, todayIdx - 29);
      const historyDays = [];
      for (let i = histSliceStart; i <= Math.min(todayIdx, dailyTimes.length - 1); i++) {
        const high = wxJson.daily?.temperature_2m_max?.[i];
        const low = wxJson.daily?.temperature_2m_min?.[i];
        if (typeof high === "number" && typeof low === "number") {
          historyDays.push({
            date: dailyTimes[i],
            label: formatDateLabel(dailyTimes[i]),
            temperature: Number(((high + low) / 2).toFixed(1)),
            humidity: normalized.current.humidity,
            rainfall: normalized.current.rainfall,
            windSpeed: normalized.current.windSpeed,
            condition: wmoCodeToCondition(wxJson.daily?.weather_code?.[i]),
          });
        }
      }

      return {
        ok: true,
        source: "live",
        data: {
          ...normalized,
          daily: historyDays.length >= 10 ? historyDays : null,
        },
      };
    } catch (err) {
      return {
        ok: false,
        source: "sample",
        reason: `Could not load weather for "${city}" (${err.message}). Showing sample weather data.`,
      };
    }
  }

  // Mode 2: Custom Weather API URL (Open-Meteo, OpenWeatherMap, WeatherAPI, or custom JSON/backend proxy)
  const url = (settings?.weatherApiUrl || "").trim();
  if (!url) {
    return {
      ok: false,
      source: "sample",
      reason: "Paste a Weather API URL to fetch live weather. Showing sample weather data.",
    };
  }

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const normalized = normalizeWeatherResponse(json, settings?.weatherCity || "");
    return { ok: true, source: "live", data: normalized };
  } catch (err) {
    return {
      ok: false,
      source: "sample",
      reason: `Could not reach Weather API (${err.message}). Showing sample weather data.`,
    };
  }
}
