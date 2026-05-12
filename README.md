# WEAS — Weight-Based Energy-Aware Scheduler

**Energy-Aware Task Scheduling in the Heterogeneous Fog-Cloud Continuum**

Muhammad Rafey (467705) · Etessam Mehfooz (480522)
BSCS-13-D · Parallel and Distributed Computing

---

## Overview

WEAS is a multi-objective task scheduling algorithm for IoT-Fog-Cloud environments. Unlike traditional schedulers (Round Robin, Min-Min) that optimize purely for speed, WEAS considers **computation energy, communication energy, battery health, and network latency** when making placement decisions.

This repository contains a **browser-based discrete event simulator** built with React + Vite that visualizes scheduling decisions in real time.

### Key Results

| Metric | WEAS | Round Robin | Min-Min |
|:-------|:-----|:------------|:--------|
| EDP (J·s) | 14,782,412 | 28,934,070 | 16,075,047 |
| EDP Improvement | — | **48.9%** | **8.0%** |
| Node Failures | **0** | Tick 291 | Tick 325 |

### Core Innovation

Proactive battery migration at 30% — WEAS offloads tasks from draining edge nodes **before** they die, unlike traditional schedulers that react only at 15% (near-death).

---

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Cost Function

```
C(t, n) = α·E_comp + β·E_comm + γ·(1 − battery_pct) + δ·latency
```

Default weights: α=0.35, β=0.25, γ=0.25, δ=0.15

---

## Project Structure

```
src/
├── simulation/
│   ├── engine.js         # Main tick loop & orchestration
│   ├── scheduler.js      # WEAS, Round Robin, Min-Min algorithms
│   ├── node.js           # Node state machine & proactive migration
│   ├── metrics.js        # EDP, Amdahl's, Gustafson's calculations
│   ├── taskGenerator.js  # Poisson task generation (Knuth algorithm)
│   └── prng.js           # Deterministic PRNG (Mulberry32, seed=42)
├── components/
│   ├── TopologyMap.jsx   # SVG 3-layer topology visualization
│   ├── Charts.jsx        # EDP, battery, throughput, energy charts
│   ├── NodeGrid.jsx      # Per-node monitoring cards
│   ├── NCTTable.jsx      # Live Node Capability Table
│   ├── ConfigPanel.jsx   # Algorithm/weight/node configuration
│   ├── CSVExport.jsx     # CSV data export
│   ├── MessageLog.jsx    # Real-time message feed
│   └── TheoreticalResults.jsx  # Amdahl/Gustafson/complexity
├── App.jsx               # Main application
└── index.css             # Styling
```

## Features

- **3 Scheduling Algorithms**: WEAS, Round Robin, Min-Min
- **Real-time Visualization**: Topology map, node cards, 4-panel charts
- **Interactive Controls**: Play/Pause/Step/Reset, Kill Node, Weight Sliders
- **Configurable**: Node counts, arrival rate λ, seed, WEAS weights (α, β, γ, δ)
- **CSV Export**: EDP history, battery traces, node summary
- **Deterministic**: Seed=42 for fully reproducible results
- **Theory Tab**: Amdahl's Law, Gustafson's Law, message complexity

## Running Tests

```bash
node test-sim.js      # Quick 3-way comparison
node full-test.js     # Full 7-suite automated test battery
```
