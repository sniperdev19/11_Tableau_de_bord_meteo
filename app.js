// ============================
//  CONFIG  —  Open-Meteo (aucune clé API requise)
// ============================
const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
const WEATHER_URL = "https://api.open-meteo.com/v1/forecast";

// Mapping code WMO → { description, icon OWM }
const WMO = {
  0: { fr: "Ciel dégagé", icon: "01d" },
  1: { fr: "Principalement dégagé", icon: "02d" },
  2: { fr: "Partiellement nuageux", icon: "03d" },
  3: { fr: "Couvert", icon: "04d" },
  45: { fr: "Brouillard", icon: "50d" },
  48: { fr: "Brouillard givrant", icon: "50d" },
  51: { fr: "Bruine légère", icon: "09d" },
  53: { fr: "Bruine modérée", icon: "09d" },
  55: { fr: "Bruine dense", icon: "09d" },
  61: { fr: "Pluie légère", icon: "10d" },
  63: { fr: "Pluie modérée", icon: "10d" },
  65: { fr: "Pluie forte", icon: "10d" },
  71: { fr: "Neige légère", icon: "13d" },
  73: { fr: "Neige modérée", icon: "13d" },
  75: { fr: "Neige forte", icon: "13d" },
  77: { fr: "Grains de neige", icon: "13d" },
  80: { fr: "Averses légères", icon: "09d" },
  81: { fr: "Averses modérées", icon: "09d" },
  82: { fr: "Averses violentes", icon: "09d" },
  85: { fr: "Averses de neige", icon: "13d" },
  86: { fr: "Fortes averses neige", icon: "13d" },
  95: { fr: "Orage", icon: "11d" },
  96: { fr: "Orage avec grêle", icon: "11d" },
  99: { fr: "Orage fort avec grêle", icon: "11d" },
};

// ============================
//  STATE
// ============================
let unit = "metric"; // 'metric' | 'imperial'
let unitSymbol = "°C";
let unitWind = "km/h";
let currentCity = "Paris";
let favorites = JSON.parse(localStorage.getItem("meteo_favorites") || "[]");

// ============================
//  DOM REFS
// ============================
const searchInput = document.getElementById("search-input");
const searchBtn = document.getElementById("search-btn");
const btnCelsius = document.getElementById("btn-celsius");
const btnFahrenheit = document.getElementById("btn-fahrenheit");
const favBtn = document.getElementById("fav-btn");
const loader = document.getElementById("loader");
const toast = document.getElementById("toast");

// ============================
//  INIT
// ============================
document.addEventListener("DOMContentLoaded", () => {
  updateDatetime();
  setInterval(updateDatetime, 60000);
  fetchWeather(currentCity);
  bindEvents();
});

// ============================
//  EVENTS
// ============================
function bindEvents() {
  searchBtn.addEventListener("click", handleSearch);
  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") handleSearch();
  });

  btnCelsius.addEventListener("click", () => {
    if (unit === "metric") return;
    unit = "metric";
    unitSymbol = "°C";
    unitWind = "km/h";
    btnCelsius.classList.add("active");
    btnFahrenheit.classList.remove("active");
    fetchWeather(currentCity);
  });

  btnFahrenheit.addEventListener("click", () => {
    if (unit === "imperial") return;
    unit = "imperial";
    unitSymbol = "°F";
    unitWind = "mph";
    btnFahrenheit.classList.add("active");
    btnCelsius.classList.remove("active");
    fetchWeather(currentCity);
  });

  favBtn.addEventListener("click", toggleFavorite);

  // Nav items (cosmetic uniquement, pas de routing)
  document.querySelectorAll(".nav-item").forEach((item) => {
    item.addEventListener("click", (e) => {
      e.preventDefault();
      document
        .querySelectorAll(".nav-item")
        .forEach((i) => i.classList.remove("active"));
      item.classList.add("active");
    });
  });
}

function handleSearch() {
  const city = searchInput.value.trim();
  if (!city) return;
  currentCity = city;
  fetchWeather(city);
  searchInput.value = "";
}

// ============================
//  API CALLS  —  Open-Meteo (sans clé API)
// ============================
async function fetchWeather(city) {
  showLoader(true);
  try {
    // 1) Géocodage : ville → lat/lon
    const geoData = await fetchJSON(
      `${GEO_URL}?name=${encodeURIComponent(city)}&count=1&language=fr&format=json`,
    );
    if (!geoData.results || geoData.results.length === 0) {
      throw new Error("Ville introuvable.");
    }
    const place = geoData.results[0];
    const { latitude, longitude, name, country_code, timezone } = place;
    const countryName = place.country || country_code;

    // 2) Météo actuelle + prévisions + lever/coucher du soleil
    const windUnit = unit === "metric" ? "kmh" : "mph";
    const tempUnit = unit === "metric" ? "celsius" : "fahrenheit";

    const weather = await fetchJSON(
      `${WEATHER_URL}?latitude=${latitude}&longitude=${longitude}` +
        `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,pressure_msl,visibility,uv_index` +
        `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,sunrise,sunset` +
        `&timezone=${encodeURIComponent(timezone)}&forecast_days=6` +
        `&temperature_unit=${tempUnit}&wind_speed_unit=${windUnit}`,
    );

    currentCity = city;
    renderCurrent(weather.current, name, countryName);
    renderForecast(weather.daily);
    renderSunrise(weather.daily);
    renderAlert(weather.current);
    updateFavButton();
  } catch (err) {
    showToast(err.message || "Erreur lors du chargement de la météo.");
  } finally {
    showLoader(false);
  }
}

async function fetchJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Erreur réseau ${res.status}`);
  return res.json();
}

function wmoInfo(code) {
  return WMO[code] || { fr: "Inconnu", icon: "01d" };
}

// ============================
//  RENDER CURRENT
// ============================
function renderCurrent(cur, cityName, country) {
  document.getElementById("city-name").textContent = `${cityName}, ${country}`;
  document.getElementById("temperature").textContent =
    `${Math.round(cur.temperature_2m)}${unitSymbol}`;

  const info = wmoInfo(cur.weather_code);
  document.getElementById("weather-desc").textContent = info.fr;
  document.getElementById("feels-like").textContent =
    `Ressenti ${Math.round(cur.apparent_temperature)}${unitSymbol}`;
  document.getElementById("wind-speed").textContent =
    `${Math.round(cur.wind_speed_10m)} ${unitWind}`;
  document.getElementById("humidity").textContent =
    `${cur.relative_humidity_2m} %`;
  document.getElementById("pressure").textContent =
    `${Math.round(cur.pressure_msl)} hPa`;
  document.getElementById("visibility").textContent =
    cur.visibility !== undefined
      ? `${(cur.visibility / 1000).toFixed(1)} km`
      : "--";

  // Icône météo (OWM icons — accès public sans auth)
  const isNight = new Date().getHours() < 6 || new Date().getHours() >= 20;
  const iconCode = info.icon.replace("d", isNight ? "n" : "d");
  document.getElementById("weather-icon").src =
    `https://openweathermap.org/img/wn/${iconCode}@2x.png`;

  // UV
  const uv = cur.uv_index !== undefined ? cur.uv_index : 0;
  document.getElementById("uv-index").textContent =
    `${uv.toFixed(1)} (${uvLabel(uv)})`;

  // Image de fond (Unsplash)
  const cityImg = document.getElementById("city-bg");
  cityImg.src = `https://source.unsplash.com/600x300/?${encodeURIComponent(cityName)},city`;
  cityImg.onerror = () => {
    cityImg.src = "https://source.unsplash.com/600x300/?weather,sky";
  };
}

// ============================
//  RENDER 5-DAY FORECAST
// ============================
function renderForecast(daily) {
  const today = new Date().toISOString().split("T")[0];
  const days = daily.time
    .map((date, i) => ({ date, i }))
    .filter(({ date }) => date > today)
    .slice(0, 5);

  const grid = document.getElementById("forecast-grid");
  grid.innerHTML = "";

  days.forEach(({ date, i }) => {
    const d = new Date(date + "T12:00:00");
    const dayName = d.toLocaleDateString("fr-FR", { weekday: "long" });
    const dayDate = d.toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "short",
    });
    const code = daily.weather_code[i];
    const info = wmoInfo(code);
    const tempMax = Math.round(daily.temperature_2m_max[i]);
    const tempMin = Math.round(daily.temperature_2m_min[i]);
    const pop = daily.precipitation_probability_max[i] ?? 0;
    const wind = Math.round(daily.wind_speed_10m_max[i]);

    const card = document.createElement("div");
    card.className = "forecast-card";
    card.innerHTML = `
      <span class="day-name">${capitalize(dayName)}</span>
      <span class="day-date">${dayDate}</span>
      <img src="https://openweathermap.org/img/wn/${info.icon}@2x.png" alt="${info.fr}"/>
      <div class="forecast-temps">
        <span class="temp-max">${tempMax}${unitSymbol}</span>
        <span>/</span>
        <span class="temp-min">${tempMin}${unitSymbol}</span>
      </div>
      <span class="fc-desc">${info.fr}</span>
      <div class="forecast-extra">
        <span><i class="fa-solid fa-droplet" style="color:#3b82f6"></i> ${pop} %</span>
        <span><i class="fa-solid fa-wind" style="color:#64748b"></i> ${wind} ${unitWind}</span>
      </div>
    `;
    grid.appendChild(card);
  });
}

// ============================
//  RENDER SUNRISE / SUNSET
// ============================
function renderSunrise(daily) {
  const todayIdx = 0;
  const sunrise = new Date(daily.sunrise[todayIdx]);
  const sunset = new Date(daily.sunset[todayIdx]);
  const now = new Date();

  document.getElementById("sunrise-time").textContent = formatTime(sunrise);
  document.getElementById("sunset-time").textContent = formatTime(sunset);

  const total = sunset - sunrise;
  const elapsed = now - sunrise;
  const ratio = Math.max(0, Math.min(1, elapsed / total));
  const angle = ratio * Math.PI;
  const cx = 10 + 180 * Math.cos(Math.PI - angle);
  const cy = 90 - 80 * Math.sin(angle);
  const sunDot = document.getElementById("sun-position");
  sunDot.setAttribute("cx", cx.toFixed(1));
  sunDot.setAttribute("cy", cy.toFixed(1));
}

// ============================
//  RENDER ALERT
// ============================
function renderAlert(cur) {
  const alertContent = document.getElementById("alert-content");
  const code = cur.weather_code;
  let alertMsg = null;

  if (code === 95 || code === 96 || code === 99)
    alertMsg = {
      title: "Orage en cours",
      body: "Restez à l'intérieur, risque de foudre.",
    };
  else if (code === 65 || code === 82)
    alertMsg = {
      title: "Pluie forte",
      body: "Risque d'inondations localisées.",
    };
  else if (code >= 71 && code <= 77)
    alertMsg = { title: "Chutes de neige", body: "Prudence sur les routes." };
  else if (code === 45 || code === 48)
    alertMsg = {
      title: "Visibilité réduite",
      body: "Brouillard ou brume signalé.",
    };
  else if (cur.wind_speed_10m > 60)
    alertMsg = {
      title: "Vent fort",
      body: `Rafales à ${Math.round(cur.wind_speed_10m)} ${unitWind}.`,
    };

  if (alertMsg) {
    alertContent.innerHTML = `
      <div class="alert-warn">
        <i class="fa-solid fa-triangle-exclamation"></i>
        <div>
          <strong>${alertMsg.title}</strong>
          <p>${alertMsg.body}</p>
        </div>
      </div>`;
  } else {
    alertContent.innerHTML = `
      <div class="alert-ok">
        <i class="fa-solid fa-circle-check"></i>
        <div>
          <strong>Aucune alerte en cours</strong>
          <p>Profitez de votre journée !</p>
        </div>
      </div>`;
  }
}

// ============================
//  FAVORITES
// ============================
function toggleFavorite() {
  const idx = favorites.indexOf(currentCity);
  if (idx === -1) {
    favorites.push(currentCity);
    showToast(`${currentCity} ajouté aux favoris ⭐`);
  } else {
    favorites.splice(idx, 1);
    showToast(`${currentCity} retiré des favoris`);
  }
  localStorage.setItem("meteo_favorites", JSON.stringify(favorites));
  updateFavButton();
}

function updateFavButton() {
  const isFav = favorites.includes(currentCity);
  favBtn.classList.toggle("active", isFav);
  favBtn.querySelector("i").className = isFav
    ? "fa-solid fa-star"
    : "fa-regular fa-star";
}

// ============================
//  UTILITIES
// ============================
function updateDatetime() {
  const now = new Date();
  const opts = {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  };
  const dateStr = now.toLocaleDateString("fr-FR", opts);
  const timeStr = now.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const el = document.getElementById("current-datetime");
  if (el) el.textContent = `${capitalize(dateStr)} – ${timeStr}`;
}

function formatTime(date) {
  return date.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function uvLabel(uv) {
  if (uv <= 2) return "Faible";
  if (uv <= 5) return "Modéré";
  if (uv <= 7) return "Élevé";
  if (uv <= 10) return "Très élevé";
  return "Extrême";
}

function showLoader(show) {
  loader.classList.toggle("hidden", !show);
}

function showToast(msg, duration = 3500) {
  toast.textContent = msg;
  toast.classList.remove("hidden");
  setTimeout(() => toast.classList.add("hidden"), duration);
}
