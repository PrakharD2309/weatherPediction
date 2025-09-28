from flask import Flask, request, jsonify
from flask_cors import CORS
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import train_test_split
import joblib
import os
from datetime import datetime, timedelta
import requests

app = Flask(__name__)
CORS(app)

class WeatherPredictor:
    def __init__(self):
        self.model_temp = RandomForestRegressor(n_estimators=100, random_state=42)
        self.model_humidity = RandomForestRegressor(n_estimators=100, random_state=42)
        self.model_pressure = RandomForestRegressor(n_estimators=100, random_state=42)
        self.scaler = StandardScaler()
        self.is_trained = False
        
    def generate_synthetic_data(self, n_samples=1000):
        """Generate synthetic weather data for training"""
        np.random.seed(42)
        
        # Generate features
        day_of_year = np.random.randint(1, 366, n_samples)
        hour = np.random.randint(0, 24, n_samples)
        latitude = np.random.uniform(20, 70, n_samples)  # Northern latitudes
        longitude = np.random.uniform(-180, 180, n_samples)
        
        # Create seasonal patterns
        seasonal_temp = 15 * np.cos(2 * np.pi * day_of_year / 365) + 20
        daily_temp = 8 * np.cos(2 * np.pi * hour / 24)
        
        # Add noise and create target variables
        temperature = seasonal_temp + daily_temp + np.random.normal(0, 5, n_samples)
        humidity = 60 + 30 * np.sin(2 * np.pi * day_of_year / 365) + np.random.normal(0, 10, n_samples)
        humidity = np.clip(humidity, 10, 100)
        pressure = 1013 + 20 * np.cos(2 * np.pi * day_of_year / 365) + np.random.normal(0, 15, n_samples)
        
        features = np.column_stack([day_of_year, hour, latitude, longitude])
        targets = np.column_stack([temperature, humidity, pressure])
        
        return features, targets
    
    def train_models(self):
        """Train the weather prediction models"""
        features, targets = self.generate_synthetic_data()
        
        # Split data
        X_train, X_test, y_train, y_test = train_test_split(
            features, targets, test_size=0.2, random_state=42
        )
        
        # Scale features
        X_train_scaled = self.scaler.fit_transform(X_train)
        X_test_scaled = self.scaler.transform(X_test)
        
        # Train models
        self.model_temp.fit(X_train_scaled, y_train[:, 0])
        self.model_humidity.fit(X_train_scaled, y_train[:, 1])
        self.model_pressure.fit(X_train_scaled, y_train[:, 2])
        
        self.is_trained = True
        
        # Calculate accuracy scores
        temp_score = self.model_temp.score(X_test_scaled, y_test[:, 0])
        humidity_score = self.model_humidity.score(X_test_scaled, y_test[:, 1])
        pressure_score = self.model_pressure.score(X_test_scaled, y_test[:, 2])
        
        return {
            'temperature_r2': temp_score,
            'humidity_r2': humidity_score,
            'pressure_r2': pressure_score
        }
    
    def predict(self, day_of_year, hour, latitude, longitude):
        """Make weather predictions"""
        if not self.is_trained:
            return None
        
        features = np.array([[day_of_year, hour, latitude, longitude]])
        features_scaled = self.scaler.transform(features)
        
        temp_pred = self.model_temp.predict(features_scaled)[0]
        humidity_pred = self.model_humidity.predict(features_scaled)[0]
        pressure_pred = self.model_pressure.predict(features_scaled)[0]
        
        return {
            'temperature': round(temp_pred, 1),
            'humidity': round(max(0, min(100, humidity_pred)), 1),
            'pressure': round(pressure_pred, 1)
        }

# Initialize predictor
predictor = WeatherPredictor()

@app.route('/api/train', methods=['POST'])
def train_model():
    """Train the weather prediction models"""
    try:
        scores = predictor.train_models()
        return jsonify({
            'status': 'success',
            'message': 'Models trained successfully',
            'scores': scores
        })
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500

@app.route('/api/predict', methods=['POST'])
def predict_weather():
    """Predict weather based on location and time"""
    try:
        data = request.get_json()
        
        # Extract parameters
        latitude = float(data.get('latitude', 40.7128))
        longitude = float(data.get('longitude', -74.0060))
        target_date = data.get('date', datetime.now().strftime('%Y-%m-%d'))
        target_hour = int(data.get('hour', datetime.now().hour))
        
        # Convert date to day of year
        date_obj = datetime.strptime(target_date, '%Y-%m-%d')
        day_of_year = date_obj.timetuple().tm_yday
        
        # Make prediction
        prediction = predictor.predict(day_of_year, target_hour, latitude, longitude)
        
        if prediction is None:
            return jsonify({'status': 'error', 'message': 'Model not trained'}), 400
        
        # Add weather description based on temperature
        temp = prediction['temperature']
        if temp < 0:
            description = "Very Cold"
            condition = "snow"
        elif temp < 10:
            description = "Cold"
            condition = "cloudy"
        elif temp < 20:
            description = "Cool"
            condition = "partly-cloudy"
        elif temp < 30:
            description = "Warm"
            condition = "sunny"
        else:
            description = "Hot"
            condition = "sunny"
        
        prediction.update({
            'description': description,
            'condition': condition,
            'date': target_date,
            'hour': target_hour,
            'location': f"{latitude:.2f}, {longitude:.2f}"
        })
        
        return jsonify({
            'status': 'success',
            'prediction': prediction
        })
    
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500

@app.route('/api/forecast', methods=['POST'])
def get_forecast():
    """Get 5-day weather forecast"""
    try:
        data = request.get_json()
        latitude = float(data.get('latitude', 40.7128))
        longitude = float(data.get('longitude', -74.0060))
        
        forecast = []
        current_date = datetime.now()
        
        for i in range(5):
            date = current_date + timedelta(days=i)
            day_of_year = date.timetuple().tm_yday
            
            # Get predictions for morning (9 AM) and afternoon (3 PM)
            morning_pred = predictor.predict(day_of_year, 9, latitude, longitude)
            afternoon_pred = predictor.predict(day_of_year, 15, latitude, longitude)
            
            if morning_pred and afternoon_pred:
                # Average the predictions
                avg_temp = (morning_pred['temperature'] + afternoon_pred['temperature']) / 2
                avg_humidity = (morning_pred['humidity'] + afternoon_pred['humidity']) / 2
                avg_pressure = (morning_pred['pressure'] + afternoon_pred['pressure']) / 2
                
                # Determine condition
                if avg_temp < 0:
                    condition = "snow"
                elif avg_temp < 10:
                    condition = "cloudy"
                elif avg_temp < 20:
                    condition = "partly-cloudy"
                else:
                    condition = "sunny"
                
                forecast.append({
                    'date': date.strftime('%Y-%m-%d'),
                    'day': date.strftime('%A'),
                    'temperature': round(avg_temp, 1),
                    'humidity': round(avg_humidity, 1),
                    'pressure': round(avg_pressure, 1),
                    'condition': condition
                })
        
        return jsonify({
            'status': 'success',
            'forecast': forecast
        })
    
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500

@app.route('/api/status', methods=['GET'])
def get_status():
    """Get API status"""
    return jsonify({
        'status': 'success',
        'message': 'Weather Prediction API is running',
        'model_trained': predictor.is_trained,
        'timestamp': datetime.now().isoformat()
    })

@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({'status': 'healthy'})

if __name__ == '__main__':
    # Train models on startup
    print("Training weather prediction models...")
    try:
        scores = predictor.train_models()
        print(f"Models trained successfully! Scores: {scores}")
    except Exception as e:
        print(f"Error training models: {e}")
    
    app.run(debug=True, host='0.0.0.0', port=5000)