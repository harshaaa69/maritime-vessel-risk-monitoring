
# Maritime Vessel Route Anomaly and Collision Risk Monitoring System

An MCA major project for analysing historical Automatic Identification System (AIS) vessel-position records, detecting unusual vessel movement, evaluating potential vessel encounters, predicting short-term vessel trajectories, and presenting maritime analysis through the NAVA Maritime Intelligence web application.

The system uses Python, FastAPI, Isolation Forest, vessel-motion calculations, Next.js, and Leaflet.

## Important Scope

The current system analyses historical AIS observations and simulated vessel-proximity events.

It does not provide live vessel tracking, verified accident prediction, or operational navigation guidance.

Anomaly scores, movement deviations, collision-risk categories, and future-position estimates are analytical results generated from the available data and configured methods.

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Programming | Python 3.11, TypeScript |
| Backend | FastAPI, SQLAlchemy, SQLite |
| Data processing | Pandas, NumPy |
| Anomaly detection | scikit-learn Isolation Forest |
| Trajectory prediction | Constant-velocity geographic projection |
| Collision assessment | Relative motion, DCPA, TCPA |
| Frontend | Next.js 16, React 19, Tailwind CSS 4 |
| Mapping | Leaflet, React Leaflet |
| Model persistence | joblib |
| Testing | Pytest, FastAPI TestClient, ESLint, TypeScript |

## Main Features

### 1. AIS Data Processing

Processes historical vessel-position data, including vessel identifiers, timestamps, geographic coordinates, speed, course, and heading.

The preprocessing pipeline prepares data for trajectory analysis and downstream monitoring.

### 2. Feature Engineering

Calculates movement-related features including:

- Speed changes
- Course changes
- Absolute speed changes
- Time gaps
- Distance between observations
- Movement rates
- Heading and course differences
- Vessel trajectory information

### 3. Vessel Anomaly Detection

Uses Isolation Forest to identify observations with unusual movement patterns.

The anomaly model is unsupervised. Detected anomalies are not automatically confirmed navigation violations or accidents.

### 4. Collision Risk Assessment

Evaluates potential vessel encounters using available AIS observations and relative-motion calculations.

The system calculates Closest Point of Approach measurements and assigns screening risk categories when sufficient data is available.

Events with insufficient synchronized observations remain unclassified instead of being incorrectly labelled as low risk.

### 5. Maritime Alerts

Combines available anomaly-detection and collision-assessment results into an alert-oriented monitoring interface.

The alerts represent historical analytical findings, not real-time maritime safety warnings.

### 6. Vessel Trajectory Prediction

Estimates future vessel positions using the latest available observed position, speed, and course.

The implemented baseline uses a constant-velocity geographic projection.

Supported forecast examples include:

- 5-minute position estimate
- 10-minute position estimate
- 15-minute position estimate

The prediction assumes the vessel maintains its observed speed and course. Actual movement may differ.

### 7. Vessel Behaviour Analysis

Analyses observed vessel movement for:

- Prolonged low-speed stopping sequences
- Significant changes relative to recent movement direction
- Cross-track distance from the recent movement baseline

Movement deviations are measured against recent observed movement, not an independently verified planned route.

The stopping detector uses a strict speed threshold and minimum observed duration. A zero-event result does not prove that vessels never stopped.

### 8. NAVA Maritime Intelligence Website

The web application provides:

- Maritime monitoring overview
- Interactive geographic map
- Historical vessel-position markers
- Searchable vessel directory
- Vessel-specific recorded trajectories
- Predicted vessel routes
- Behaviour-analysis summaries
- Vessel-specific deviation information
- Anomaly and collision-risk summaries
- Maritime alert information

The map displays historical AIS data and calculated forecasts. It does not ingest a live AIS stream.

## Project Structure

```text
maritime-vessel-risk-monitoring/
├── backend/
│   ├── main.py
│   ├── config.py
│   ├── database.py
│   ├── routes/
│   │   ├── alerts.py
│   │   ├── analytics.py
│   │   ├── anomalies.py
│   │   ├── behavior.py
│   │   ├── collisions.py
│   │   ├── datasets.py
│   │   ├── health.py
│   │   ├── monitoring.py
│   │   ├── predictions.py
│   │   └── vessels.py
│   └── services/
│       ├── ais_preprocessor.py
│       ├── alert_service.py
│       ├── anomaly_detector.py
│       ├── collision_results.py
│       ├── collision_risk.py
│       ├── feature_engineering.py
│       ├── monitoring_service.py
│       ├── trajectory_prediction.py
│       ├── trajectory_evaluation.py
│       └── vessel_behavior.py
├── data/
│   ├── raw/
│   └── processed/
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   └── lib/
│   ├── package.json
│   └── package-lock.json
├── scripts/
├── tests/
├── requirements.txt
├── README.md
└── .gitignore
```

The structure above highlights the main application files and folders rather than every file in the repository.

## Development Requirements

Install:

- Python 3.11
- Node.js and npm compatible with Next.js 16
- Git

The validated backend development environment uses Python 3.11.

The frontend package manifest uses Next.js 16.4.2 and React 19.3.0.

A working internet connection is needed to obtain dependencies and display the external basemap.

## Installation

### 1. Clone the Repository

```bash
git clone <YOUR_PRIVATE_REPOSITORY_URL>
cd maritime-vessel-risk-monitoring
```

Replace the placeholder with the actual private repository URL.

Repository access is required.

### 2. Create the Python Virtual Environment

#### macOS / Linux

```bash
python3.11 -m venv .venv
source .venv/bin/activate
```

#### Windows PowerShell

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
```

If PowerShell activation is restricted, use the virtual environment's Python executable directly or follow your institution's approved PowerShell configuration.

### 3. Install Backend Dependencies

From the repository root:

```bash
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python -m pip check
```

The dependency manifest was generated from the validated development environment.

A completely clean installation on Windows has not yet been verified.

### 4. Verify Dataset Availability

The project uses the following historical source datasets:

```text
data/raw/vessel_positions.csv
data/raw/simulated_vessel_proximity_events.csv
```

The original input datasets must be provided when reproducing preprocessing and training from source.

The current repository audit confirmed that these processed AIS files are tracked:

```text
data/processed/processed_vessel_positions.csv
data/processed/feature_engineered_vessel_positions.csv
```

Other generated data, model artifacts, and collision or anomaly result files may require regeneration.

Do not assume that the presence of processed AIS records alone means all downstream saved results are available.

### 5. Run the Backend

From the repository root with the virtual environment active:

```bash
python -m uvicorn backend.main:app --reload
```

Backend API:

http://127.0.0.1:8000

Interactive API documentation:

http://127.0.0.1:8000/docs

OpenAPI specification:

http://127.0.0.1:8000/openapi.json

### 6. Run the Frontend

Open a separate terminal.

From the repository root:

```bash
cd frontend
npm ci
```

Create a `.env.local` file using the values in `.env.example`.

The expected local configuration is:

```dotenv
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

Start the frontend:

```bash
npm run dev
```

Open:

http://localhost:3000

The FastAPI backend must also be running for the monitoring, prediction, behaviour, anomaly, collision, and alert data to load.

### 7. Production Build Verification

From the `frontend` folder:

```bash
npm run lint
npx tsc --noEmit
npm run build
```

The project has successfully completed these checks in the existing macOS development environment.

## Data Processing and Model Generation

For reproducing the analytical pipeline from the original datasets, use the available backend processing routes.

### Preprocess Source Data

```bash
curl -X POST http://127.0.0.1:8000/datasets/preprocess
```

### Generate Movement Features

The anomaly-detection model depends on engineered movement features.

Inspect the available analytics endpoints at:

http://127.0.0.1:8000/docs

The feature-generation API invocation must be confirmed against the current backend implementation before treating the fresh-clone pipeline as fully verified.

### Train the Anomaly Model

```bash
curl -X POST http://127.0.0.1:8000/anomalies/train
```

### Process Collision Assessments

```bash
curl -X POST http://127.0.0.1:8000/collisions/process
```

### Inspect Collision Results

```bash
curl http://127.0.0.1:8000/collisions/summary
```

The collision summary reads previously generated results. It does not automatically regenerate them.

The precise end-to-end regeneration sequence must be tested in a clean environment before declaring the installation fully reproducible.

## Main API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/` | Backend status |
| GET | `/health` | Health check |
| GET | `/monitoring/summary` | Monitoring statistics |
| GET | `/monitoring/vessels` | Vessel positions |
| GET | `/monitoring/vessels/{vessel_id}/trajectory` | Recorded trajectory |
| GET | `/anomalies/summary` | Anomaly statistics |
| GET | `/collisions/summary` | Collision-risk summary |
| GET | `/alerts/summary` | Maritime alert summary |
| GET | `/predictions/vessels/{vessel_id}` | Future-position predictions |
| GET | `/behavior/summary` | Vessel behaviour statistics |
| GET | `/behavior/vessels/{vessel_id}` | Vessel-specific behaviour events |

Additional data-processing, model-training, collision-analysis, anomaly, and alert endpoints are documented through FastAPI's `/docs` interface.

## Validated Dataset Results

The following results were obtained from the project's current historical development dataset.

| Metric | Result |
| --- | ---: |
| Processed AIS records | 28,069 |
| Valid monitoring records | 28,047 |
| Unique vessels | 474 |
| Anomalous AIS observations | 1,401 |
| Vessels with anomalies | 370 |
| Source vessel-proximity events | 237 |
| Evaluated collision events | 115 |
| Insufficient-data collision events | 122 |
| High-risk assessed events | 104 |
| Medium-risk assessed events | 11 |
| Low-risk assessed events | 0 |
| Combined maritime alerts | 1,516 |
| Vessels affected by alerts | 421 |

These are dataset-specific analytical results, not universal model performance measures.

### Trajectory Prediction Evaluation

The constant-velocity prediction baseline was evaluated against available future AIS observations.

| Prediction horizon | Matched observations | Mean error | RMSE |
| --- | ---: | ---: | ---: |
| 5 minutes | 20,396 | 0.3311 km | 0.4073 km |
| 10 minutes | 19,875 | 0.4097 km | 0.5516 km |
| 15 minutes | 19,136 | 0.5551 km | 0.7940 km |

The evaluation uses available matched observations within the configured temporal tolerance.

Results should not be interpreted as guaranteed real-world forecasting accuracy.

### Vessel Behaviour Analysis Results

| Metric | Result |
| --- | ---: |
| Valid AIS observations | 28,047 |
| Vessels analysed | 474 |
| Recent-movement deviation events | 95 |
| Qualifying prolonged stopping events | 0 |

The stopping rule requires low-speed observations of no more than 0.5 knots, a minimum observed duration of 15 minutes, and consecutive reporting gaps no greater than 10 minutes.

The current dataset contains no observations at or below 0.5 knots. Consequently, the strict stopping rule detected no qualifying events.

Movement deviations use configurable bearing-change and cross-track-distance thresholds relative to recent observed movement.

They are not confirmed deviations from an authorised voyage plan.

## Testing

### Backend Tests

From the repository root with the virtual environment active:

```bash
python -m pytest -q
```

Most recently verified result:

```text
82 passed
```

### API Integration Checks

Ten primary API endpoints were tested through FastAPI's TestClient.

Validated modules:

- Health
- Monitoring summary
- Vessel positions
- Vessel trajectories
- Anomaly detection
- Collision assessment
- Maritime alerts
- Trajectory prediction
- Behaviour summary
- Vessel-specific behaviour

Most recently verified result:

```text
Passed: 10/10
All API integration checks passed.
```

### Frontend Checks

From the `frontend` folder:

```bash
npm run lint
npx tsc --noEmit
npm run build
```

All three checks passed in the existing development environment.

### Additional Diagnostics

The repository also includes diagnostic and smoke-testing scripts.

From the repository root:

```bash
python -m scripts.smoke_test_backend
```

Other diagnostic scripts can be executed using:

```bash
python -m scripts.<module_name>
```

These scripts may expect the original development dataset and previously generated model results.

## NAVA Map Usage

1. Start the FastAPI backend.
2. Start the Next.js frontend.
3. Open the vessel monitoring section.
4. Select a vessel from the directory or map.
5. Inspect its recorded position, speed, course, and trajectory.
6. Review the calculated 5, 10, and 15-minute route forecast.
7. Review available vessel-specific behaviour events.

Recorded routes and predicted routes use different visual styles to help distinguish observations from estimates.

The map depends on external Esri basemap services. Basemap availability is separate from the application's historical vessel dataset.

## Important Limitations

### Historical Data

The system uses historical AIS data. It does not continuously ingest live maritime traffic.

### Unsupervised Anomaly Detection

Isolation Forest identifies statistically unusual observations.

Without independent ground-truth labels, its output cannot be reported as verified fraud, accident, or navigation-violation detection accuracy.

### Collision Risk

Collision-risk calculations use available synchronized observations and relative-motion assumptions.

A high-risk classification indicates that configured screening conditions were met. It does not establish that a collision occurred.

### Trajectory Prediction

Future positions are estimated using constant speed and course.

Turns, acceleration, deceleration, environmental conditions, and navigation decisions can cause actual positions to differ.

### Behaviour Detection

Prolonged stopping requires sufficient consecutive low-speed observations.

Movement deviations are relative to recently observed movement rather than verified planned routes.

### Database and Deployment

SQLite supports local development.

Production deployment, authentication, access controls, secrets management, audit logging, and operational monitoring require additional work.

### Cross-Platform Compatibility

The application is structured to support macOS and Windows.

However, a clean Windows installation and complete clone-to-run test have not yet been confirmed.

Compatibility must be tested before it is presented as a verified result.

## Reproducibility Checklist

- Clone the private repository.
- Install Python 3.11.
- Create and activate a virtual environment.
- Install backend requirements.
- Install frontend dependencies using `npm ci`.
- Configure the frontend API URL.
- Confirm the required historical datasets.
- Regenerate missing model and assessment results.
- Start FastAPI and Next.js.
- Run backend and frontend checks.
- Test the monitoring, prediction, behaviour, anomaly, collision, and alert endpoints.

The repository is under Git version control. Generated virtual environments, local configuration files, model binaries, and development databases should not be committed.


## Academic Use

This project is intended for academic research, demonstration, and educational analysis of maritime movement data.

Its predictions and risk assessments should not be used as a substitute for certified marine navigation or collision-avoidance systems.
