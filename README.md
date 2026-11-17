
# NAVA Maritime Intelligence

NAVA is a web-based maritime intelligence platform for analysing historical Automatic Identification System (AIS) vessel data.

It combines vessel movement monitoring, behaviour analysis, anomaly detection, trajectory prediction, collision-risk assessment, and interactive maritime visualisation within a unified analytics workspace.

Users can upload their own AIS datasets, perform vessel-level analysis, identify unusual movement patterns, assess potential encounters, inspect results on interactive maps, and generate reports.

The application consists of a Next.js frontend, a FastAPI backend, Python-based analytical services, and a SQLite database.

> NAVA processes historical AIS data. Predictions, alerts, anomalies, and collision-risk classifications are analytical estimates, not live navigation instructions or verified maritime incidents.

---

## 1. Key Features

### AIS Dataset Management

- Upload AIS datasets in CSV format.
- Validate uploaded records.
- Manage multiple datasets.
- Select datasets for analysis.
- Review dataset information.
- Reuse saved analysis results.

### Vessel Monitoring

- Visualise vessel positions.
- Inspect vessel movement information.
- Display historical trajectories.
- Examine individual vessel records.
- Explore maritime activity through interactive maps.

### Vessel Behaviour Analysis

- Identify movement deviations.
- Detect prolonged stopping events.
- Analyse changes in vessel movement.
- Review behaviour-related findings.

### Anomaly Detection

- Detect unusual vessel observations using Isolation Forest.
- Process AIS movement features.
- Generate anomaly scores.
- Identify potentially abnormal movement patterns.
- View detected anomalies in the workspace.

### Trajectory Prediction

- Analyse historical vessel movement.
- Estimate future vessel positions.
- Generate 5-minute, 10-minute, and 15-minute forecasts.
- Visualise historical and predicted trajectories.

### Collision-Risk Assessment

- Analyse potential vessel encounters.
- Calculate relative vessel movement.
- Estimate closest point of approach (CPA/DCPA).
- Estimate time to closest point of approach (TCPA).
- Classify potential encounters into risk categories.

### Maritime Risk Map

- Display available maritime risk information.
- Inspect vessel locations.
- Visualise risk-related findings.
- Explore maritime activity geographically.

### Alert Centre

- Review generated maritime alerts.
- Inspect behaviour-related alerts.
- Examine anomaly findings.
- Review collision-risk alerts.

### Reports

- View saved analysis summaries.
- Export supported results in CSV format.
- Export supported results in JSON format.
- Print reports or save them as PDF through the browser.

---

## 2. Technology Stack

| Component | Technology |
|---|---|
| Frontend Framework | Next.js 16 |
| User Interface | React 19 |
| Programming Language | TypeScript |
| Styling | Tailwind CSS, CSS |
| Interactive Maps | Leaflet |
| Backend Framework | FastAPI |
| Backend Language | Python 3.11 |
| API Server | Uvicorn |
| Database | SQLite |
| ORM | SQLAlchemy |
| Data Processing | Pandas, NumPy |
| Machine Learning | Scikit-learn |
| Anomaly Detection | Isolation Forest |
| Numerical Processing | SciPy |
| Model Serialization | Joblib |
| Backend Testing | Pytest |
| API Testing | HTTPX |
| Version Control | Git and GitHub |

NAVA does not require a dedicated GPU or a locally installed large language model for its implemented analytical workflow.

---

## 3. Project Structure

The following structure includes the confirmed frontend files and known backend modules.

The actual backend may contain additional source and test files. Generated files, temporary folders, and local datasets are excluded.

```text
maritime-vessel-risk-monitoring/
│
├── .gitignore
├── README.md
├── requirements.txt
│
├── backend/
│   │
│   ├── config.py
│   ├── database.py
│   ├── main.py
│   ├── models.py
│   ├── schemas.py
│   │
│   ├── routes/
│   │   ├── alerts.py
│   │   ├── behavior.py
│   │   ├── collisions.py
│   │   └── ...
│   │
│   └── services/
│       ├── ais_preprocessor.py
│       ├── alert_service.py
│       ├── anomaly_detector.py
│       ├── collision_results.py
│       ├── collision_risk.py
│       ├── feature_engineering.py
│       ├── monitoring_service.py
│       ├── trajectory_prediction.py
│       ├── vessel_behavior.py
│       ├── workspace_analysis.py
│       ├── workspace_anomaly.py
│       ├── workspace_collision.py
│       ├── workspace_dataset.py
│       └── workspace_prediction.py
│
├── frontend/
│   │
│   ├── .gitignore
│   ├── README.md
│   ├── eslint.config.mjs
│   ├── next.config.ts
│   ├── package.json
│   ├── package-lock.json
│   ├── tsconfig.json
│   │
│   └── src/
│       │
│       ├── app/
│       │   ├── globals.css
│       │   ├── layout.tsx
│       │   ├── nava-responsive.css
│       │   ├── page.tsx
│       │   │
│       │   └── workspace/
│       │       ├── layout.tsx
│       │       ├── page.tsx
│       │       │
│       │       ├── alerts/
│       │       │   └── page.tsx
│       │       │
│       │       ├── anomalies/
│       │       │   └── page.tsx
│       │       │
│       │       ├── collisions/
│       │       │   └── page.tsx
│       │       │
│       │       ├── modules/
│       │       │   └── page.tsx
│       │       │
│       │       ├── reports/
│       │       │   └── page.tsx
│       │       │
│       │       ├── risk-map/
│       │       │   ├── RiskMap.tsx
│       │       │   └── page.tsx
│       │       │
│       │       └── trajectory/
│       │           ├── TrajectoryMap.tsx
│       │           └── page.tsx
│       │
│       ├── components/
│       │   ├── AnomalyOverview.tsx
│       │   ├── CollisionOverview.tsx
│       │   ├── Footer.tsx
│       │   ├── Header.tsx
│       │   ├── Hero.tsx
│       │   ├── MaritimeAlerts.tsx
│       │   ├── MaritimeExperience.tsx
│       │   ├── MaritimeMap.css
│       │   ├── MaritimeMap.tsx
│       │   ├── MaritimeMapLoader.tsx
│       │   ├── MonitoringOverview.tsx
│       │   ├── TechnologySection.tsx
│       │   │
│       │   └── workspace/
│       │       └── WorkspaceDatasetProvider.tsx
│       │
│       └── lib/
│           └── api.ts
│
├── scripts/
│   ├── check_environment.py
│   └── verify_nava_workspace.py
│
├── tests/
│   └── ...
│
├── data/
│   └── workspaces/
│
├── models/
│
└── .venv/
```

### Directory Responsibilities

| Directory | Purpose |
|---|---|
| `backend/` | FastAPI application and backend configuration |
| `backend/routes/` | API endpoints |
| `backend/services/` | AIS processing and analytical logic |
| `frontend/` | Next.js application |
| `frontend/src/app/` | Homepage and application routes |
| `frontend/src/components/` | Reusable interface components |
| `frontend/src/lib/` | API integration |
| `scripts/` | Project verification utilities |
| `tests/` | Automated backend tests |
| `data/` | Local input and generated data |
| `models/` | Generated machine-learning artifacts |
| `.venv/` | Local Python virtual environment |

The `data/`, `models/`, and `.venv/` directories may contain local files that are not committed to GitHub.

The `frontend/public/` folder is optional. If no static assets reference it, Next.js can run without it.

---

## 4. System Requirements

### Supported Operating Systems

- macOS
- Windows 10 or Windows 11, 64-bit

### Required Software

| Software | Requirement |
|---|---|
| Python | Python 3.11 |
| Node.js | Version 20.9.0 or newer |
| npm | Installed with Node.js |
| Git | Required for cloning the repository |
| Browser | Chrome, Edge, Firefox, or Safari |

### Recommended Development Environment

- Visual Studio Code
- Python extension for VS Code
- Git
- A stable internet connection

Internet connectivity is required for installing dependencies and loading externally hosted map tiles.

### Development Environment Used

NAVA has been developed and verified in the following environment:

- macOS on Apple Silicon
- Python 3.11.16
- Node.js 24.14.1
- npm 11.11.0
- FFmpeg 9.0.1

The macOS development environment has passed the reported backend verification checks.

A complete fresh installation on Windows remains to be independently tested.

---

## 5. Required Software Downloads

Install the required software before setting up NAVA.

### Python

https://www.python.org/downloads/

Install Python 3.11.

### Node.js

https://nodejs.org/

Install a compatible version of Node.js.

### Git

https://git-scm.com/downloads

### Visual Studio Code

https://code.visualstudio.com/

### FFmpeg

https://ffmpeg.org/download.html

FFmpeg is included in the project's environment verification checks.

---

# 6. Installation on macOS

Open Terminal.

## Step 1. Verify Installed Software

```bash
python3.11 --version
node --version
npm --version
git --version
```

Ensure the commands return valid version numbers.

## Step 2. Clone the Repository

```bash
git clone https://github.com/harshaaa69/maritime-vessel-risk-monitoring.git
```

Navigate to the project directory:

```bash
cd maritime-vessel-risk-monitoring
```

The repository is private, so GitHub authentication and repository access are required.

If you already have the project locally, open the existing project directory instead.

## Step 3. Create a Python Virtual Environment

Run this command from the project root:

```bash
python3.11 -m venv .venv
```

Activate the environment:

```bash
source .venv/bin/activate
```

After activation, the terminal should display `(.venv)`.

## Step 4. Upgrade pip

```bash
python -m pip install --upgrade pip
```

## Step 5. Install Python Dependencies

```bash
python -m pip install -r requirements.txt
```

Verify the installation:

```bash
python -m pip check
```

Expected result:

```text
No broken requirements found.
```

## Step 6. Install Frontend Dependencies

Navigate to the frontend directory:

```bash
cd frontend
```

Install packages:

```bash
npm ci
```

Return to the project root:

```bash
cd ..
```

The installation is complete.

---

# 7. Installation on Windows

The following instructions use Windows PowerShell.

## Step 1. Install Required Software

Install:

- Python 3.11
- Node.js
- Git
- Visual Studio Code

During Python installation, ensure the Python launcher is available.

Restart PowerShell after installation if the commands are not recognized.

## Step 2. Verify Software Versions

Open PowerShell:

```powershell
py -3.11 --version
node --version
npm --version
git --version
```

## Step 3. Clone the Repository

```powershell
git clone https://github.com/harshaaa69/maritime-vessel-risk-monitoring.git
```

Open the project folder:

```powershell
cd maritime-vessel-risk-monitoring
```

GitHub authentication is required for private repository access.

## Step 4. Create the Python Virtual Environment

```powershell
py -3.11 -m venv .venv
```

Activate the environment:

```powershell
.\.venv\Scripts\Activate.ps1
```

### If PowerShell Blocks Activation

Instead of changing machine-wide PowerShell security settings, use the virtual environment's Python executable directly:

```powershell
.\.venv\Scripts\python.exe -m pip install --upgrade pip
```

Install the dependencies:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

Verify:

```powershell
.\.venv\Scripts\python.exe -m pip check
```

This method works without activating the environment.

## Step 5. Install Backend Dependencies

If the environment is activated:

```powershell
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python -m pip check
```

## Step 6. Install Frontend Dependencies

```powershell
cd frontend
npm ci
cd ..
```

The Windows setup is now ready for startup and functional verification.

---

# 8. Running NAVA

NAVA requires two terminals:

1. Backend server
2. Frontend development server

Both must be running for the complete application to function.

## 8.1 Start the Backend on macOS

Open Terminal 1.

Navigate to the project root.

Activate the Python environment:

```bash
source .venv/bin/activate
```

Start FastAPI:

```bash
python -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

The backend runs at:

http://127.0.0.1:8000

Interactive API documentation:

http://127.0.0.1:8000/docs

OpenAPI specification:

http://127.0.0.1:8000/openapi.json

Keep this terminal open.

## 8.2 Start the Backend on Windows

Open PowerShell.

Navigate to the project root.

Activate the environment:

```powershell
.\.venv\Scripts\Activate.ps1
```

Start the backend:

```powershell
python -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

If activation is blocked:

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

Keep PowerShell open.

## 8.3 Start the Frontend on macOS or Windows

Open a second terminal.

Navigate to the project root and run:

```bash
cd frontend
npm run dev
```

The frontend normally runs at:

http://localhost:3000

Open this address in your browser.

If port 3000 is occupied, Next.js may select another port. Use the address displayed in the terminal.

## 8.4 Stop the Application

Press:

```text
Ctrl + C
```

in both terminals.

To deactivate the Python virtual environment:

```bash
deactivate
```

---

# 9. Application Pages

NAVA includes a public-facing platform homepage and a connected analytics workspace.

| Route | Description |
|---|---|
| `/` | Platform homepage |
| `/workspace` | AIS upload and behaviour analysis |
| `/workspace/modules` | Analytics workspace module selection |
| `/workspace/trajectory` | Vessel trajectory analysis |
| `/workspace/anomalies` | Anomaly detection |
| `/workspace/collisions` | Collision-risk assessment |
| `/workspace/risk-map` | Maritime Risk Map |
| `/workspace/alerts` | Unified Alert Centre |
| `/workspace/reports` | Reports and exports |

### Example URLs

Homepage:

http://localhost:3000

Analytics Workspace:

http://localhost:3000/workspace/modules

Trajectory Analysis:

http://localhost:3000/workspace/trajectory

Anomaly Detection:

http://localhost:3000/workspace/anomalies

Collision Assessment:

http://localhost:3000/workspace/collisions

Maritime Risk Map:

http://localhost:3000/workspace/risk-map

Alerts:

http://localhost:3000/workspace/alerts

Reports:

http://localhost:3000/workspace/reports

---

# 10. AIS Dataset Upload

NAVA supports uploading user-provided AIS CSV files.

Users are not restricted to the sample dataset used during development.

## Upload Procedure

1. Start the backend and frontend.
2. Open the Analytics Workspace.
3. Navigate to the dataset upload section.
4. Select an AIS CSV file.
5. Upload the file.
6. Review validation results.
7. Select the validated dataset.
8. Run the required analysis modules.

The current workspace upload limit is 20 MB per CSV file.

## Required AIS Information

The dataset must provide sufficient vessel identification, temporal, geographic, and movement information.

| Data Field | Purpose |
|---|---|
| Vessel ID or MMSI | Identifies individual vessels |
| Timestamp | Identifies observation time |
| Latitude | Geographic latitude |
| Longitude | Geographic longitude |
| Speed over Ground | Vessel speed |
| Course over Ground | Vessel movement direction |
| Heading | Additional vessel orientation data, if available |

The backend preprocessing layer supports common AIS field-name variations.

However, not every CSV format is automatically compatible. Accepted fields and formats are determined by the implemented validation logic.

## Dataset Quality Recommendations

- Use consistent timestamps.
- Ensure coordinates are valid.
- Avoid invalid or malformed records.
- Use consistent movement units.
- Include multiple observations for each vessel.
- Prefer datasets containing continuous vessel movement history.
- Use sufficient temporal overlap between vessels for encounter analysis.

An uploaded dataset may pass validation but still lack enough observations for a particular analysis.

## Multiple Datasets

The workspace supports multiple uploaded datasets.

Users can select a dataset from the dataset library and run analyses for the selected dataset.

Generated findings depend on the selected dataset.

## Local Dataset Storage

Uploaded data and generated workspace files are stored locally by the backend.

Local workspace data may be excluded from GitHub using `.gitignore`.

When installing NAVA on another computer, upload an appropriate AIS CSV file to create a new local workspace.

---

# 11. Vessel Behaviour Analysis

The behaviour analysis module examines vessel movement records for potential behavioural deviations.

Its functions include:

- Reviewing vessel movement patterns.
- Identifying deviations.
- Detecting prolonged stops.
- Generating behaviour summaries.
- Saving analysis findings.

Results depend on vessel history, available timestamps, movement conditions, and configured detection rules.

A deviation does not automatically indicate unsafe or unlawful vessel behaviour.

---

# 12. Trajectory Prediction

The trajectory prediction module estimates future vessel positions from historical AIS observations.

## Prediction Horizons

- 5 minutes
- 10 minutes
- 15 minutes

The current approach uses constant-velocity movement assumptions.

## Analysis Workflow

1. Load historical vessel observations.
2. Identify the selected vessel.
3. Examine recent movement information.
4. Estimate near-future positions.
5. Visualise the predicted trajectory.

## Limitations

Predictions assume recent vessel motion remains representative.

They do not fully account for:

- Sudden course changes
- Unexpected manoeuvres
- Weather effects
- Ocean currents
- Navigation restrictions
- Changes in vessel speed

Predicted positions should therefore be treated as estimates.

---

# 13. Anomaly Detection

NAVA uses Isolation Forest to detect unusual patterns in AIS vessel observations.

## Processing Workflow

1. Load the selected dataset.
2. Process AIS features.
3. Apply preprocessing.
4. Run anomaly detection.
5. Generate anomaly scores.
6. Identify unusual observations.
7. Display and save findings.

## Model

Isolation Forest is an unsupervised machine-learning algorithm.

It identifies observations that differ from the majority of the analysed data.

## Interpretation

An anomaly does not automatically indicate:

- Illegal maritime activity
- Fraud
- A collision
- An operational failure
- An actual safety incident

Anomaly detection identifies records requiring further investigation.

---

# 14. Collision-Risk Assessment

NAVA evaluates possible vessel encounters using AIS movement information.

## Main Calculations

### Closest Point of Approach (CPA)

CPA represents the estimated closest separation between vessels under the assumed relative motion.

### Distance at Closest Point of Approach (DCPA)

DCPA estimates the separation distance at the closest point of approach.

### Time to Closest Point of Approach (TCPA)

TCPA estimates the time until the vessels reach the calculated closest separation.

## Risk Categories

The system assigns potential encounters to application-defined categories:

- High
- Medium
- Low

These are analytical screening categories.

They do not represent verified collisions.

## Collision Screening

The implemented workflow includes:

- Vessel proximity checks
- Temporal compatibility checks
- Relative motion assessment
- CPA/DCPA calculations
- TCPA calculations
- Encounter classification

Collision analysis requires sufficiently suitable vessel observations.

---

# 15. Interactive Maritime Maps

NAVA includes interactive maritime map visualisations.

## Map Capabilities

- Vessel position markers
- Vessel selection
- Historical trajectories
- Predicted movement
- Vessel information panels
- Available maritime risk information

The platform uses Leaflet for map visualisation.

Map tiles are retrieved from an externally hosted map provider, so internet connectivity may be needed.

The homepage Maritime Explorer and Analytics Workspace are separate interfaces within the same application.

---

# 16. Unified Alert Centre

The Alert Centre displays generated risk-related findings from available analyses.

Depending on the selected dataset and completed analytical operations, alerts may include:

- Behaviour-related findings
- Anomalous observations
- Collision-risk findings

The availability of alerts depends on the underlying analysis results.

NAVA is not a live maritime emergency alerting system.

---

# 17. Reports and Data Export

NAVA supports reporting from completed analyses.

## Available Export Formats

### CSV

Export supported result records in CSV format.

### JSON

Export supported structured analysis results.

### PDF

Use the browser's Print or Save as PDF function to produce printable reports.

## Reporting Notes

Some result views limit the number of detailed records displayed or exported.

A limit on displayed results does not necessarily mean the backend processed only those records.

Reports should clearly distinguish model-generated results from verified maritime incidents.

---

# 18. Backend API

The backend is developed using FastAPI.

## Local API Address

```text
http://127.0.0.1:8000
```

## Swagger UI

```text
http://127.0.0.1:8000/docs
```

## OpenAPI Specification

```text
http://127.0.0.1:8000/openapi.json
```

Use Swagger UI to inspect the actual available API endpoints, parameters, request schemas, and responses.

The frontend communicates with the backend through the API integration implemented in:

```text
frontend/src/lib/api.ts
```

---

# 19. Database

NAVA uses SQLite for local database operations.

The backend database configuration is defined in:

```text
backend/database.py
```

SQLAlchemy is used for database interactions.

PostgreSQL is not required for the current implementation.

Local database files are excluded from version control.

Generated database and workspace contents should not be assumed to exist on a newly cloned installation.

---

# 20. Machine-Learning Components

The system includes Python-based analytical and machine-learning services.

## Main Components

| Component | Implementation |
|---|---|
| AIS preprocessing | Pandas and Python |
| Feature engineering | Python, Pandas, NumPy |
| Anomaly detection | Isolation Forest |
| Model processing | Scikit-learn |
| Model serialization | Joblib |
| Trajectory prediction | Constant-velocity estimation |
| Collision assessment | Relative motion and CPA/TCPA calculations |

The system does not require a dedicated GPU for its implemented analysis modules.

Results may vary depending on dataset quality and algorithm parameters.

---

# 21. Backend Testing

Run backend tests from the project root.

Activate the Python environment first.

## Run All Tests

```bash
python -m pytest -q
```

## Verify Dependencies

```bash
python -m pip check
```

## Run Workspace Verification

```bash
python -m scripts.verify_nava_workspace
```

The workspace verification script uses a specific locally saved development dataset.

It may not pass on a fresh installation until the expected dataset and saved results are available.

## Check the Development Environment

```bash
python scripts/check_environment.py
```

This checks the runtime environment, development tools, and expected project structure.

---

# 22. Frontend Testing

Navigate to the frontend directory:

```bash
cd frontend
```

## ESLint

```bash
npm run lint
```

## TypeScript Validation

```bash
npx tsc --noEmit
```

## Production Build

```bash
npm run build
```

## Dependency Audit

```bash
npm audit
```

Run these checks after frontend changes and before committing a stable milestone.

---

# 23. Latest Verified Development Results

The following results were recorded on 17 November 2026 in the existing macOS development environment.

## Backend Verification

| Verification | Result |
|---|---|
| Dependency consistency | Passed |
| Backend test suite | 124 tests passed |
| Workspace verification | Passed |
| Environment verification | Passed |
| Environment errors | 0 |
| Environment warnings | 0 |

## Dataset Verification

| Metric | Result |
|---|---|
| Valid AIS records | 28,069 |
| Unique vessels | 474 |
| Historical positions for tested vessel | 71 |
| Forecast horizons | 5, 10, 15 minutes |
| Behaviour deviations | 95 |
| Prolonged stopping events | 0 |
| Anomaly-scored observations | 28,047 |
| Detected anomalies | 1,402 |
| Evaluated encounter groups | 756 |
| High-risk encounters | 233 |
| Medium-risk encounters | 176 |
| Low-risk encounters | 347 |

These figures describe the development dataset and its analytical outputs.

They are not universal application statistics, supervised model accuracy measurements, or verified maritime incidents.

The revised dependency list was checked in the existing Python environment. Independent installation in a fresh environment remains to be verified.

The frontend build should also be rerun after subsequent frontend modifications.

---

# 24. Configuration

## Local URLs

Frontend:

```text
http://localhost:3000
```

Backend:

```text
http://127.0.0.1:8000
```

## Environment Variables

Local environment settings may be stored in:

```text
frontend/.env.local
```

This file is excluded from GitHub.

Before configuring any frontend environment variable, check the actual variable names used in:

```text
frontend/src/lib/api.ts
```

Do not place private credentials in browser-exposed environment variables.

## Python Dependencies

Python dependencies are listed in:

```text
requirements.txt
```

## Frontend Dependencies

Frontend dependencies are defined in:

```text
frontend/package.json
```

Exact npm package resolutions are recorded in:

```text
frontend/package-lock.json
```

Use `npm ci` for a clean installation.

---

# 25. Git and GitHub

The project uses Git for version control.

Repository:

https://github.com/harshaaa69/maritime-vessel-risk-monitoring

Primary branch:

```text
main
```

The repository is private. Access requires appropriate GitHub permissions.

## Check Repository Status

```bash
git status
```

## Check Current Branch

```bash
git branch
```

## Stage Changes

```bash
git add .
```

Before committing, inspect the staged files:

```bash
git diff --cached --check
git diff --cached --stat
git status
```

Ensure local environment files, private datasets, database files, and generated artifacts are not staged.

## Commit Changes

```bash
git commit -m "Update NAVA maritime intelligence platform"
```

## Push Changes

```bash
git push origin main
```

## Pull Latest Changes

```bash
git pull origin main
```

Review local changes before pulling to avoid overwriting uncommitted work.

---

# 26. Files Excluded from Git

The `.gitignore` configuration prevents unnecessary or sensitive files from being committed.

Examples include:

```text
.venv/
node_modules/
.next/
__pycache__/
.pytest_cache/
.env
.env.local
*.pyc
*.db
*.sqlite
*.sqlite3
*.tsbuildinfo
*.bak
data/workspaces/
```

Generated models and temporary files may also be ignored.

Do not commit:

- Private credentials
- Local environment files
- Virtual environments
- Installed dependency folders
- Generated databases
- Temporary files
- Unapproved private AIS datasets
- Generated model artifacts

Required application source code, dependency declarations, and configuration templates should remain version-controlled.

---

# 27. Troubleshooting

## Python Command Not Found

Confirm Python 3.11 is installed.

macOS:

```bash
python3.11 --version
```

Windows:

```powershell
py -3.11 --version
```

## Virtual Environment Not Activated

macOS:

```bash
source .venv/bin/activate
```

Windows:

```powershell
.\.venv\Scripts\Activate.ps1
```

If Windows activation is restricted, use the virtual environment's Python executable directly.

## Python Module Not Found

Ensure dependencies have been installed:

```bash
python -m pip install -r requirements.txt
```

Check dependency consistency:

```bash
python -m pip check
```

## Backend Import Errors

Run backend commands from the repository root.

Correct:

```bash
python -m uvicorn backend.main:app --reload
```

Avoid launching backend modules from arbitrary subdirectories.

## Backend Does Not Start

Confirm:

1. Python environment is active.
2. Dependencies are installed.
3. Port 8000 is available.
4. Commands are executed from the project root.

Check the terminal error for the actual cause.

## Frontend Does Not Start

Navigate to:

```bash
cd frontend
```

Install dependencies:

```bash
npm ci
```

Start the server:

```bash
npm run dev
```

Check the installed Node.js version if startup fails.

## Frontend Cannot Reach Backend

Verify the backend is running:

```text
http://127.0.0.1:8000/docs
```

Check the frontend API configuration and browser developer console.

## Next.js Root Layout Error

If Next.js reports missing HTML or body elements, check:

```text
frontend/src/app/layout.tsx
```

The root layout must contain:

```tsx
<html lang="en">
  <body>{children}</body>
</html>
```

Do not add another HTML or body element inside nested workspace layouts.

If the root layout is correct but a stale development build persists, restart Next.js after removing its generated cache.

macOS:

```bash
cd frontend
rm -rf .next
npm run dev
```

Windows PowerShell:

```powershell
cd frontend
Remove-Item -Recurse -Force .next -ErrorAction SilentlyContinue
npm run dev
```

## Maritime Map Does Not Load

Check:

- Internet connectivity
- Map tile availability
- Browser console errors
- Backend connectivity
- Selected dataset
- Available vessel records

An empty map does not necessarily indicate a rendering failure.

## CSV Upload Fails

Verify that:

- The file is a valid CSV.
- The file satisfies the upload limit.
- Required AIS fields are present.
- Latitude and longitude values are valid.
- Timestamps are interpretable.
- The backend server is running.

## Analysis Produces No Results

Check whether the selected dataset contains sufficient observations for the requested analysis.

For example, collision-risk assessment requires compatible vessel observations within the relevant screening conditions.

## Port Already in Use

Stop the process occupying the required port or use an available port.

If the backend port changes, update the frontend API configuration accordingly.

## Windows Dependency Installation Errors

Use a supported 64-bit Python 3.11 installation.

Create a new virtual environment and install packages from the project's requirements file.

If a package installation fails, inspect the first error before changing dependency versions.

---

# 28. Cross-Platform Compatibility

NAVA is designed to support local development on macOS and Windows.

## macOS

The current Apple Silicon development environment has passed the recorded backend and workspace verification checks.

## Windows

The Windows installation and startup commands are documented.

However, a complete clean-install and end-to-end test on Windows is still pending.

## Cross-Platform Requirements

For portability:

- Use the documented Python version.
- Install dependencies from `requirements.txt`.
- Install frontend packages using `npm ci`.
- Avoid machine-specific absolute paths.
- Keep datasets outside source code.
- Preserve the expected project folder structure.
- Verify backend and frontend startup independently.
- Test dataset upload and analytical modules on the target machine.

---

# 29. Fresh Installation Verification

After cloning NAVA on another computer, complete the following checks.

## Backend

```bash
python -m pip check
python -m pytest -q
```

## Environment

```bash
python scripts/check_environment.py
```

## Frontend

```bash
cd frontend
npm run lint
npx tsc --noEmit
npm run build
```

## Functional Verification

Start the backend and frontend.

Confirm that:

1. The homepage loads.
2. The Analytics Workspace opens.
3. A compatible AIS CSV can be uploaded.
4. Dataset validation completes.
5. The uploaded dataset can be selected.
6. Vessel behaviour analysis runs.
7. Trajectory prediction produces results.
8. Anomaly detection runs.
9. Collision-risk assessment runs.
10. The Maritime Risk Map loads.
11. Alerts are displayed when findings are available.
12. CSV and JSON exports work where supported.
13. Reports can be printed or saved as PDF.

The application should be considered verified on the target computer only after the required checks pass.

---

# 30. Development and Deployment Notes

The documented startup process uses local development servers.

For the backend:

```bash
python -m uvicorn backend.main:app --reload
```

For the frontend:

```bash
npm run dev
```

These commands are intended for local development.

Deployment on a public server requires separate consideration of:

- Authentication
- Access control
- API security
- CORS
- HTTPS
- Database and workspace storage
- Environment variables
- Logging
- Error handling
- Backup and recovery
- File upload security
- Deployment configuration

Do not assume the local development configuration is ready for public production deployment.

---

# 31. Important Limitations

NAVA currently operates on historical AIS data.

Its analytical methods have several important limitations.

### Data Dependency

Results depend on the quality, completeness, and frequency of uploaded AIS observations.

### Prediction Uncertainty

Short-term trajectory forecasts rely on simplified movement assumptions.

### Anomaly Interpretation

Anomaly detection identifies unusual observations but does not prove wrongdoing or danger.

### Collision Assessment

Collision-risk classifications represent potential encounters under model assumptions, not recorded collisions.

### Operational Use

NAVA is not a certified vessel traffic management system or navigation safety system.

Its results should be used for analytical review and investigation.

---

# 32. Recommended Development Workflow

For future updates:

1. Review the current application behaviour.
2. Make the required source-code changes.
3. Run relevant backend tests.
4. Run frontend validation checks.
5. Verify affected application modules.
6. Review changed files.
7. Commit the verified changes.
8. Push the changes to GitHub.

Maintain consistent dependency versions and update documentation when application behaviour changes.

---

# 33. Project Status

NAVA currently includes the implemented modules for:

- AIS dataset upload and validation
- Multiple dataset management
- Vessel monitoring
- Vessel behaviour analysis
- Anomaly detection
- Trajectory prediction
- Collision-risk assessment
- Interactive maritime maps
- Alert management
- Reports and exports

The backend test suite and workspace verification have passed in the existing macOS development environment.

Final cross-platform validation, especially on a fresh Windows installation, remains part of release verification.

---

## NAVA Maritime Intelligence

**Historical AIS Data Analysis | Vessel Movement Monitoring | Maritime Risk Assessment**