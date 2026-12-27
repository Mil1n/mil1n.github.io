export async function fetchJson(url, message, signal) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(message);
  return res.json();
}
export async function getCoordinates(city, count = 1, signal) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=${count}&language=ru&format=json`;
  return (await fetchJson(url, 'Не удалось найти город. Проверьте интернет и попробуйте ещё раз.', signal)).results || [];
}
export async function getWeather(lat, lon, signal) {
  const current = 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,surface_pressure,wind_speed_10m,wind_direction_10m,visibility,cloud_cover,precipitation,is_day';
  const hourly = 'temperature_2m,apparent_temperature,weather_code,precipitation_probability,precipitation,rain,snowfall,uv_index,wind_speed_10m,wind_gusts_10m,surface_pressure,is_day';
  const daily = 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,wind_speed_10m_max,wind_gusts_10m_max,precipitation_sum,rain_sum,snowfall_sum,sunrise,sunset';
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=${current}&hourly=${hourly}&daily=${daily}&forecast_days=14&timezone=auto`;
  return fetchJson(url, 'Сервис погоды временно недоступен. Попробуйте повторить запрос позже.', signal);
}
export async function getAirQuality(lat, lon, signal) {
  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=pm2_5,pm10,ozone,nitrogen_dioxide,dust,european_aqi,us_aqi,alder_pollen,birch_pollen,grass_pollen,mugwort_pollen,olive_pollen,ragweed_pollen&hourly=european_aqi,pm2_5,pm10&forecast_days=3&timezone=auto`;
  try { return await fetchJson(url, 'Данные о качестве воздуха сейчас недоступны.', signal); }
  catch (error) {
    signal?.throwIfAborted();
    if (error instanceof TypeError) throw error;
    const fallback = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=pm2_5,pm10,ozone,european_aqi,us_aqi&hourly=european_aqi&forecast_days=3&timezone=auto`;
    return fetchJson(fallback, 'Данные о качестве воздуха сейчас недоступны.', signal);
  }
}

export async function getPrecipitation(lat, lon, signal) {
  const params = new URLSearchParams({latitude: lat, longitude: lon, minutely_15: 'precipitation,rain,showers,snowfall', forecast_minutely_15: 24, timezone: 'auto'});
  return fetchJson('https://api.open-meteo.com/v1/forecast?' + params, 'Поминутные данные недоступны.', signal);
}
