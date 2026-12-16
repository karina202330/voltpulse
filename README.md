# VoltPulse IoT — Smart Energy Monitoring System

A modern, responsive, dark-themed IoT energy analytics dashboard built with **React**, **Vite**, **Tailwind CSS**, **Recharts**, and **Supabase**.

Engineered for real-time telemetry from an **ESP32** microcontroller coupled with a **PZEM-004T-100A V4.0** digital AC energy meter uploading readings every 10 seconds.

---

## 🚀 Key Features

- **⚡ Real-Time Telemetry & Gauges**:
  - Mains Voltage ($V$), AC Current ($A$), Active Power ($W$), Cumulative Energy ($kWh$), and Accrued Electricity Cost ($₹$).
  - Auto-refresh cycle with a synchronized 10-second countdown ticker and Supabase Realtime channel event listener.
- **📈 Historical Analytics Charts**:
  - Active Power ($W$) and Mains Voltage ($V$) interactive time-series charts powered by Recharts.
  - Multi-range filtering: *15 Minutes, 1 Hour, 6 Hours, 24 Hours, 7 Days, All Records*, and *Custom DateTime Range Picker*.
  - Reference envelopes displaying standard 230V nominal line, 200V under-voltage, and 250V over-voltage thresholds.
- **📋 Searchable & Filterable Readings History**:
  - Tabulated log of `public.energy_readings` with timestamp conversion, voltage/load alerts, sorting, pagination, and instant **CSV Export**.
- **💰 Provisional Electricity Bill Estimator**:
  - Configurable per-unit tariff rate (₹/kWh) with standard state DISCOM presets (Subsidized ₹4.5, Standard ₹7.5, Commercial ₹10.5).
  - Progressive slab tier modeling (0-100 units, 101-300 units, >300 units) and fixed sanction load calculation.
  - Transparently marked with **PROVISIONAL ESTIMATE** disclaimers.
- **🛡️ Anomaly Detection Engine**:
  - Evaluates rolling-average windows to detect brownouts (<200V), over-voltage surges (>250V), and sudden load spikes with engineering recommendations.
- **🔮 Energy Forecasting Module**:
  - Ordinary Least Squares (OLS) linear regression model estimating projected consumption over 1-Hour, 24-Hours, and 30-Day horizons with $R^2$ confidence scoring.
  - Graceful handling of insufficient data states.
- **🔬 Hardware Schematics & Diagnostics**:
  - Detailed pinout documentation for ESP32 UART2 (GPIO 16/17) to PZEM-004T-100A Modbus-RTU interface.
- **🛠️ State Resilience**:
  - Loading, empty table, error states, and **Stale Telemetry alerts** (when last reading > 30s).
  - Built-in hardware simulator mode toggle for offline demonstration before connecting live hardware.

---

## 🗄️ Database Architecture (Supabase)

### Table: `public.energy_readings`

| Column | Type | Description |
| :--- | :--- | :--- |
| `id` | `bigint` / `uuid` | Primary Key |
| `voltage` | `numeric` | RMS AC Voltage in Volts ($V$) |
| `current` | `numeric` | AC Current in Amperes ($A$) |
| `power` | `numeric` | Active Power in Watts ($W$) |
| `energy` | `numeric` | Cumulative Energy in Kilowatt-hours ($kWh$) |
| `created_at`| `timestamptz` | Reading ingestion timestamp |

---

## 🔒 Security Implications: Row Level Security (RLS)

> [!WARNING]
> **Understanding Public Read Policies (`anon` access):**
> If you create a policy like:
> ```sql
> CREATE POLICY "Allow public read"
> ON public.energy_readings
> FOR SELECT
> TO anon
> USING (true);
> ```
> **Security Risks:**
> 1. **Occupancy Inference**: Anyone who discovers your project URL and publishable key can read power spikes and infer when you are home, awake, or traveling.
> 2. **API Quota Drain**: An open public read endpoint can be targeted by scrapers, exhausting free-tier Supabase database compute.
>
> **Production Recommendation**:
> - Associate telemetry with an authenticated `user_id` and restrict reads using `USING (auth.uid() = user_id)`.
> - ESP32 firmware should write via an authenticated device JWT or secure serverless webhook rather than exposing arbitrary table access.

---

## 🛠️ Getting Started & Local Setup

### 1. Prerequisites
- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher

### 2. Installation
Open your terminal in the project directory:

```bash
cd smart-energy-dashboard
npm install
```

### 3. Environment Configuration
Create a `.env` file in the root directory (you can copy `.env.example`):

```bash
cp .env.example .env
```

Set your Supabase credentials:
```env
VITE_SUPABASE_URL=https://asbdfrecashesvbwdjcc.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_anon_publishable_key_here
```

*(Note: You can also enter or test your Supabase Publishable Key directly from the in-app Settings modal!)*

### 4. Run Development Server
```bash
npm run dev
```
Open your browser at `http://localhost:5173/`.

### 5. Production Build Verification
```bash
npm run build
npm run preview
```

---

## 🔌 Hardware Wiring Guide (ESP32 to PZEM-004T-100A V4.0)

| PZEM-004T Pin | ESP32 Pin | Function |
| :--- | :--- | :--- |
| **5V (VCC)** | **VIN (5V)** | Optocoupler supply |
| **GND** | **GND** | Ground reference |
| **TX** | **GPIO 16 (RX2)** | Serial Data PZEM -> ESP32 |
| **RX** | **GPIO 17 (TX2)** | Serial Data ESP32 -> PZEM |
| **CT Coil** | **Live Conductor** | Wrap current transformer coil around the Live wire only |
