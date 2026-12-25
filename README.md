# RAILGUARD 2.0 — Intelligent Railway Safety Monitoring, Risk Assessment & Predictive Maintenance System

RAILGUARD 2.0 is a full-stack railway operations command centre that combines a **React 19 + Vite + Tailwind CSS** dashboard, a **Java Spring Boot** backend with persistent **H2** (and configurable **MySQL**) storage and **JWT** authentication, and a **Python FastAPI + Scikit-learn Isolation Forest** anomaly detection microservice.

> **Simulation & Demonstration Notice:** All sensor telemetry, health scores, risk thresholds (`0–<30` Low, `30–<60` Medium, `60–<80` High, `80–100` Critical), ML anomaly scores, and predictive maintenance rankings are software-simulated for academic and demonstration purposes. RAILGUARD 2.0 does not interface with physical IoT hardware or control real trains, signals, or railway equipment.

---

## System Architecture

```
┌───────────────────────────┐      HTTP /api/* (JWT)      ┌──────────────────────────────────┐
│   React 19 + Vite UI      │ ──────────────────────────▶ │   Spring Boot 3.4.3 Backend      │
│   Tailwind + Recharts     │                             │   Java 21 · Spring Security/JPA  │
│   http://localhost:5173   │ ◀────────────────────────── │   http://localhost:8081          │
└───────────────────────────┘                             └──────────┬─────────────┬─────────┘
                                                                     │             │
                                            HTTP /predict (1.8s)     │             │ JPA / JDBC
                                                                     ▼             ▼
                                                        ┌──────────────────┐  ┌──────────────────┐
                                                        │ Python FastAPI   │  │ H2 Persistent DB │
                                                        │ Isolation Forest │  │ (or MySQL)       │
                                                        │ :8001            │  │ ./data/railguard │
                                                        └──────────────────┘  └──────────────────┘
```

- **Graceful ML Fallback:** If the FastAPI ML service (`:8001`) is unavailable, the Spring Boot backend automatically falls back to its deterministic rule-based anomaly estimator and displays `UNAVAILABLE_FALLBACK_ACTIVE` in the UI.

---

## Key Features (All 12 Modules)

1. **Main Command Dashboard:** Live KPIs, sensor trend lines, risk distribution donut, category health chart, alert severity chart, schematic network map, activity timeline, and priority watchlist.
2. **Railway Network & Asset Management:** 5 corridors and 18 seeded assets across Tracks, Stations, Bridges, Tunnels, Signals, Level Crossings, and Trains; interactive SVG map, full CRUD, filtering, and detailed asset inspection.
3. **Live Sensor Monitoring:** Backend-persisted simulated telemetry every 3–5 seconds (Track Temperature, Vibration, Alignment Deviation, Track Condition, Obstruction, Signal Integrity, Rainfall, Humidity, Wind Speed, Infrastructure Stress) with pause/resume and configurable thresholds.
4. **Infrastructure Health Monitoring:** Explainable 0–100 health score (`EXCELLENT`, `GOOD`, `MODERATE`, `POOR`, `CRITICAL`), calculation breakdown, deterioration deltas, and inspection logging.
5. **Intelligent Risk Assessment:** Multi-factor normalized 0–100 risk engine with configurable weights, 7-factor heatmap matrix, risk history, contributing reasons, and recommended actions.
6. **AI & ML Anomaly Detection:** Isolation Forest trained on synthetic railway telemetry (`ml-service/train_model.py`), Joblib model persistence, synthetic evaluation metrics, statistical z-score deviation analysis, live inference probe, and on-demand retraining.
7. **Alerts & Incident Management:** Automated threshold alerts with duplicate cooldown suppression, severity tiers, acknowledge/resolve, escalation to incidents, and full investigation workflow (`OPEN`, `UNDER_INVESTIGATION`, `IN_PROGRESS`, `RESOLVED`).
8. **Predictive Maintenance:** Prioritized inspection queue based on risk, health deficit, deterioration trend, and ML anomaly frequency, with 1-click conversion into maintenance tasks.
9. **Maintenance Management:** Kanban board and Table views, task CRUD, technician assignment, priorities/deadlines, interactive inspection checklists, notes, and completion records.
10. **Simulation Control Centre:** 9 interactive scenarios (*Normal Operations*, *Excessive Track Temperature*, *Abnormal Vibration*, *Track Condition Deterioration*, *Track Obstruction*, *Signal Malfunction*, *Heavy Rainfall & Adverse Weather*, *Bridge Infrastructure Stress*, *Multi-Hazard Combined Stress*) with section/asset targeting, intensity, and interval controls.
11. **Reports, Analytics & Audit Trail:** Executive readiness summaries, CSV & JSON exports, print briefing, and system audit logs.
12. **Authentication, RBAC & System Settings:** Stateless JWT authentication (`ADMIN`, `SAFETY_ENGINEER`, `TECHNICIAN`, `VIEWER`), user role management, simulation/ML configuration, and H2/MySQL status.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite, Tailwind CSS, Recharts, Lucide React, React Router, Axios |
| **Backend** | Java 21 LTS, Spring Boot 3.4.3, Spring Data JPA, Spring Security, JJWT, Maven |
| **ML Microservice** | Python 3.12, FastAPI, Uvicorn, NumPy, Pandas, Scikit-learn, Joblib |
| **Database** | H2 Database (persistent local file) + configurable MySQL profile (`application-mysql.properties`) |

---

## Installation & Execution

### Prerequisites
- **Java 21+** and **Maven 3.9+**
- **Node.js 20+ LTS** and **npm**
- **Python 3.11 / 3.12+** and **pip**

### 1. Train & Start the Python ML Microservice (`:8001`)
```bash
cd ml-service
pip install -r requirements.txt
python train_model.py
python -m uvicorn app:app --host 127.0.0.1 --port 8001
```

### 2. Start the Spring Boot Backend (`:8081`)
```bash
cd backend
mvn spring-boot:run
```
> To use MySQL instead of H2, configure `MYSQL_URL`, `MYSQL_USER`, and `MYSQL_PASSWORD` and run:
> `mvn spring-boot:run -Dspring-boot.run.profiles=mysql`

### 3. Start the React Frontend (`:5173`)
```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** in your browser.

### Demo Login Credentials
| Role | Email | Password |
| --- | --- | --- |
| **Admin** | `admin@railguard.io` | `Admin@123` |
| **Safety Engineer** | `engineer@railguard.io` | `Engineer@123` |
| **Technician** | `tech@railguard.io` | `Tech@123` |
| **Viewer** | `viewer@railguard.io` | `Viewer@123` |
