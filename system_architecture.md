# 🧠 AI Nutrient Planner — System Architecture (Layer-wise)

## Overview

The AI Nutrient Planner is a **full-stack, AI-powered clinical nutrition web application** built as a monolithic single-server app with a clean 5-layer architecture.

---

## Architecture Diagram

```mermaid
flowchart TD
    subgraph L1["🖥️ Layer 1 — Presentation (Client)"]
        A1["index.html\nUI Structure & Forms"]
        A2["style.css\nGlassmorphism Styling"]
        A3["script.js\nDOM Logic & API Calls"]
    end

    subgraph L2["⚙️ Layer 2 — Application / Business Logic (Server)"]
        B1["Flask App — app.py"]
        B2["Route: GET /\nServes index.html"]
        B3["Route: POST /api/generate\nOrchestrates the full pipeline"]
        B4["BMR Calculator\nMifflin-St Jeor Equation"]
        B5["TDEE Calculator\nActivity Multiplier"]
        B6["Goal Modifier\n±500 / ±300 kcal"]
    end

    subgraph L3["🤖 Layer 3 — AI / LLM Engine"]
        C1["Google Gemini API\ngoogle-genai SDK"]
        C2["Model: gemini-2.5-flash"]
        C3["System Prompt\nClinical Nutritionist Persona"]
        C4["Dynamic User Prompt\nBiometrics + Goals + Restrictions"]
        C5["Structured JSON Output\nresponse_mime_type: application/json"]
    end

    subgraph L4["📦 Layer 4 — Data & Configuration"]
        D1[".env\nGOOGLE_API_KEY"]
        D2["Pydantic Schemas\nIngredient / Meal / MealPlan"]
        D3["In-Memory State\nAllergies list, form data"]
    end

    subgraph L5["🐳 Layer 5 — Infrastructure / Deployment"]
        E1["Docker Container\npython:3.12-slim"]
        E2["Gunicorn WSGI Server\nPort 5000"]
        E3[".dockerignore\nExcludes venv/.env"]
    end

    A3 -->|"HTTP POST /api/generate\n(JSON payload)"| B3
    A1 -->|"Served by"| B2
    B3 --> B4 --> B5 --> B6
    B6 -->|"Builds prompt"| C4
    C3 -->|"Combined with"| C4
    C4 -->|"generate_content()"| C1
    C1 --> C2 --> C5
    C5 -->|"JSON Response"| B3
    B3 -->|"jsonify() Response"| A3
    D1 -->|"Loaded by python-dotenv"| B1
    D2 -->|"Validates schema shape"| B3
    E2 -->|"Runs"| B1
    E1 -->|"Hosts"| E2
```

---

## Layer-by-Layer Breakdown

### 🖥️ Layer 1 — Presentation Layer (Frontend)

> **What:** The user-facing interface running entirely in the browser.

| File | Role |
|---|---|
| `index.html` | HTML structure: form fields, results section, macro rings, meal table |
| `style.css` | Glassmorphism dark-mode design system, animations, responsive layout |
| `script.js` | All DOM manipulation, form collection, `fetch()` API calls, result rendering |

**Key responsibilities:**
- Collects user biometrics (age, gender, weight, height, activity, goal, diet type)
- Manages allergy tags (add/remove via keyboard interaction)
- Sends `POST /api/generate` with JSON payload
- Renders animated counters (BMR, TDEE, Target kcal)
- Renders circular macro rings (Protein / Carbs / Fats %)
- Renders meal table with ingredients and macro badges
- Renders supplement/food recommendations grid
- Displays toast notifications on error

---

### ⚙️ Layer 2 — Application / Business Logic Layer (Backend)

> **What:** Python Flask server — the brain that orchestrates everything.

| Component | Detail |
|---|---|
| **Framework** | Flask 3.0.3 |
| **CORS** | `flask-cors` — allows browser requests |
| **Static Serving** | Flask serves `index.html`, `style.css`, `script.js` directly |
| **BMR Engine** | Mifflin-St Jeor Equation (`10W + 6.25H - 5A ± constant`) |
| **TDEE Engine** | 5-level activity multiplier (1.2 → 1.9) |
| **Goal Modifier** | `weight_loss: -500 kcal`, `muscle_gain: +300 kcal`, `maintenance: 0` |

**Routes:**

```
GET  /               → serves index.html (static frontend)
POST /api/generate   → full AI meal plan pipeline
```

**Pipeline inside `/api/generate`:**
```
1. Parse JSON body (biometrics, allergies, is_athlete)
2. Calculate BMR  →  TDEE  →  Target Calories
3. Build dynamic LLM prompt
4. Call Gemini API → get structured JSON
5. Append meta (bmr, tdee, target_calories) to response
6. Return jsonify(plan_data) to browser
```

---

### 🤖 Layer 3 — AI / LLM Engine Layer

> **What:** Google Gemini 2.5 Flash acting as a clinical nutritionist.

| Component | Detail |
|---|---|
| **SDK** | `google-genai==0.3.0` |
| **Model** | `gemini-2.5-flash` |
| **Output Mode** | `response_mime_type: "application/json"` (forced structured output) |
| **Temperature** | `0.2` (low randomness — deterministic, clinical output) |
| **System Prompt** | Persona injection — AI acts as a Full-Stack AI Clinical Nutritionist |

**System Prompt defines:**
- BMR calculation using Mifflin-St Jeor
- TDEE adjustment
- Macro splits per goal (e.g., 40P/30C/30F for bodybuilding)
- Ingredient-level detail with exact measurements
- Allergy exclusion enforcement
- Mandatory medical disclaimer

**Dynamic User Prompt contains:**
- Biometrics (age, gender, weight, height)
- Activity level + calculated TDEE
- Target calories
- Diet type + allergies
- Athlete mode flag
- Explicit JSON schema contract (ensures consistent response structure)

**Output JSON Schema:**
```json
{
  "meals": [ { meal_type, dish_name, ingredients[], total_calories, protein_g, carbs_g, fats_g } ],
  "supplements_and_foods": [ { type, name, reason } ],
  "total_calories", "total_protein_g", "total_carbs_g", "total_fats_g",
  "disclaimer"
}
```

---

### 📦 Layer 4 — Data & Configuration Layer

> **What:** Configuration, schema validation, and in-memory state.

| Component | Detail |
|---|---|
| `.env` | Stores `GOOGLE_API_KEY` (loaded via `python-dotenv`) |
| `.env.example` | Template for onboarding new developers |
| **Pydantic Models** | `Ingredient`, `Meal`, `MealPlan` — define the expected LLM output shape |
| **In-memory state** | No database — all data is request-scoped (stateless REST API) |

> [!NOTE]
> The app is **stateless** — no database, no sessions. Each `/api/generate` call is independent. All user input lives in the browser's DOM until a new plan is generated.

**Pydantic schema hierarchy:**
```
MealPlan
  └── meals: list[Meal]
        └── ingredients: list[Ingredient]
```

---

### 🐳 Layer 5 — Infrastructure / Deployment Layer

> **What:** Containerized deployment using Docker + Gunicorn.

| Component | Detail |
|---|---|
| **Base Image** | `python:3.12-slim` (minimal footprint) |
| **WSGI Server** | `gunicorn` — production-grade Python HTTP server |
| **Bind** | `0.0.0.0:5000` (all interfaces, port 5000) |
| **Timeout** | `120s` (accommodates Gemini API latency) |
| **Env Flags** | `PYTHONDONTWRITEBYTECODE=1`, `PYTHONUNBUFFERED=1` |
| `.dockerignore` | Excludes `venv/`, `.env` from image context |

**Docker build stages:**
```dockerfile
FROM python:3.12-slim          # Base OS
COPY requirements.txt + pip    # Install deps first (cache layer)
COPY . .                       # Copy app source
RUN pip install gunicorn       # Add production server
CMD gunicorn app:app           # Run
```

> [!IMPORTANT]
> The `.env` file is excluded from the Docker image via `.dockerignore`. The `GOOGLE_API_KEY` must be injected at runtime using `docker run -e GOOGLE_API_KEY=...` or via `docker-compose` environment variables.

---

## Full Request Lifecycle

```
User fills form → clicks "Generate Meal Plan"
        │
        ▼
script.js collects payload → fetch POST /api/generate
        │
        ▼
Flask receives request → validates JSON body
        │
        ▼
BMR → TDEE → Target Calories (pure Python math)
        │
        ▼
Builds System Prompt + Dynamic User Prompt
        │
        ▼
google-genai SDK → Gemini 2.5 Flash API (HTTPS)
        │
        ▼
Gemini returns structured JSON meal plan
        │
        ▼
Flask appends meta (bmr, tdee, target_calories) → jsonify()
        │
        ▼
script.js receives JSON → renders animated UI (counters, rings, table, supplements)
```

---

## Technology Stack Summary

| Layer | Technology | Version |
|---|---|---|
| Frontend HTML | Vanilla HTML5 | — |
| Frontend CSS | Vanilla CSS (Glassmorphism) | — |
| Frontend JS | Vanilla ES6+ JavaScript | — |
| Backend Framework | Flask | 3.0.3 |
| CORS | flask-cors | 4.0.1 |
| Schema Validation | Pydantic | 2.7.1 |
| AI SDK | google-genai | 0.3.0 |
| AI Model | Gemini 2.5 Flash | — |
| Env Management | python-dotenv | 1.0.1 |
| Production Server | Gunicorn | latest |
| Container Runtime | Docker | — |
| Base Image | python:3.12-slim | — |
