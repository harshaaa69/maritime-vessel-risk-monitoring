# Maritime Vessel Route Anomaly and Collision Risk Monitoring System

An MCA project that processes Automatic Identification System (AIS) vessel-position records, identifies unusual movement patterns using Isolation Forest, estimates potential vessel encounters using Closest Point of Approach (CPA) calculations and exposes monitoring and alert information through a FastAPI backend and Next.js frontend.

> **Data scope:** The current implementation uses historical AIS records and simulated vessel-proximity events. Its risk assessments are analytical screening outputs, **not verified accidents, real-time navigational warnings, or a substitute for marine safety systems**.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Backend | Python 3.11, FastAPI, SQLAlchemy, SQLite |
| Data processing | Pandas, NumPy |
| Anomaly detection | scikit-learn Isolation Forest, joblib |
| Collision assessment | Relative motion, DCPA and TCPA |
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4 |
| Maps | Leaflet, React Leaflet |
| Tests | Pytest, FastAPI TestClient |

## Project structure

```text
backend/
  config.py
  database.py
  main.py
  routes/
    alerts.py
    analytics.py
    anomalies.py
    collisions.py
    datasets.py
    health.py
    monitoring.py
    vessels.py
  services/
    ais_preprocessor.py
    alert_service.py
    anomaly_detector.py
    collision_results.py
    collision_risk.py
    feature_engineering.py
    monitoring_service.py
frontend/
  package.json
  package-lock.json
scripts/
  check_ais_timestamps.py
  diagnose_ais_movement.py
  diagnose_collision_skips.py
  evaluate_backend_results.py
  smoke_test_backend.py
tests/
requirements.txt
```

Generated data, trained models, environment files, and the local SQLite database are deliberately excluded from version control. A fresh clone will not contain them.

## Prerequisites

- Python **3.11** (the validated development environment used Python 3.11.16)
- Node.js and npm compatible with the frontend's Next.js version; verify the required Node.js version before installation
- Git
- The two input CSV files described below

### 1. Clone the project

```bash
git clone <YOUR_PRIVATE_REPOSITORY_URL>
cd maritime-vessel-risk-monitoring
```

Replace the placeholder with the repository's actual clone URL. Access to the private repository is required.

### 2. Set up the Python backend

**macOS / Linux:**

```bash
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python -m pip check
```

**Windows PowerShell:**

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python -m pip check
```

If PowerShell prevents activation, use `.venv\Scripts\python.exe` in place of `python` in subsequent commands or configure script execution according to your institution's security policy.

The dependency versions in `requirements.txt` were validated in the existing macOS environment; a clean Windows installation has **not yet been verified**.

### 3. Place the datasets

Create `data/raw/` inside the repository and copy these files into it:

```text
data/
  raw/
    vessel_positions.csv
    simulated_vessel_proximity_events.csv
```

The input files are not committed to Git. Ensure that you have permission to use and share them. Do not rename the filenames without adjusting the preprocessing implementation.

### 4. Start the backend

From the **repository root**, with the virtual environment active:

```bash
python -m uvicorn backend.main:app --reload
```

- API base: http://127.0.0.1:8000
- Interactive API documentation: http://127.0.0.1:8000/docs
- OpenAPI specification: http://127.0.0.1:8000/openapi.json

Use another terminal for the commands below while the backend is running.

### 5. Generate the processed datasets and model results

The following API calls are based on the implemented route definitions. Run them in this order for a fresh installation:

**Preprocess raw AIS and proximity datasets:**

```bash
curl -X POST http://127.0.0.1:8000/datasets/preprocess
```

**Train and save the anomaly-detection model and scored results:**

```bash
curl -X POST http://127.0.0.1:8000/anomalies/train
```

**Calculate and save collision assessments:**

```bash
curl -X POST http://127.0.0.1:8000/collisions/process
```

The anomaly pipeline consumes engineered movement features. If a fresh run of `/anomalies/train` reports missing feature data, inspect `backend/routes/analytics.py` and `backend/services/feature_engineering.py` for the corresponding feature-generation step; that step's exact invocation has not yet been verified in this setup guide. Each operation can also be executed from the interactive API documentation at `/docs`.

**Read the saved collision assessment summary:**

```bash
curl http://127.0.0.1:8000/collisions/summary
```

`GET /collisions/summary` reads the stored assessment CSV; it does not recompute vessel encounters. Rerun `POST /collisions/process` when the underlying processed data changes.

### 6. Run the frontend

In a second terminal, from the repository root:

```bash
cd frontend
npm ci
npm run dev
```

Open http://localhost:3000. The frontend is currently an initial implementation and is scheduled for redesign. Environment variables and backend URL configuration should be verified in the frontend source before deployment. Do not commit `frontend/.env.local`.

For a local production build check:

```bash
npm run build
```

## Backend API reference

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/` | API status message |
| GET | `/openapi.json` | Full API specification |
| GET | `/datasets/inspect/{filename}` | Inspect a raw AIS dataset |
| POST | `/datasets/preprocess` | Preprocess input data |
| GET | `/datasets/trajectory-summary` | Summarize trajectories |
| POST | `/anomalies/train` | Train the anomaly model and generate results |
| GET | `/anomalies/summary` | Read anomaly statistics |
| GET | `/anomalies/vessel/{vessel_id}` | Read vessel anomaly results |
| POST | `/collisions/process` | Compute and save proximity assessments |
| GET | `/collisions/summary` | Read stored collision assessment statistics |
| GET | `/collisions/analyze` | Analyze a vessel pair at a specified timestamp |
| GET | `/monitoring/summary` | Monitoring statistics |
| GET | `/monitoring/vessels` | Latest vessel positions |
| GET | `/monitoring/vessels/{vessel_id}/trajectory` | Vessel trajectory |
| GET | `/alerts/summary` | Unified alert statistics |
| GET | `/alerts/` | Unified alert list with filters and limits |
| GET | `/alerts/vessel/{vessel_id}` | Alerts involving one vessel |

Other routes are registered in `backend/routes/`; see `/docs` for the complete, current API reference and query parameter types.

## Collision assessment interpretation

Each source proximity event is preserved in `data/processed/collision_risk_results.csv`.

- **Evaluated:** Both vessels have usable AIS observations within the configured one-minute tolerance; a DCPA/TCPA-based classification is generated.
- **Insufficient Data:** One or both vessels lack an acceptable synchronized observation, or navigation values are unusable. Risk is deliberately left blank, not classified as Low.
- **High / Medium / Low:** Screening categories defined by the application's relative-motion thresholds, not verified accident outcomes.

## Tests and diagnostics

Run all backend tests from the **repository root**:

```bash
python -m pytest tests/ -v
```

At the most recent verified milestone, **63 tests passed**. The suite produced one Starlette/httpx deprecation warning; it did not cause a failure.

After placing and processing the project's expected datasets, run the real-data smoke test:

```bash
python -m scripts.smoke_test_backend
```

This script checks dataset counts, API responses and consistency of anomaly and collision alert totals. It is intentionally specific to the project's current development dataset; different datasets may require updating its expected counts.

Additional diagnostic scripts should also run from the repository root using `python -m scripts.<script_name_without_py>`.

## Latest validated development dataset

| Metric | Count |
| --- | ---: |
| Processed AIS positions | 28,069 |
| Unique vessels | 474 |
| Source proximity events | 237 |
| Collision events evaluated | 115 |
| Insufficient-data collision events | 122 |
| High-risk assessed events | 104 |
| Medium-risk assessed events | 11 |
| Low-risk assessed events | 0 |

These figures describe the current development data; they are not fixed properties of the application. The Isolation Forest training configuration previously flagged approximately 5% of records as anomalous. This percentage is influenced by the model's contamination setting and **is not a supervised accuracy measure**.

## Development and deployment notes

- SQLite is used for local development; a production database configuration, authentication, access controls, logging and deployment security require additional work.
- The current system performs historical/batch analysis. It does not ingest live maritime AIS streams.
- The closest-approach calculation uses vessel observations within a one-minute tolerance and should be understood as an approximation, not navigational-grade collision avoidance.
- No supervised ground-truth performance evaluation has been established for the unsupervised anomaly model.
- The current Git repository excludes original datasets and saved model artifacts. A new user must provide input data and execute preprocessing/training before dependent dashboards can display results.
- Verify the full workflow on Windows before describing Windows execution as tested.

## Typical workflow

1. Clone the private repository.
2. Install Python dependencies and frontend packages.
3. Copy the required CSV datasets into `data/raw/`.
4. Start FastAPI.
5. Preprocess data and generate model/assessment results.
6. Inspect monitoring, anomaly, collision, and alert APIs.
7. Run the backend test suite and smoke test.
8. Start Next.js to view the frontend.
