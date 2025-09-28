import React, { useState, useEffect } from 'react';
import { Cloud, Sun, CloudRain, Snowflake, MapPin, Calendar, Clock, Thermometer, Droplets, Gauge, RefreshCw, AlertCircle, CheckCircle } from 'lucide-react';

const WeatherApp = () => {
  const [prediction, setPrediction] = useState(null);
  const [forecast, setForecast] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [modelStatus, setModelStatus] = useState(null);
  const [location, setLocation] = useState({
    latitude: 40.7128,
    longitude: -74.0060,
    name: 'New York, NY'
  });
  const [predictionDate, setPredictionDate] = useState(new Date().toISOString().split('T')[0]);
  const [predictionHour, setPredictionHour] = useState(new Date().getHours());

  const API_BASE = 'http://localhost:5000/api';

  const getWeatherIcon = (condition, size = 'w-12 h-12') => {
    const icons = {
      sunny: <Sun className={`${size} text-yellow-500`} />,
      'partly-cloudy': <Cloud className={`${size} text-blue-400`} />,
      cloudy: <Cloud className={`${size} text-gray-500`} />,
      snow: <Snowflake className={`${size} text-blue-200`} />,
      rain: <CloudRain className={`${size} text-blue-600`} />
    };
    return icons[condition] || <Sun className={`${size} text-yellow-500`} />;
  };

  const checkModelStatus = async () => {
    try {
      const response = await fetch(`${API_BASE}/status`);
      const data = await response.json();
      setModelStatus(data);
    } catch (err) {
      setError('Failed to check model status');
    }
  };

  const trainModel = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE}/train`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });
      const data = await response.json();
      
      if (data.status === 'success') {
        await checkModelStatus();
        setError(null);
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError('Failed to train model');
    }
    setLoading(false);
  };

  const getPrediction = async () => {
    if (!modelStatus?.model_trained) {
      setError('Model needs to be trained first');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE}/predict`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          latitude: location.latitude,
          longitude: location.longitude,
          date: predictionDate,
          hour: predictionHour
        }),
      });
      const data = await response.json();
      
      if (data.status === 'success') {
        setPrediction(data.prediction);
        setError(null);
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError('Failed to get prediction');
    }
    setLoading(false);
  };

  const getForecast = async () => {
    if (!modelStatus?.model_trained) {
      setError('Model needs to be trained first');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE}/forecast`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          latitude: location.latitude,
          longitude: location.longitude
        }),
      });
      const data = await response.json();
      
      if (data.status === 'success') {
        setForecast(data.forecast);
        setError(null);
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError('Failed to get forecast');
    }
    setLoading(false);
  };

  const getCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLocation({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            name: `${position.coords.latitude.toFixed(2)}, ${position.coords.longitude.toFixed(2)}`
          });
        },
        (error) => {
          setError('Failed to get current location');
        }
      );
    } else {
      setError('Geolocation is not supported by this browser');
    }
  };

  useEffect(() => {
    checkModelStatus();
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-400 via-blue-500 to-blue-600 p-4">
      <div className="max-w-6xl mx-auto">
        <header className="text-center mb-8">
          <h1 className="text-4xl font-bold text-white mb-2 flex items-center justify-center gap-3">
            <Cloud className="w-10 h-10" />
            Weather Prediction AI
          </h1>
          <p className="text-blue-100">Machine Learning Weather Forecasting</p>
        </header>

        {/* Model Status */}
        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-6 mb-6">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-2">
              {modelStatus?.model_trained ? (
                <CheckCircle className="w-5 h-5 text-green-400" />
              ) : (
                <AlertCircle className="w-5 h-5 text-yellow-400" />
              )}
              <span className="text-white font-medium">
                Model Status: {modelStatus?.model_trained ? 'Trained & Ready' : 'Not Trained'}
              </span>
            </div>
            {!modelStatus?.model_trained && (
              <button
                onClick={trainModel}
                disabled={loading}
                className="bg-green-500 hover:bg-green-600 disabled:bg-green-300 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : null}
                Train Model
              </button>
            )}
          </div>
        </div>

        {/* Location & Controls */}
        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-2">
              <label className="text-white font-medium">Latitude</label>
              <input
                type="number"
                step="0.01"
                value={location.latitude}
                onChange={(e) => setLocation(prev => ({...prev, latitude: parseFloat(e.target.value)}))}
                className="w-full p-3 rounded-lg bg-white/20 text-white placeholder-blue-200 border border-white/20 focus:border-white/40 focus:outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="text-white font-medium">Longitude</label>
              <input
                type="number"
                step="0.01"
                value={location.longitude}
                onChange={(e) => setLocation(prev => ({...prev, longitude: parseFloat(e.target.value)}))}
                className="w-full p-3 rounded-lg bg-white/20 text-white placeholder-blue-200 border border-white/20 focus:border-white/40 focus:outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="text-white font-medium">Date</label>
              <input
                type="date"
                value={predictionDate}
                onChange={(e) => setPredictionDate(e.target.value)}
                className="w-full p-3 rounded-lg bg-white/20 text-white border border-white/20 focus:border-white/40 focus:outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="text-white font-medium">Hour</label>
              <select
                value={predictionHour}
                onChange={(e) => setPredictionHour(parseInt(e.target.value))}
                className="w-full p-3 rounded-lg bg-white/20 text-white border border-white/20 focus:border-white/40 focus:outline-none"
              >
                {Array.from({ length: 24 }, (_, i) => (
                  <option key={i} value={i} className="bg-blue-600">
                    {i.toString().padStart(2, '0')}:00
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex flex-wrap gap-4 mt-4">
            <button
              onClick={getCurrentLocation}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors"
            >
              <MapPin className="w-4 h-4" />
              Use Current Location
            </button>
            <button
              onClick={getPrediction}
              disabled={loading || !modelStatus?.model_trained}
              className="bg-purple-600 hover:bg-purple-700 disabled:bg-gray-400 text-white px-6 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors"
            >
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Thermometer className="w-4 h-4" />}
              Get Prediction
            </button>
            <button
              onClick={getForecast}
              disabled={loading || !modelStatus?.model_trained}
              className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-400 text-white px-6 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors"
            >
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Calendar className="w-4 h-4" />}
              5-Day Forecast
            </button>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-500/20 backdrop-blur-sm border border-red-300 rounded-xl p-4 mb-6">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-300" />
              <span className="text-red-100">{error}</span>
            </div>
          </div>
        )}

        {/* Current Prediction */}
        {prediction && (
          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-6 mb-6">
            <h2 className="text-2xl font-bold text-white mb-4 flex items-center gap-2">
              <Clock className="w-6 h-6" />
              Weather Prediction
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="text-center">
                {getWeatherIcon(prediction.condition, 'w-20 h-20')}
                <h3 className="text-4xl font-bold text-white mt-2">{prediction.temperature}°C</h3>
                <p className="text-blue-100 text-lg">{prediction.description}</p>
                <p className="text-blue-200 text-sm mt-1">
                  {prediction.date} at {prediction.hour.toString().padStart(2, '0')}:00
                </p>
              </div>
              <div className="space-y-4">
                <div className="flex items-center justify-between bg-white/10 rounded-lg p-3">
                  <div className="flex items-center gap-2">
                    <Droplets className="w-5 h-5 text-blue-300" />
                    <span className="text-white">Humidity</span>
                  </div>
                  <span className="text-white font-bold">{prediction.humidity}%</span>
                </div>
                <div className="flex items-center justify-between bg-white/10 rounded-lg p-3">
                  <div className="flex items-center gap-2">
                    <Gauge className="w-5 h-5 text-blue-300" />
                    <span className="text-white">Pressure</span>
                  </div>
                  <span className="text-white font-bold">{prediction.pressure} hPa</span>
                </div>
                <div className="flex items-center justify-between bg-white/10 rounded-lg p-3">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-blue-300" />
                    <span className="text-white">Location</span>
                  </div>
                  <span className="text-white font-bold">{prediction.location}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 5-Day Forecast */}
        {forecast.length > 0 && (
          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-6">
            <h2 className="text-2xl font-bold text-white mb-4 flex items-center gap-2">
              <Calendar className="w-6 h-6" />
              5-Day Forecast
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {forecast.map((day, index) => (
                <div key={index} className="bg-white/10 rounded-lg p-4 text-center">
                  <p className="text-white font-medium">{day.day}</p>
                  <p className="text-blue-200 text-sm mb-2">{day.date}</p>
                  {getWeatherIcon(day.condition, 'w-8 h-8 mx-auto')}
                  <p className="text-white text-xl font-bold mt-2">{day.temperature}°C</p>
                  <div className="text-blue-200 text-sm mt-2 space-y-1">
                    <p>💧 {day.humidity}%</p>
                    <p>🌡️ {day.pressure} hPa</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default WeatherApp;