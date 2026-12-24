// 1. Get a free API key from https://openweathermap.org/api
// 2. Paste your key between the quotes below.
const API_KEY = "82d5494b479dd1425d0a1a3ca57e4446";

const CURRENT_WEATHER_URL = "https://api.openweathermap.org/data/2.5/weather";
const FORECAST_URL = "https://api.openweathermap.org/data/2.5/forecast";

const searchForm = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const searchButton = document.getElementById("search-button");
const message = document.getElementById("message");
const weatherContent = document.getElementById("weather-content");
const emptyState = document.getElementById("empty-state");

const elements = {
  location: document.getElementById("location-name"),
  date: document.getElementById("current-date"),
  temperature: document.getElementById("current-temp"),
  description: document.getElementById("weather-description"),
  feelsLike: document.getElementById("feels-like"),
  icon: document.getElementById("current-icon"),
  humidity: document.getElementById("humidity"),
  wind: document.getElementById("wind"),
  pressure: document.getElementById("pressure"),
  forecast: document.getElementById("forecast-grid")
};

searchForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const city = cityInput.value.trim();

  if (!city) {
    showMessage("Please enter a city name.", "error");
    cityInput.focus();
    return;
  }

  if (city.length < 2 || !/[a-zA-Z]/.test(city)) {
    showMessage("Please enter a valid city name.", "error");
    cityInput.focus();
    return;
  }

  if (API_KEY === "YOUR_OPENWEATHERMAP_API_KEY") {
    showMessage("Add your OpenWeatherMap API key in script.js before searching.", "error");
    return;
  }

  await loadWeather(city);
});

async function loadWeather(city) {
  setLoading(true);
  showMessage(`Getting weather for ${city}...`);

  try {
    // Fetch current conditions and forecast at the same time.
    const [currentResponse, forecastResponse] = await Promise.all([
      fetch(buildUrl(CURRENT_WEATHER_URL, city)),
      fetch(buildUrl(FORECAST_URL, city))
    ]);

    // Check both responses before trying to read their JSON data.
    if (!currentResponse.ok) {
      const errorData = await currentResponse.json().catch(() => ({}));
      throw new Error(getApiError(errorData, currentResponse.status));
    }

    if (!forecastResponse.ok) {
      const errorData = await forecastResponse.json().catch(() => ({}));
      throw new Error(getApiError(errorData, forecastResponse.status));
    }

    const [currentData, forecastData] = await Promise.all([
      currentResponse.json(),
      forecastResponse.json()
    ]);

    renderCurrentWeather(currentData);
    renderForecast(forecastData);

    weatherContent.hidden = false;
    emptyState.hidden = true;
    showMessage(`Weather updated for ${currentData.name}.`, "success");
  } catch (error) {
    console.error("Weather request failed:", error);
    weatherContent.hidden = true;
    emptyState.hidden = false;
    showMessage(error.message || "Something went wrong. Please try again.", "error");
  } finally {
    setLoading(false);
  }
}

function buildUrl(endpoint, city) {
  const params = new URLSearchParams({
    q: city,
    appid: API_KEY,
    units: "metric"
  });
  return `${endpoint}?${params.toString()}`;
}

function getApiError(data, status) {
  if (status === 404) return "City not found. Check the spelling and try again.";
  if (status === 401) return "Your API key is invalid or not active yet. Check your key and try again.";
  if (status === 429) return "Too many requests. Please wait a moment and try again.";
  return data.message ? capitalize(data.message) : "Unable to fetch weather data. Please try again.";
}

function renderCurrentWeather(data) {
  const weather = data.weather[0];

  elements.location.textContent = `${data.name}, ${data.sys.country}`;
  elements.date.textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(new Date());

  elements.temperature.textContent = Math.round(data.main.temp);
  elements.description.textContent = capitalize(weather.description);
  elements.feelsLike.textContent = `Feels like ${Math.round(data.main.feels_like)}°C`;
  elements.icon.src = getIconUrl(weather.icon);
  elements.icon.alt = weather.description;
  elements.humidity.textContent = `${data.main.humidity}%`;
  elements.wind.textContent = `${Math.round(data.wind.speed * 3.6)} km/h`;
  elements.pressure.textContent = `${data.main.pressure} hPa`;
}

function renderForecast(data) {
  // The API returns readings every three hours. Pick one reading near midday
  // for each date, then show the next five available forecast dates.
  const dailyForecasts = new Map();

  data.list.forEach((reading) => {
    const date = new Date(reading.dt * 1000);
    const dayKey = date.toLocaleDateString("en-CA");
    const hour = date.getHours();

    if (!dailyForecasts.has(dayKey)) {
      dailyForecasts.set(dayKey, reading);
      return;
    }

    const existing = dailyForecasts.get(dayKey);
    const existingHour = new Date(existing.dt * 1000).getHours();

    if (Math.abs(hour - 12) < Math.abs(existingHour - 12)) {
      dailyForecasts.set(dayKey, reading);
    }
  });

  const forecastDays = Array.from(dailyForecasts.values()).slice(0, 5);

  elements.forecast.innerHTML = forecastDays.map((day, index) => {
    const date = new Date(day.dt * 1000);
    const dayName = index === 0
      ? "Today"
      : new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(date);

    return `
      <article class="forecast-card">
        <span class="forecast-day">${dayName}</span>
        <img src="${getIconUrl(day.weather[0].icon)}"
             alt="${escapeHTML(day.weather[0].description)}"
             loading="lazy">
        <span class="forecast-condition">${escapeHTML(day.weather[0].description)}</span>
        <strong class="forecast-temp">${Math.round(day.main.temp)}°C</strong>
      </article>
    `;
  }).join("");
}

function getIconUrl(iconCode) {
  return `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
}

function showMessage(text, type = "") {
  message.textContent = text;
  message.className = `message ${type}`.trim();
}

function setLoading(isLoading) {
  searchButton.disabled = isLoading;
  searchButton.innerHTML = isLoading
    ? "Loading..."
    : 'Search <span aria-hidden="true">→</span>';
  cityInput.disabled = isLoading;
}

function capitalize(text) {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "";
}

// Prevent API-provided descriptions from being interpreted as HTML.
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}
