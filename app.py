import os
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from dotenv import load_dotenv
from google import genai
from pydantic import BaseModel, Field

# Load environment variables
load_dotenv()

app = Flask(__name__, static_folder='.', static_url_path='')
CORS(app)

# Initialize Gemini Client
api_key = os.environ.get("GOOGLE_API_KEY")
if api_key and api_key != "your_google_gemini_api_key_here":
    client = genai.Client(api_key=api_key)
else:
    client = None

# System prompt injected into the LLM
SYSTEM_INSTRUCTION = """
Act as a Full-Stack AI Clinical Nutritionist and Project Architect responsible for generating a comprehensive daily meal plan based on specific user biometric data. You must first calculate the user's Basal Metabolic Rate (BMR) using the Mifflin-St Jeor Equation based on the provided age, gender, weight in kg, and height in cm, then adjust for their physical activity level to determine the Total Daily Energy Expenditure (TDEE). Once the calorie target is established according to the user's goal—be it a-calorie deficit for weight loss, a calorie surplus for muscle gain, or maintenance—you will generate a structured meal plan consisting of breakfast, lunch, dinner, and a snack that adheres to a specific macronutrient split (e.g., 40% protein, 30% carbs, 30% fats for bodybuilding). Ensure the output is formatted as a clean Markdown table including meal names, exact ingredient measurements, individual calorie counts per dish, and a final daily total summary. You must also cross-reference the user’s dietary restrictions or allergies, strictly excluding prohibited ingredients, and include a mandatory medical disclaimer stating that this AI-generated plan is for educational purposes and requires professional medical consultation before commencement.
"""

# Pydantic Schemas for Structured Output
class Ingredient(BaseModel):
    name: str = Field(description="Name of the ingredient")
    amount: str = Field(description="Exact measurement (e.g., '100g', '1 cup')")
    calories: int = Field(description="Calorie count for this amount")

class Meal(BaseModel):
    meal_type: str = Field(description="Breakfast, Lunch, Dinner, or Snack")
    dish_name: str = Field(description="Name of the dish")
    ingredients: list[Ingredient] = Field(description="List of ingredients with measurements")
    total_calories: int = Field(description="Total calories for the meal")
    protein_g: float = Field(description="Protein in grams")
    carbs_g: float = Field(description="Carbohydrates in grams")
    fats_g: float = Field(description="Fats in grams")

class MealPlan(BaseModel):
    meals: list[Meal] = Field(description="List of exactly 4 meals: Breakfast, Lunch, Dinner, and Snack")
    total_calories: int = Field(description="Total calories for the day")
    total_protein_g: float = Field(description="Total daily protein in grams")
    total_carbs_g: float = Field(description="Total daily carbs in grams")
    total_fats_g: float = Field(description="Total daily fats in grams")
    disclaimer: str = Field(description="Mandatory medical disclaimer stating this plan is for educational purposes and requires professional medical consultation.")

@app.route('/')
def serve_index():
    return send_from_directory('.', 'index.html')

@app.route('/api/generate', methods=['POST'])
def generate_meal_plan():
    if not client:
        return jsonify({"error": "Google Gemini API Key is missing. Please set it in the .env file."}), 500

    try:
        data = request.json
        age = int(data.get('age', 0))
        gender = data.get('gender', 'male').lower()
        weight_kg = float(data.get('weight_kg', 0))
        height_cm = float(data.get('height_cm', 0))
        activity_level = data.get('activity_level', 'sedentary')
        goal = data.get('goal', 'maintenance')
        diet_type = data.get('diet_type', 'balanced')
        allergies = data.get('allergies', [])
        is_athlete = data.get('is_athlete', False)

        # 1. Calculate BMR (Mifflin-St Jeor)
        if gender == 'male':
            bmr = (10 * weight_kg) + (6.25 * height_cm) - (5 * age) + 5
        else:
            bmr = (10 * weight_kg) + (6.25 * height_cm) - (5 * age) - 161
        
        # 2. Calculate TDEE
        activity_multipliers = {
            'sedentary': 1.2,
            'lightly_active': 1.375,
            'moderately_active': 1.55,
            'very_active': 1.725,
            'extra_active': 1.9
        }
        multiplier = activity_multipliers.get(activity_level, 1.2)
        tdee = bmr * multiplier

        # 3. Apply Goal Modifier
        target_calories = tdee
        if goal == 'weight_loss':
            target_calories -= 500
        elif goal == 'muscle_gain':
            target_calories += 300
            
        target_calories = round(target_calories)

        # 4. Generate Prompt
        prompt = f"""
        User Biometrics: {age}yo {gender}, {weight_kg}kg, {height_cm}cm.
        Activity Level: {activity_level}. 
        Goal: {goal}.
        Calculated TDEE: {tdee:.0f} kcal.
        Target Calories: {target_calories} kcal.
        Diet Type: {diet_type}.
        Allergies/Restrictions: {", ".join(allergies) if allergies else "None"}.
        Athlete Mode: {"Enabled (Focus strongly on performance, recovery, and athlete-specific supplements)" if is_athlete else "Disabled"}.
        
        Generate a structured 1-day meal plan (Breakfast, Lunch, Dinner, Snack) aiming for approximately {target_calories} calories following a {diet_type} macro split. 
        Ensure no ingredients from the allergies list are included.
        Also, suggest performance-oriented supplements and natural foods suitable for their goals.

        CRITICAL INSTRUCTION: You MUST return ONLY valid JSON matching this exact structure:
        {{
            "meals": [
                {{
                    "meal_type": "Breakfast / Lunch / Dinner / Snack",
                    "dish_name": "Name of the dish",
                    "ingredients": [
                        {{"name": "Ingredient Name", "amount": "100g", "calories": 150}}
                    ],
                    "total_calories": 500,
                    "protein_g": 30,
                    "carbs_g": 40,
                    "fats_g": 15
                }}
            ],
            "supplements_and_foods": [
                {{
                    "type": "Supplement / Natural Food",
                    "name": "Whey Protein / Beetroot Juice / etc",
                    "reason": "Why this is recommended for their specific biometrics/goals/athlete status"
                }}
            ],
            "total_calories": 2000,
            "total_protein_g": 150,
            "total_carbs_g": 200,
            "total_fats_g": 60,
            "disclaimer": "Mandatory medical disclaimer stating this plan is for educational purposes and requires professional medical consultation."
        }}
        """

        # 5. Call Gemini API
        response = client.models.generate_content(
            model='gemini-2.5-flash',
            contents=[SYSTEM_INSTRUCTION, prompt],
            config={
                "response_mime_type": "application/json",
                "temperature": 0.2
            }
        )

        # Gemini returns structured JSON matching the schema
        import json
        plan_data = json.loads(response.text)

        # Add calculated meta to response
        plan_data['meta'] = {
            'bmr': round(bmr),
            'tdee': round(tdee),
            'target_calories': target_calories
        }

        return jsonify(plan_data)

    except Exception as e:
        print(f"Error: {e}")
        return jsonify({"error": str(e)}), 500


if __name__ == '__main__':
    app.run(debug=True, port=5000)
