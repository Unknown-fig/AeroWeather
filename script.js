const UI = {
    searchInput: document.getElementById('location-input'),
    searchForm: document.getElementById('search-form'),
    searchResults: document.getElementById('search-results'),
    locationBtn: document.getElementById('location-btn'),
    weatherContent: document.getElementById('weather-content'),
    loadingState: document.getElementById('loading-state'),
    loadingText: document.getElementById('loading-text'),
    errorState: document.getElementById('error-state'),
    errorMessage: document.getElementById('error-message'),
    retryBtn: document.getElementById('retry-btn'),
    
    // Weather Elements
    cityName: document.getElementById('city-name'),
    weatherDesc: document.getElementById('weather-description'),
    temperature: document.getElementById('temperature'),
    weatherIcon: document.getElementById('weather-icon'),
    windSpeed: document.getElementById('wind-speed'),
    humidity: document.getElementById('humidity'),
    pressure: document.getElementById('pressure'),
    uvIndex: document.getElementById('uv-index'),
    forecastList: document.getElementById('forecast-list'),
};

const WEATHER_CODES = {
    0: { desc: 'Clear sky', icon: '01' },
    1: { desc: 'Mainly clear', icon: '02' },
    2: { desc: 'Partly cloudy', icon: '03' },
    3: { desc: 'Overcast', icon: '04' },
    45: { desc: 'Fog', icon: '50' },
    48: { desc: 'Depositing rime fog', icon: '50' },
    51: { desc: 'Light drizzle', icon: '09' },
    53: { desc: 'Moderate drizzle', icon: '09' },
    55: { desc: 'Dense drizzle', icon: '09' },
    61: { desc: 'Slight rain', icon: '10' },
    63: { desc: 'Moderate rain', icon: '10' },
    65: { desc: 'Heavy rain', icon: '10' },
    71: { desc: 'Slight snow', icon: '13' },
    73: { desc: 'Moderate snow', icon: '13' },
    75: { desc: 'Heavy snow', icon: '13' },
    95: { desc: 'Thunderstorm', icon: '11' }
};

// Weather Icons mappings using OpenWeatherMap icons
const getIconUrl = (code, isDay = true) => {
    const map = WEATHER_CODES[code] || { icon: '03' };
    const dayOrNight = isDay ? 'd' : 'n';
    return `https://openweathermap.org/img/wn/${map.icon}${dayOrNight}@4x.png`;
};

// State
let searchTimeout;

// Initialization
document.addEventListener('DOMContentLoaded', () => {
    initApp();
    setupEventListeners();
});

function initApp() {
    getUserLocation();
}

function setupEventListeners() {
    UI.locationBtn.addEventListener('click', getUserLocation);
    
    UI.searchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        const query = e.target.value.trim();
        if (query.length < 2) {
            UI.searchResults.classList.add('hidden');
            return;
        }
        searchTimeout = setTimeout(() => searchCity(query), 500);
    });

    UI.searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const query = UI.searchInput.value.trim();
        if (query) searchCity(query);
    });

    UI.retryBtn.addEventListener('click', getUserLocation);

    // Close search results when clicking outside
    document.addEventListener('click', (e) => {
        if (!UI.searchForm.contains(e.target)) {
            UI.searchResults.classList.add('hidden');
        }
    });
}

function showLoading(text) {
    UI.loadingText.textContent = text;
    UI.loadingState.classList.remove('hidden');
    UI.weatherContent.classList.add('hidden');
    UI.errorState.classList.add('hidden');
}

function showError(message) {
    UI.errorMessage.textContent = message;
    UI.errorState.classList.remove('hidden');
    UI.loadingState.classList.add('hidden');
    UI.weatherContent.classList.add('hidden');
}

function showWeather() {
    UI.weatherContent.classList.remove('hidden');
    UI.loadingState.classList.add('hidden');
    UI.errorState.classList.add('hidden');
}

function getUserLocation() {
    showLoading('Detecting your location...');
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const { latitude, longitude } = position.coords;
                // Reverse geocoding to get city name
                fetchCityName(latitude, longitude).then(city => {
                    fetchWeather(latitude, longitude, city);
                }).catch(() => {
                    fetchWeather(latitude, longitude, "Your Location");
                });
            },
            (error) => {
                console.warn('Geolocation error:', error);
                // Fallback to a default city if location denied
                fetchWeather(51.5074, -0.1278, "London");
                showError("Location access denied. Showing London instead.");
                setTimeout(() => showWeather(), 2000);
            },
            { timeout: 10000 }
        );
    } else {
        showError('Geolocation is not supported by your browser.');
    }
}

async function searchCity(query) {
    try {
        const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`);
        const data = await res.json();
        
        UI.searchResults.innerHTML = '';
        if (data.results && data.results.length > 0) {
            data.results.forEach(city => {
                const li = document.createElement('li');
                li.textContent = `${city.name}, ${city.admin1 ? city.admin1 + ', ' : ''}${city.country}`;
                li.addEventListener('click', () => {
                    UI.searchInput.value = city.name;
                    UI.searchResults.classList.add('hidden');
                    fetchWeather(city.latitude, city.longitude, city.name);
                });
                UI.searchResults.appendChild(li);
            });
            UI.searchResults.classList.remove('hidden');
        } else {
            const li = document.createElement('li');
            li.textContent = 'No results found';
            UI.searchResults.appendChild(li);
            UI.searchResults.classList.remove('hidden');
        }
    } catch (err) {
        console.error('Search error', err);
    }
}

async function fetchCityName(lat, lon) {
    const res = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`);
    const data = await res.json();
    return data.city || data.locality || data.principalSubdivision || "Unknown Location";
}

async function fetchWeather(lat, lon, cityName) {
    showLoading('Fetching weather data...');
    try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,is_day,weather_code,wind_speed_10m,surface_pressure&daily=weather_code,temperature_2m_max,temperature_2m_min,uv_index_max&timezone=auto`;
        
        const res = await fetch(url);
        if (!res.ok) throw new Error('Weather data fetch failed');
        
        const data = await res.json();
        updateUI(data, cityName);
        showWeather();
    } catch (err) {
        showError('Failed to load weather information. Please try again.');
        console.error(err);
    }
}

function updateUI(data, cityName) {
    const current = data.current;
    const daily = data.daily;
    const isDay = current.is_day === 1;
    
    // Update Theme based on day/night
    updateTheme(isDay);
    
    // Current Weather
    UI.cityName.textContent = cityName;
    UI.temperature.textContent = Math.round(current.temperature_2m);
    
    const weatherInfo = WEATHER_CODES[current.weather_code] || { desc: 'Unknown' };
    UI.weatherDesc.textContent = weatherInfo.desc;
    UI.weatherIcon.src = getIconUrl(current.weather_code, isDay);
    
    // Details
    UI.windSpeed.textContent = `${current.wind_speed_10m} km/h`;
    UI.humidity.textContent = `${current.relative_humidity_2m}%`;
    UI.pressure.textContent = `${Math.round(current.surface_pressure)} hPa`;
    UI.uvIndex.textContent = daily.uv_index_max[0] ? daily.uv_index_max[0].toFixed(1) : '--';
    
    // Forecast (next 7 days)
    UI.forecastList.innerHTML = '';
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    
    for (let i = 1; i < 7; i++) {
        const date = new Date(daily.time[i]);
        const dayName = i === 1 ? 'Tomorrow' : days[date.getDay()];
        const iconSrc = getIconUrl(daily.weather_code[i], true);
        const maxTemp = Math.round(daily.temperature_2m_max[i]);
        const minTemp = Math.round(daily.temperature_2m_min[i]);
        
        const item = document.createElement('div');
        item.className = 'forecast-item';
        item.innerHTML = `
            <span class="forecast-day">${dayName}</span>
            <img src="${iconSrc}" alt="weather" class="forecast-icon">
            <div class="forecast-temps">
                <span class="forecast-max">${maxTemp}°</span>
                <span class="forecast-min">${minTemp}°</span>
            </div>
        `;
        UI.forecastList.appendChild(item);
    }
}

function updateTheme(isDay) {
    const root = document.documentElement;
    if (isDay) {
        // Light/Day mode colors
        root.style.setProperty('--bg-color', '#e0f2fe');
        root.style.setProperty('--card-bg', 'rgba(255, 255, 255, 0.6)');
        root.style.setProperty('--card-border', 'rgba(255, 255, 255, 0.8)');
        root.style.setProperty('--text-main', '#0f172a');
        root.style.setProperty('--text-muted', '#475569');
        root.style.setProperty('--blob-1', '#38bdf8');
        root.style.setProperty('--blob-2', '#fbbf24');
        root.style.setProperty('--accent', '#2563eb');
        
        document.querySelector('.background-container').style.background = 'radial-gradient(circle at center, #f0f9ff 0%, #e0f2fe 100%)';
        
        // Update input colors for day mode
        document.querySelector('.search-bar').style.background = 'rgba(255, 255, 255, 0.6)';
    } else {
        // Dark/Night mode colors
        root.style.setProperty('--bg-color', '#0f172a');
        root.style.setProperty('--card-bg', 'rgba(30, 41, 59, 0.7)');
        root.style.setProperty('--card-border', 'rgba(255, 255, 255, 0.1)');
        root.style.setProperty('--text-main', '#f8fafc');
        root.style.setProperty('--text-muted', '#94a3b8');
        root.style.setProperty('--blob-1', '#3b82f6');
        root.style.setProperty('--blob-2', '#8b5cf6');
        root.style.setProperty('--accent', '#3b82f6');
        
        document.querySelector('.background-container').style.background = 'radial-gradient(circle at center, #1e293b 0%, #0f172a 100%)';
        
        document.querySelector('.search-bar').style.background = 'rgba(15, 23, 42, 0.6)';
    }
}
