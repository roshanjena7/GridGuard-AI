# GridGuard AI

**AI-assisted power-grid fault detection, load-flow analysis, and protection study dashboard.**

GridGuard AI is an educational three-bus power-system demonstration built with FastAPI, Python, React, Vite, and Tailwind CSS. It combines Newton-Raphson load flow, short-circuit calculations, fault-history analytics, an ML fault classifier, and relay operating-time calculations.

> **Engineering scope:** This project is a learning/demo model, not a live-grid monitoring system or certified protection study. Its fault sequence impedances are illustrative. The current sample network contains positive-sequence series line data only; zero-sequence line and grounding data are not supplied.

## Features

- Newton-Raphson load flow and bus voltage profile
- Y-Bus matrix and transmission-line flow/loss results
- LG, LL, LLG, and LLL short-circuit calculations
- Fault severity, SQLite fault history, analytics, CSV/PDF exports
- Random Forest fault classification and held-out evaluation report
- Interactive load-scaling simulation (50%–150%) with optional fault scenario
- Network-derived positive-sequence Thevenin equivalent from the configured Y-Bus
- IEC inverse-time primary/backup relay coordination comparison
- REST API with request constraints and validation errors

## Project layout

```text
gridguard/
├── backend/
│   ├── app/api/power.py
│   ├── app/core/
│   ├── requirements.txt
│   └── tests/test_engine_validation.py
├── frontend/
│   ├── src/App.jsx
│   └── package.json
├── datasets/fault_dataset.csv
├── ml_models/fault_classifier.pkl
└── docs/
```

## Run locally (Windows PowerShell)

### 1. Backend

Open a terminal in `gridguard/backend`. Activate your existing virtual environment if you have one, then install dependencies if needed:

```powershell
..\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```

Backend API: `http://127.0.0.1:8000`  
Swagger docs: `http://127.0.0.1:8000/docs`

### 2. Frontend

Open a second terminal in `gridguard/frontend`:

```powershell
npm install
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`). To configure a different backend, copy the root `.env.example` to `frontend/.env` and set `VITE_API_URL`. Restart Vite after changing the environment file.

## New modules

### Grid Simulation

Use the **Grid Simulation** menu to scale the PQ-bus load between 50% and 150%, select an optional fault, and run a fresh load-flow calculation. Results include bus values, convergence, active losses, and the Bus 3 positive-sequence Thevenin equivalent derived from Y-Bus.

### AI Model Validation

In **AI Intelligence**, select **Run Model Evaluation** to display accuracy, per-class precision/recall/F1, support, and the confusion matrix on a reproducible 20% held-out split (`random_state=42`, stratified). The dataset is generated synthetically, so scores measure performance on that synthetic distribution—not real-world field accuracy.

### Relay Coordination

Use **Relay Coordination** to compare primary and backup IEC inverse-time operating times and check the time margin against a target (default 0.3 s). This is a simplified educational comparison and does not issue a trip command.

## Validation tests

From `gridguard/backend`:

```powershell
python -m unittest discover -s tests -v
```

The tests check base load-flow reference values, load sensitivity, and the four demonstration fault-current reference cases.

## API additions

- `POST /api/power/simulation/run` — load scale and optional fault scenario
- `GET /api/power/network-equivalent?fault_bus=3` — Y-Bus-derived positive-sequence equivalent; unavailable sequence data are explicitly noted
- `GET /api/power/ai/evaluation` — held-out model metrics and confusion matrix
- `POST /api/power/protection/coordination` — primary/backup relay timing and margin

## Notes before engineering use

- Confirm the Python/scikit-learn versions used to train and load the `.pkl` model. Re-train if versions differ.
- Replace synthetic data with representative, labeled, independently collected measurements before claiming field performance.
- Add positive-, negative-, and zero-sequence line/transformer/grounding data before deriving full network fault currents.
- Verify all base quantities, topology, relay curves, CT ratios, and settings with a qualified power-system engineer.
