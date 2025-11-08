import { useState, useEffect } from 'react';
import './App.css'; 

const YOUR_API_KEY = '51c3ed65ce18fa08b9b6551e144d58b4'; 
const CITY = 'Almaty'; 

function App() {
  const [weather, setWeather] = useState(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setIsLoading(true);

    fetch(`https://api.openweathermap.org/data/2.5/weather?q=${CITY}&appid=${YOUR_API_KEY}&units=metric`)
      .then(response => {
        if (!response.ok) {
          throw new Error(`Error HTTP: ${response.status}. Check API key.`);
        }
        return response.json();
      })
      .then(result => {
        setWeather({
          temp: Math.round(result.main.temp),
          desc: result.weather[0].description,
          icon: result.weather[0].icon
        });
        setIsLoading(false);
      })
      .catch(err => {
        setError(err.message);
        setIsLoading(false);
      });
  }, []);

  if (isLoading) return <p className="loading">Loading...</p>;

  if (error) {
    return (
      <div className="error-container">
        <h3>❌ Error</h3>
        <p>{error}</p>
      </div>
    );
  }

  return (
    <div className="weather-container">
      <h2>Weather in {CITY}</h2>
      <p className="temperature">{weather.temp} °C</p>
      <p className="description">{weather.desc}</p>
      <img
        src={`https://openweathermap.org/img/wn/${weather.icon}@2x.png`}
        alt="Weather icon"
      />
    </div>
  );
}

export default App;
