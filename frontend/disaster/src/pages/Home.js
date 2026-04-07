import React, { useEffect, useState } from "react";
import "./Home.css";
import axios from "axios";
import LocationScreen from "../Constants/Maps";

function Home() {
  const [currentWeather, setCurrentWeather] = useState(null);
  const [clickedWeather, setClickedWeather] = useState(null);
  const [currentPrediction, setCurrentPrediction] = useState({ flood: "", landslide: "" });
  const [clickedPrediction, setClickedPrediction] = useState({ flood: "", landslide: "" });
  const [error, setError] = useState(null);
  const [alertStatus, setAlertStatus] = useState(null);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [clickedLocation, setClickedLocation] = useState(null);
  const [district, setDistrict] = useState("Unknown");
  const [state, setState] = useState("Unknown");
  const [demoDangerMode, setDemoDangerMode] = useState(false);
  const [demoDangerName, setDemoDangerName] = useState("Demo Danger Zone");
  const [loggedIn, setLoggedIn] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const worldDemoLocations = [
    { lat: 40.7128, lng: -74.0060, label: "New York, USA" },
    { lat: 51.5074, lng: -0.1278, label: "London, UK" },
    { lat: -33.8688, lng: 151.2093, label: "Sydney, Australia" },
    { lat: 35.6895, lng: 139.6917, label: "Tokyo, Japan" },
    { lat: 48.8566, lng: 2.3522, label: "Paris, France" },
    { lat: -23.5505, lng: -46.6333, label: "Sao Paulo, Brazil" },
    { lat: 19.0760, lng: 72.8777, label: "Mumbai, India" },
    { lat: 55.7558, lng: 37.6173, label: "Moscow, Russia" },
    { lat: -34.6037, lng: -58.3816, label: "Buenos Aires, Argentina" },
    { lat: 37.7749, lng: -122.4194, label: "San Francisco, USA" },
  ];

  const getRandomDemoLocation = () => {
    return worldDemoLocations[Math.floor(Math.random() * worldDemoLocations.length)];
  };

  const handleLogin = (event) => {
    event.preventDefault();
    if (username.trim() === "7902407496" && password === "123456789") {
      setLoggedIn(true);
      setError(null);
    } else {
      setError("Invalid username or password.");
    }
  };

  useEffect(() => {
    if (clickedLocation && !currentLocation) {
      setCurrentLocation(clickedLocation);
    }
  }, [clickedLocation]);

  useEffect(() => {
    if (currentLocation) {
      fetch(`https://nominatim.openstreetmap.org/reverse?lat=${currentLocation.lat}&lon=${currentLocation.lng}&format=json`)
        .then(res => res.json())
        .then(data => {
          const address = data.address;
          const districtName = address.city_district || address.county || address.suburb || "Unknown";
          const stateName = address.state || "Unknown";
          console.log("📍 Current District:", districtName);
          console.log("🗺️ Current State:", stateName);
  
          fetchWeather(currentLocation, setCurrentWeather, setCurrentPrediction, districtName, stateName);
        })
        .catch(err => console.error("Error fetching current location district/state:", err));
    }
  }, [currentLocation]);

  useEffect(() => {
    if (!clickedLocation || demoDangerMode) return;

    fetch(`https://nominatim.openstreetmap.org/reverse?lat=${clickedLocation.lat}&lon=${clickedLocation.lng}&format=json`)
      .then(res => res.json())
      .then(data => {
        const address = data.address;
        const districtName = address.city_district || address.county || address.suburb || "Unknown";
        const stateName = address.state || "Unknown";
        console.log("📍 District:", districtName);
        console.log("🗺️ State:", stateName);
        setDistrict(districtName);
        setState(stateName);

        fetchWeather(clickedLocation, setClickedWeather, setClickedPrediction, districtName, stateName);
      })
      .catch(err => console.error("Error fetching district/state:", err));
  }, [clickedLocation, demoDangerMode]);

  const fetchWeather = async (location, setWeather, setPrediction, districtName, stateName) => {
    try {
      const apiKey = process.env.REACT_APP_TOMORROW_IO_API_KEY;
      const response = await axios.get("https://api.tomorrow.io/v4/weather/realtime", {
        params: {
          location: `${location.lat},${location.lng}`,
          apikey: apiKey,
        },
      });

      const weather = response.data.data.values;
      setWeather(weather);

      getPredictions(weather, setPrediction, districtName, stateName, location.lat, location.lng);
    } catch (error) {
      console.error("Error fetching weather:", error);
      setError("Failed to fetch weather data.");
    }
  };

  const sendDangerSms = async (weatherData, locationLabel = demoDangerName) => {
    try {
      const phoneNumbers = [
        "+917902407496"
      ];

      const message = `⚠️ DANGER ALERT:\nLocation: ${locationLabel}\nRain: ${weatherData.rainIntensity} mm/h\nHumidity: ${weatherData.humidity}%\nWind: ${weatherData.windSpeed} km/h\nFlood PREDICTION: DANGER\nLandslide PREDICTION: DANGER`; 

      const response = await axios.post(`${process.env.REACT_APP_BACKEND_URL}/alert`, {
        phoneNumbers,
        message,
      });

      console.log('SMS alert results:', response.data);
      setAlertStatus(response.data.sent || []);
      if (response.data.sent && response.data.sent.every(item => item.success)) {
        setError(null);
      } else {
        setError('One or more SMS failed. Check console or status for details.');
      }
    } catch (err) {
      console.error('Unable to send danger SMS', err);
      setError('Could not send SMS alert. Backend may not be reachable or Textbelt failed.');
      setAlertStatus([{ error: err.message || err.toString() }]);
    }
  };

  const toggleDemoDanger = () => {
    const newState = !demoDangerMode;
    setDemoDangerMode(newState);

    if (newState) {
      const demoWeather = { rainIntensity: 120, humidity: 98, windSpeed: 40 };
      const randomLocation = getRandomDemoLocation();
      setClickedLocation({ lat: randomLocation.lat, lng: randomLocation.lng });
      setDemoDangerName(randomLocation.label);
      setDistrict("Demo District");
      setState("Demo State");
      setClickedWeather(demoWeather);
      setClickedPrediction({ flood: "1", landslide: "0.95" });
      setError(null);
      sendDangerSms(demoWeather, randomLocation.label);
    } else {
      setClickedLocation(null);
      setDemoDangerName("Demo Danger Zone");
      setDistrict("Unknown");
      setState("Unknown");
      setClickedWeather(null);
      setClickedPrediction({ flood: "", landslide: "" });
    }
  };

  const getPredictions = async (weather, setPrediction, districtName, stateName, lat, lng) => {
    try {
      // Step 1: Get elevation
      const elevationRes = await axios.get(`https://www.gomaps.pro/maps/api/elevation/json`, {
        params: {
          locations: `${lat},${lng}`,
          key: process.env.REACT_APP_ELEVATION_API_KEY
        }
      });
  
      const elevation = elevationRes.data.results?.[0]?.elevation || 0;
      console.log("📏 Elevation:", elevation);
  
      // Step 2: Send weather + elevation + location to backend
      const response = await axios.post(process.env.REACT_APP_BACKEND_URL + "/predict", {
        weather: [weather.rainIntensity, weather.humidity, weather.windSpeed],
        elevation: elevation,
        district: districtName,
        state: stateName,
      });
  
      setPrediction({
        flood: response.data.prediction1,
        landslide: response.data.prediction2,
      });
    } catch (error) {
      console.error("Error getting predictions or elevation:", error);
      setError(" ");
    }
  };
  

  const renderWeatherInfo = (weather, prediction, title) => (
    <div className="weather-section">
      <h2>{title}</h2>
      {weather ? (
        <div>
          <p><strong>RainFall:</strong> {weather.rainIntensity}</p>
          <p><strong>Humidity:</strong> {weather.humidity}%</p>
          <p><strong>Wind Speed:</strong> {weather.windSpeed} km/h</p>
          <h3><strong>FLOOD:</strong> {prediction.flood === "1" ? "DANGER" : "SAFE"}</h3>
          <h3><strong>LANDSLIDE:</strong> {parseFloat(prediction.landslide) >= 0.9 ? "DANGER" : "SAFE"}</h3>
        </div>
      ) : <p>Loading weather data...</p>}
    </div>
  );


  if (!loggedIn) {
    return (
      <div className="login-page">
        <div className="login-card">
          <h2 className="login-header">Welcome Back</h2>
          <p className="login-subtitle">Sign in to continue</p>
          {error && <div className="login-error">{error}</div>}
          <form className="login-form" onSubmit={handleLogin}>
            <div className="login-form-field">
              <label>Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="7902407496"
              />
            </div>
            <div className="login-form-field">
              <label>Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="123456789"
              />
            </div>
            <button className="login-button" type="submit">Login</button>
          </form>
          <div className="login-note">Use username <strong>7902407496</strong> and password <strong>123456789</strong></div>
        </div>
      </div>
    );
  }

  return (
    <div className="Container">
      <h1>Weather-Based ML Prediction</h1>
      {error && <p style={{ color: "red" }}>{error}</p>}

      <div style={{ marginBottom: "10px" }}>
        <button onClick={toggleDemoDanger}>
          {demoDangerMode ? "Disable Demo Danger Location" : "Enable Demo Danger Location"}
        </button>
        {demoDangerMode && <span style={{ marginLeft: "12px", color: "red" }}>Demo Danger mode is ON</span>}
      </div>

      <div className="weather-container">
        {renderWeatherInfo(currentWeather, currentPrediction, "Current Location")}
        {renderWeatherInfo(clickedWeather, clickedPrediction, demoDangerMode ? "Demo Danger Location" : "Selected Location")}
      </div>

      {alertStatus && (
        <div style={{ marginTop: "10px", background: "#fff3cd", color: "#856404", padding: "10px", borderRadius: "5px" }}>
          <h3>SMS Alert Status</h3>
          <ul>
            {alertStatus.map((stat, index) => (
              <li key={index}>
                {stat.phone ? `${stat.phone}: ${stat.success ? "✅ sent" : "❌ failed"}` : "Error: " + (stat.error || JSON.stringify(stat))}
                {stat.response && !stat.success ? ` (${stat.response.error || JSON.stringify(stat.response)})` : ""}
              </li>
            ))}
          </ul>
        </div>
      )}

      <LocationScreen
        setLocation={setClickedLocation}
        showDangerLocation={demoDangerMode}
        dangerLocation={clickedLocation}
      />
    </div>
  );
}

export default Home;
