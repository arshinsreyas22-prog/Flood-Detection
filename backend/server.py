from flask import Flask, request, jsonify
from flask_cors import CORS
import pickle
import numpy as np
import pandas as pd
import requests
import os
from dotenv import load_dotenv

load_dotenv()

from reportGeneration import ReportGeneration
rG = ReportGeneration()

from inputData import InputData
iD = InputData()

# Load erosion factor data
df = pd.read_excel('R-factor Distribution.xlsx')

# ✅ Create Flask app
app = Flask(__name__)  # 🔧 Corrected from _name_ to __name__
CORS(app, resources={r"/*": {"origins": "*"}})  # 🔧 Corrected CORS path and wildcard origins

# ✅ Load models safely
def load_model(path):
    try:
        with open(path, "rb") as model_file:
            return pickle.load(model_file)
    except Exception as e:
        print(f"❌ Error loading model {path}: {e}")
        return None

model1 = load_model("random_forest_model.pkl")  # Flood model
model2 = load_model("mark_1_Landslide2.pkl")    # Landslide model

print(f"✅ Model 1 Type: {type(model1)}")
print(f"✅ Model 2 Type: {type(model2)}")

@app.route("/", methods=["GET"])
def home():
    return "Flask backend is running!"

@app.route("/predict", methods=["POST"])
def predict():
    if model1 is None or model2 is None:
        print("❌ One or both ML models failed to load!")
        return jsonify({"error": "One or both ML models are missing"}), 500

    data = request.get_json()
    print(f"📥 Received Data: {data}")

    if not data or "weather" not in data or "district" not in data or "state" not in data:
        print("❌ Invalid input format")
        return jsonify({"error": "Invalid input"}), 400

    weather_features = data["weather"]
    district = data["district"]
    state = data["state"]
    elevation = data.get("elevation", 0)

    rain = weather_features[0]  

    print(f"📍 District: {district}, State: {state}")
    print(f"📏 Elevation received: {elevation}")

    if not isinstance(weather_features, list) or len(weather_features) != 3:
        print(f"❌ Invalid input shape: {weather_features}")
        return jsonify({"error": "Weather data must be a list of 3 numerical values"}), 400

    try:
        # ✅ Landslide model input
        weather_array1 = np.array(weather_features, dtype=float).reshape(1, -1)
        erosion = df['Average R_Factor'][2]  # Static value for now
        weather_array2 = np.append(weather_array1, erosion).reshape(1, -1)

        print(f"✅ Model 2 Input (Landslide): {weather_array2}")

        # ✅ Flood model input (using InputData helper)
        wl, rd = iD.getData(state=state, district=district)  # Water Level, River Discharge
        flood_input = np.array([[rain, wl, rd]])
        print(f"✅ Model 1 Input (Flood): {flood_input}")

        # ✅ Predictions
        prediction1 = model1.predict(flood_input)[0]     # Flood
        prediction2 = model2.predict(weather_array2)[0]  # Landslide

        print(f"✅ Prediction 1 (Flood): {prediction1}")
        print(f"✅ Prediction 2 (Landslide): {prediction2}")

        # ✅ Save report
        rG.generateReport([{
            "Rain": rain,
            "Water Level": wl,
            "River Discharge": rd,
            "district": district,
            "state": state,
            "elevation": elevation
        }], prediction1, prediction2, 'output1.csv')

        # ✅ Send back predictions
        return jsonify({
            "prediction1": str(prediction1),
            "prediction2": str(prediction2)
        })

    except Exception as e:
        print(f"❌ Prediction failed: {e}")
        return jsonify({"error": f"Prediction failed: {str(e)}"}), 500


@app.route('/alert', methods=['POST'])
def send_alert_sms():
    data = request.get_json() or {}
    phone_numbers = data.get('phoneNumbers', [])
    message = data.get('message', '')

    if not phone_numbers or not message:
        return jsonify({'error': 'phoneNumbers and message are required'}), 400

    twilio_account_sid = os.getenv('TWILIO_ACCOUNT_SID')
    twilio_auth_token = os.getenv('TWILIO_AUTH_TOKEN')
    twilio_from = os.getenv('TWILIO_FROM_NUMBER')
    twilio_messaging_service_sid = os.getenv('TWILIO_MESSAGING_SERVICE_SID')

    if not twilio_account_sid or not twilio_auth_token:
        return jsonify({
            'error': 'Twilio credentials are not configured. Set TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN.'
        }), 500

    if not twilio_from and not twilio_messaging_service_sid:
        return jsonify({
            'error': 'Twilio sending source is not configured. Set TWILIO_FROM_NUMBER or TWILIO_MESSAGING_SERVICE_SID.'
        }), 500

    if twilio_from and twilio_messaging_service_sid:
        print('⚠️ TWILIO_FROM_NUMBER is set; ignoring TWILIO_MESSAGING_SERVICE_SID for trial account send')

    results = []
    url = f'https://api.twilio.com/2010-04-01/Accounts/{twilio_account_sid}/Messages.json'

    for number in phone_numbers[:3]:
        try:
            payload = {
                'To': number,
                'Body': message,
            }
            if twilio_from:
                payload['From'] = twilio_from
            elif twilio_messaging_service_sid:
                payload['MessagingServiceSid'] = twilio_messaging_service_sid

            resp = requests.post(
                url,
                auth=(twilio_account_sid, twilio_auth_token),
                data=payload,
                timeout=10,
            )

            resp_json = resp.json() if resp.headers.get('Content-Type', '').startswith('application/json') else {'status_code': resp.status_code}
            twilio_status = resp_json.get('status')
            twilio_error_code = resp_json.get('error_code')
            twilio_error_message = resp_json.get('error_message')
            success = (
                resp.ok
                and 'sid' in resp_json
                and not twilio_error_code
                and twilio_status not in ['failed', 'undelivered']
            )

            results.append({
                'phone': number,
                'success': success,
                'status_code': resp.status_code,
                'twilio_status': twilio_status,
                'twilio_error_code': twilio_error_code,
                'twilio_error_message': twilio_error_message,
                'response': resp_json,
            })
        except Exception as e:
            results.append({'phone': number, 'success': False, 'error': str(e)})

    return jsonify({'sent': results})


# ✅ Correct main function
if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
