// API URLs are kept in one place
const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const STORAGE_KEY = "lastCity";

const form = document.getElementById("form");
const input = document.getElementById("city");
const button = document.getElementById("button");
const statusBox = document.getElementById("status");
const currentBox = document.getElementById("current");
const forecastBox = document.getElementById("forecast");

// Weather codes from the Open-Meteo documentation
const WEATHER = {
  0: ["Clear", "sun"], 1: ["Mainly clear", "sun"], 2: ["Partly cloudy", "cloud"],
  3: ["Cloudy", "cloud"], 45: ["Fog", "fog"], 48: ["Freezing fog", "fog"],
  51: ["Light drizzle", "rain"], 53: ["Drizzle", "rain"], 55: ["Heavy drizzle", "rain"],
  56: ["Freezing drizzle", "rain"], 57: ["Freezing drizzle", "rain"],
  61: ["Light rain", "rain"], 63: ["Rain", "rain"], 65: ["Heavy rain", "rain"],
  66: ["Freezing rain", "rain"], 67: ["Freezing rain", "rain"],
  71: ["Light snow", "snow"], 73: ["Snow", "snow"], 75: ["Heavy snow", "snow"],
  77: ["Snow grains", "snow"], 80: ["Light showers", "rain"], 81: ["Showers", "rain"],
  82: ["Heavy showers", "rain"], 85: ["Snow showers", "snow"], 86: ["Snow showers", "snow"],
  95: ["Thunderstorm", "storm"], 96: ["Thunderstorm, hail", "storm"], 99: ["Thunderstorm, hail", "storm"]
};

// Icons are fixed strings written by us, so innerHTML is safe here
const CLOUD = '<path fill="#8aa0b4" d="M18 44a11 11 0 0 1 1-22 15 15 0 0 1 28 3 10 10 0 0 1-1 19z"/>';
const ICONS = {
  sun: '<circle cx="32" cy="32" r="13" fill="#f2a900"/><path stroke="#f2a900" stroke-width="4" d="M32 4v10M32 50v10M4 32h10M50 32h10M12 12l7 7M45 45l7 7M52 12l-7 7M19 45l-7 7"/>',
  cloud: CLOUD,
  fog: CLOUD + '<path stroke="#8aa0b4" stroke-width="4" d="M12 51h40M18 59h30"/>',
  rain: CLOUD + '<path stroke="#2f8fdb" stroke-width="4" d="M22 49l-4 10M34 49l-4 10M46 49l-4 10"/>',
  snow: CLOUD + '<g fill="#7cc4f0"><circle cx="20" cy="54" r="3"/><circle cx="33" cy="58" r="3"/><circle cx="46" cy="54" r="3"/></g>',
  storm: CLOUD + '<path fill="#f2a900" d="M32 40l-9 15h7l-3 9 14-16h-8l5-8z"/>'
};

async function fetchJson(url, failMessage) {
  let res;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  } catch {
    throw new Error("Network problem. Check your internet connection and try again.");
  }
  if (!res.ok) throw new Error(failMessage);
  return res.json();
}

async function findCity(name) {
  const url = `${GEO_URL}?count=1&name=${encodeURIComponent(name)}`;
  const data = await fetchJson(url, "The search service is not responding. Try again later.");
  if (!data.results || data.results.length === 0) {
    throw new Error("City not found. Check the spelling and try again.");
  }
  return data.results[0];
}

function getWeather(lat, lon) {
  const url = `${FORECAST_URL}?latitude=${lat}&longitude=${lon}` +
    "&current=temperature_2m,weather_code" +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min" +
    "&forecast_days=5&timezone=auto";
  return fetchJson(url, "Could not load the forecast. Try again later.");
}

function make(tag, text, className) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (className) el.className = className;
  return el;
}

function describe(code) {
  return WEATHER[code] || ["Unknown", "cloud"];
}

function makeIcon(type) {
  const wrapper = make("span");
  wrapper.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true">${ICONS[type]}</svg>`;
  return wrapper.firstChild;
}

function render(city, weather) {
  const [label, icon] = describe(weather.current.weather_code);
  const info = make("div");
  const place = [city.name, city.country].filter(Boolean).join(", ");
  info.append(
    make("h2", place),
    make("p", `${Math.round(weather.current.temperature_2m)}°C`, "temp"),
    make("p", label)
  );
  currentBox.replaceChildren(info, makeIcon(icon));

  const { daily } = weather;
  const cards = daily.time.map((date, i) => {
    const [dayLabel, dayIcon] = describe(daily.weather_code[i]);
    // Adding T00:00 makes the date use local time, not UTC
    const day = new Date(`${date}T00:00`).toLocaleDateString("en-IN", {
      weekday: "short", day: "numeric", month: "short"
    });
    const card = make("article", "", "day");
    card.append(
      make("strong", day),
      makeIcon(dayIcon),
      make("span", dayLabel),
      make("span", `${Math.round(daily.temperature_2m_max[i])}° / ${Math.round(daily.temperature_2m_min[i])}°`)
    );
    return card;
  });
  forecastBox.replaceChildren(...cards);

  currentBox.hidden = false;
  forecastBox.hidden = false;
}

function setStatus(message, isError = false) {
  statusBox.textContent = message;
  statusBox.classList.toggle("error", isError);
}

// Returns an error message, or an empty string if the input is fine
function validate(name) {
  if (!name) return "Type a city name.";
  if (name.length < 2) return "Type at least 2 letters.";
  if (!/^[\p{L}\p{M} .'-]+$/u.test(name)) return "Use letters only, without numbers or symbols.";
  return "";
}

async function search(name) {
  const problem = validate(name);
  if (problem) {
    setStatus(problem, true);
    return;
  }

  button.disabled = true;
  currentBox.hidden = true;
  forecastBox.hidden = true;
  setStatus("Loading...");

  try {
    const city = await findCity(name);
    const weather = await getWeather(city.latitude, city.longitude);
    render(city, weather);
    setStatus("Weather updated.");
    try { localStorage.setItem(STORAGE_KEY, name); } catch { /* storage blocked */ }
  } catch (err) {
    setStatus(err.message, true);
  } finally {
    button.disabled = false;
  }
}

// Debounce: run only after the user pauses typing
function debounce(fn, delay) {
  let timer;
  const debounced = () => {
    clearTimeout(timer);
    timer = setTimeout(fn, delay);
  };
  debounced.cancel = () => clearTimeout(timer);
  return debounced;
}

// Checks the input while typing (no API calls here)
const checkInput = debounce(() => {
  if (button.disabled) return;
  const name = input.value.trim();
  const problem = name ? validate(name) : "";
  setStatus(problem || "Press Search to see the weather.", Boolean(problem));
}, 500);

input.addEventListener("input", checkInput);

form.addEventListener("submit", (e) => {
  e.preventDefault();
  checkInput.cancel();
  search(input.value.trim());
});

// Load the last searched city
let lastCity = null;
try { lastCity = localStorage.getItem(STORAGE_KEY); } catch { /* storage blocked */ }
if (lastCity) {
  input.value = lastCity;
  search(lastCity);
}
