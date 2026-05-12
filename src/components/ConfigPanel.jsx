import React from 'react';

export default function ConfigPanel({
  config, setConfig, running, onPlay, onPause, onStep, onReset
}) {
  const update = (key, val) => setConfig(prev => ({ ...prev, [key]: val }));

  const updateWeight = (key, val) => {
    const w = { ...config.weights, [key]: parseFloat(val) };
    // Normalize to sum = 1
    const sum = w.alpha + w.beta + w.gamma + w.delta;
    if (sum > 0) {
      w.alpha = +(w.alpha / sum).toFixed(2);
      w.beta  = +(w.beta / sum).toFixed(2);
      w.gamma = +(w.gamma / sum).toFixed(2);
      w.delta = +(w.delta / sum).toFixed(2);
    }
    setConfig(prev => ({ ...prev, weights: w }));
  };

  return (
    <>
      {/* Controls */}
      <div className="glass-card">
        <div className="card-header"><h3>⚡ Controls</h3></div>
        <div className="card-body">
          <div className="btn-group full" style={{ marginBottom: 12 }}>
            {!running ? (
              <button className="btn btn-primary" onClick={onPlay}>▶ Play</button>
            ) : (
              <button className="btn" onClick={onPause}>⏸ Pause</button>
            )}
            <button className="btn" onClick={onStep} disabled={running}>⏭ Step</button>
            <button className="btn btn-danger" onClick={onReset}>↺ Reset</button>
          </div>
          <div className="config-group">
            <label>Tick Speed (ms) <span className="value-display">{config.tickSpeed}</span></label>
            <input type="range" min={20} max={500} step={10}
              value={config.tickSpeed} onChange={e => update('tickSpeed', +e.target.value)} />
          </div>
          <div className="config-group">
            <label>Max Ticks <span className="value-display">{config.maxTicks}</span></label>
            <input type="range" min={100} max={2000} step={50}
              value={config.maxTicks} onChange={e => update('maxTicks', +e.target.value)} />
          </div>
        </div>
      </div>

      {/* Configuration */}
      <div className="glass-card">
        <div className="card-header"><h3>⚙ Configuration</h3></div>
        <div className="card-body">
          <div className="config-group">
            <label>Algorithm</label>
            <select value={config.algorithm} onChange={e => update('algorithm', e.target.value)}
              disabled={running}>
              <option value="WEAS">WEAS (Energy-Aware)</option>
              <option value="RoundRobin">Round Robin (Baseline)</option>
              <option value="MinMin">Min-Min (Baseline)</option>
            </select>
          </div>
          <div className="config-group">
            <label>Edge Nodes <span className="value-display">{config.numEdge}</span></label>
            <input type="range" min={1} max={10} value={config.numEdge}
              onChange={e => update('numEdge', +e.target.value)} disabled={running} />
          </div>
          <div className="config-group">
            <label>Fog Nodes <span className="value-display">{config.numFog}</span></label>
            <input type="range" min={1} max={15} value={config.numFog}
              onChange={e => update('numFog', +e.target.value)} disabled={running} />
          </div>
          <div className="config-group">
            <label>Cloud Nodes <span className="value-display">{config.numCloud}</span></label>
            <input type="range" min={1} max={10} value={config.numCloud}
              onChange={e => update('numCloud', +e.target.value)} disabled={running} />
          </div>
          <div className="config-group">
            <label>Arrival Rate λ <span className="value-display">{config.lambda}</span></label>
            <input type="range" min={1} max={50} value={config.lambda}
              onChange={e => update('lambda', +e.target.value)} disabled={running} />
          </div>
          <div className="config-group">
            <label>Seed</label>
            <input type="number" value={config.seed}
              onChange={e => update('seed', +e.target.value)} disabled={running} />
          </div>
        </div>
      </div>

      {/* WEAS Weights */}
      {config.algorithm === 'WEAS' && (
        <div className="glass-card">
          <div className="card-header"><h3>⚖ WEAS Weights</h3></div>
          <div className="card-body">
            <div className="weight-sliders">
              {[
                { key: 'alpha', label: 'α (E_comp)', desc: 'Computation energy' },
                { key: 'beta',  label: 'β (E_comm)', desc: 'Communication energy' },
                { key: 'gamma', label: 'γ (Battery)', desc: 'Battery penalty' },
                { key: 'delta', label: 'δ (Latency)', desc: 'Network latency' },
              ].map(w => (
                <div className="weight-slider config-group" key={w.key}>
                  <label>
                    <span className="weight-symbol">{w.label}</span>
                    <span className="value-display">{config.weights[w.key]}</span>
                  </label>
                  <input type="range" min={0} max={1} step={0.05}
                    value={config.weights[w.key]}
                    onChange={e => updateWeight(w.key, e.target.value)} />
                </div>
              ))}
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 8, textAlign: 'center' }}>
              Sum auto-normalizes to 1.0
            </div>
          </div>
        </div>
      )}
    </>
  );
}
