# AI Clinical Nutritionist — Implementation Plan

A full-stack web application that calculates BMR/TDEE from user biometrics and generates AI-powered daily meal plans using Google Gemini.

## Architecture Overview

```mermaid
graph LR
    A[Browser UI<br>HTML/CSS/JS] -->|POST /api/generate| B[Flask Backend<br>Python]
    B -->|BMR & TDEE<br>Calculation| B
    B -->|Structured Prompt| C[Google Gemini API<br>gemini-2.5-flash]
    C -->|JSON Response| B
    B -->|Meal Plan JSON| A
```

- **Frontend**: Single-page HTML/CSS/JS app with a premium dark-theme clinical design
- **Backend**: Python Flask REST API handling BMR/TDEE math + Gemini API calls
- **AI**: Google Gemini (`google-genai` SDK) with structured JSON output via Pydantic schemas

---

## User Review Required

> [!IMPORTANT]
> **Google Gemini API Key Required**: You will need a free API key from [Google AI Studio](https://aistudio.google.com/). The app will prompt you to enter it in a `.env` file.

> [!WARNING]
> **This app generates AI-based nutritional advice for educational purposes only.** A mandatory medical disclaimer is included in every generated plan.

---

## Proposed Changes

### Backend — Python Flask API

#### [NEW] [requirements.txt](file:///d:/yuvaraj/Projects/AI Nutrient Planner/requirements.txt)
Dependencies: `flask`, `flask-cors`, `google-genai`, `pydantic`, `python-dotenv`

#### [NEW] [.env.example](file:///d:/yuvaraj/Projects/AI Nutrient Planner/.env.example)
Template for the `GOOGLE_API_KEY` environment variable.

#### [NEW] [app.py](file:///d:/yuvaraj/Projects/AI Nutrient Planner/app.py)
Main Flask server with:

1. **`POST /api/generate`** — Main endpoint
   - **Input**: JSON body with `age`, `gender`, `weight_kg`, `height_cm`, `activity_level`, `goal`, `diet_type`, `allergies[]`
   - **Logic**:
     - Calculate BMR using **Mifflin-St Jeor**:
       - Male: `(10 × weight) + (6.25 × height) − (5 × age) + 5`
       - Female: `(10 × weight) + (6.25 × height) − (5 × age) − 161`
     - Multiply by activity factor → TDEE
     - Apply goal modifier (−500 for loss, +300 for gain, ±0 for maintenance)
     - Compute macro targets based on selected diet type (bodybuilding, balanced, keto, vegan)
   - **Gemini Call**: Send a system-instructed prompt with all calculated targets + user restrictions. Use structured JSON output via Pydantic schema.
   - **Output**: JSON with `bmr`, `tdee`, `target_calories`, `macros`, `meals[]`, `disclaimer`

2. **`GET /api/health`** — Health check endpoint

#### Pydantic Schemas (inside `app.py`):
```python
class Ingredient(BaseModel):
    name: str
    amount: str
    calories: int

class Meal(BaseModel):
    meal_type: str       # Breakfast, Lunch, Dinner, Snack
    dish_name: str
    ingredients: list[Ingredient]
    total_calories: int
    protein_g: float
    carbs_g: float
    fats_g: float

class MealPlan(BaseModel):
    meals: list[Meal]
    total_calories: int
    total_protein_g: float
    total_carbs_g: float
    total_fats_g: float
```

---

### Frontend — Premium Single-Page App

#### [NEW] [index.html](file:///d:/yuvaraj/Projects/AI Nutrient Planner/index.html)
Semantic HTML5 structure with:
- **Hero Section**: App title, tagline, animated health icon
- **Input Form**: Biometric fields (age, gender, weight, height), activity level dropdown, goal selector, diet type, allergy tags
- **Results Section** (hidden by default): Animated reveal showing:
  - BMR / TDEE / Target Calories summary cards
  - Macronutrient breakdown (animated circular progress rings)
  - Meal plan table with expandable ingredient lists
  - Medical disclaimer banner
- Google Fonts: `Inter` for body, `Outfit` for headings

#### [NEW] [style.css](file:///d:/yuvaraj/Projects/AI Nutrient Planner/style.css)
Premium dark-mode design system:
- **Color Palette**: Deep navy (`#0a0e27`) base, emerald green (`#00d4aa`) accent, soft gradients
- **Glassmorphism**: Frosted-glass cards with `backdrop-filter: blur()`
- **Micro-animations**: Fade-in on scroll, pulse on hover, skeleton loading states
- **Responsive**: Mobile-first grid layout, fluid typography
- **Custom Components**: Styled form inputs, animated toggle switches, tag chips for allergies

#### [NEW] [script.js](file:///d:/yuvaraj/Projects/AI Nutrient Planner/script.js)
Client-side logic:
- Form validation and submission via `fetch()` to Flask backend
- Dynamic allergy tag management (add/remove chips)
- Animated results rendering (typewriter effect for disclaimer, counter animations for calories)
- Circular progress ring SVG animations for macros
- Loading skeleton UI during API call
- Error handling with toast notifications

---

## File Structure

```
AI Nutrient Planner/
├── app.py              # Flask backend + Gemini integration
├── requirements.txt    # Python dependencies
├── .env.example        # API key template
├── .env                # User's actual API key (gitignored)
├── index.html          # Frontend entry point
├── style.css           # Design system & styles
└── script.js           # Client-side logic
```

---

## Open Questions

> [!IMPORTANT]
> **Do you already have a Google Gemini API key?** If not, you can get a free one at [aistudio.google.com](https://aistudio.google.com/). The app won't work without it.

---

## Verification Plan

### Automated Tests
1. Start Flask server: `python app.py`
2. Open `index.html` in browser via Flask's static serving
3. Submit sample input: `30yo male, 80kg, 180cm, sedentary, weight loss`
4. Verify BMR calculation: `(10×80) + (6.25×180) − (5×30) + 5 = 1,780 kcal`
5. Verify TDEE: `1,780 × 1.2 = 2,136 kcal`
6. Verify target: `2,136 − 500 = 1,636 kcal`
7. Verify meal plan table renders with 4 meals and correct macro totals

### Manual Verification
- Test with various dietary restrictions (e.g., "nut allergy, lactose intolerant")
- Verify excluded ingredients don't appear in generated plans
- Test responsive layout on mobile viewport
- Confirm medical disclaimer is always visible
