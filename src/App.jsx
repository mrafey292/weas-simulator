import React, { useState, useRef, useCallback, useEffect } from 'react';
import { createEngine } from './simulation/engine.js';
import ConfigPanel from './components/ConfigPanel.jsx';
import NodeGrid from './components/NodeGrid.jsx';
import NCTTable from './components/NCTTable.jsx';
import Charts from './components/Charts.jsx';
import MessageLog from './components/MessageLog.jsx';
import TheoreticalResults from './components/TheoreticalResults.jsx';
import CSVExport from './components/CSVExport.jsx';
import TopologyMap from './components/TopologyMap.jsx';
import './index.css';

const DEFAULT_CONFIG = {
  seed: 42,
  numEdge: 3,
  numFog: 4,
  numCloud: 3,
  lambda: 15,
  algorithm: 'WEAS',
  weights: { alpha: 0.35, beta: 0.25, gamma: 0.25, delta: 0.15 },
  maxTicks: 500,
  tickSpeed: 100,
};

export default function App() {
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [simState, setSimState] = useState(null);
  const [running, setRunning] = useState(false);
  const [activeTab, setActiveTab] = useState('nodes');
  const engineRef = useRef(null);
  const intervalRef = useRef(null);

  // Initialize engine
  const initEngine = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setRunning(false);
    const engine = createEngine(config);
    engineRef.current = engine;
    setSimState(engine.getState());
  }, [config]);

  useEffect(() => { initEngine(); }, []);

  const handlePlay = useCallback(() => {
    if (!engineRef.current) initEngine();
    setRunning(true);
    intervalRef.current = setInterval(() => {
      const engine = engineRef.current;
      if (!engine || engine.isComplete) {
        clearInterval(intervalRef.current);
        setRunning(false);
        return;
      }
      engine.step();
      setSimState(engine.getState());
    }, config.tickSpeed);
  }, [config.tickSpeed, initEngine]);

  const handlePause = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setRunning(false);
  }, []);

  const handleStep = useCallback(() => {
    if (!engineRef.current) initEngine();
    const engine = engineRef.current;
    if (engine && !engine.isComplete) {
      engine.step();
      setSimState(engine.getState());
    }
  }, [initEngine]);

  const handleReset = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setRunning(false);
    initEngine();
  }, [initEngine]);

  const handleKillNode = useCallback((nodeId) => {
    if (engineRef.current) {
      engineRef.current.killNode(nodeId);
      setSimState(engineRef.current.getState());
    }
  }, []);

  // Cleanup interval on unmount
  useEffect(() => {
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, []);

  // Update interval speed when config changes
  useEffect(() => {
    if (running) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = setInterval(() => {
        const engine = engineRef.current;
        if (!engine || engine.isComplete) {
          clearInterval(intervalRef.current);
          setRunning(false);
          return;
        }
        engine.step();
        setSimState(engine.getState());
      }, config.tickSpeed);
    }
  }, [config.tickSpeed, running]);

  if (!simState) return null;

  const { nodes, metrics, recentEvents, tick, maxTicks, algorithm } = simState;

  const tabs = [
    { key: 'nodes',    label: '🖥 Nodes' },
    { key: 'topology', label: '🗺 Topology' },
    { key: 'nct',      label: '📋 NCT Table' },
    { key: 'charts',   label: '📊 Charts' },
    { key: 'messages', label: '💬 Messages' },
    { key: 'theory',   label: '🧮 Theory' },
  ];

  return (
    <div className="app">
      {/* Header */}
      <header className="app-header">
        <div>
          <h1>WEAS Simulator</h1>
          <div className="subtitle">Weight-Based Energy-Aware Scheduling in Fog-Cloud Continuum</div>
        </div>
        <div className="header-status">
          <span className={`algo-badge ${algorithm}`}>{algorithm}</span>
          <span className="tick-counter">
            Tick {tick} / {maxTicks}
            {tick >= maxTicks && ' ✅ Complete'}
          </span>
        </div>
      </header>

      {/* Dashboard */}
      <div className="dashboard">
        {/* Sidebar */}
        <div className="sidebar">
          <ConfigPanel
            config={config}
            setConfig={setConfig}
            running={running}
            onPlay={handlePlay}
            onPause={handlePause}
            onStep={handleStep}
            onReset={handleReset}
          />
          {/* CSV Export */}
          <div className="glass-card">
            <div className="card-header"><h3>📥 Export Data</h3></div>
            <div className="card-body">
              <CSVExport metrics={metrics} nodes={nodes} />
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="main-content">
          {/* Tab Navigation */}
          <div className="glass-card" style={{ padding: 0 }}>
            <div style={{
              display: 'flex', gap: 0, borderBottom: '1px solid var(--border-glass)',
              overflowX: 'auto'
            }}>
              {tabs.map(tab => (
                <button
                  key={tab.key}
                  className="btn"
                  style={{
                    borderRadius: 0,
                    border: 'none',
                    borderBottom: activeTab === tab.key ? '2px solid var(--accent-cyan)' : '2px solid transparent',
                    color: activeTab === tab.key ? 'var(--accent-cyan)' : 'var(--text-muted)',
                    background: activeTab === tab.key ? 'rgba(6,182,212,0.05)' : 'transparent',
                    padding: '12px 20px',
                    fontSize: '0.8rem',
                    fontWeight: activeTab === tab.key ? 600 : 400,
                    whiteSpace: 'nowrap',
                  }}
                  onClick={() => setActiveTab(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div style={{ padding: 16 }}>
              {activeTab === 'nodes' && (
                <NodeGrid nodes={nodes} onKillNode={handleKillNode} running={running} />
              )}
              {activeTab === 'nct' && (
                <NCTTable nodes={nodes} currentTick={tick} />
              )}
              {activeTab === 'topology' && (
                <TopologyMap nodes={nodes} recentEvents={recentEvents} tick={tick} />
              )}
              {activeTab === 'charts' && (
                <Charts metrics={metrics} nodes={nodes} />
              )}
              {activeTab === 'messages' && (
                <MessageLog events={recentEvents} />
              )}
              {activeTab === 'theory' && (
                <TheoreticalResults metrics={metrics} config={config} />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
