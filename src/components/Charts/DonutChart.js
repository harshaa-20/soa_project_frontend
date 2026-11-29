import React, { useState } from 'react';

const DEFAULT_COLORS = [
  '#0284c7', '#6366f1', '#8b5cf6', '#ec4899', '#f43f5e',
  '#f97316', '#eab308', '#10b981', '#14b8a6', '#06b6d4',
];

export default function DonutChart({
  data = [],
  title = '',
  size = 180,
  formatValue = (v) => `₹${Number(v).toFixed(2)}`,
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const validData = (data || []).filter((d) => Number(d.value || 0) > 0);
  const total = validData.reduce((acc, d) => acc + Number(d.value || 0), 0);

  if (total <= 0 || validData.length === 0) {
    return (
      <div className="chart-container">
        {title && <h4 className="chart-title">{title}</h4>}
        <p className="muted" style={{ textAlign: 'center', padding: '1rem' }}>No expenses recorded for this period</p>
      </div>
    );
  }

  const radius = 68;
  const center = size / 2;
  const strokeWidth = 26;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;

  return (
    <div className="chart-container">
      {title && <h4 className="chart-title">{title}</h4>}
      <div className="donut-wrapper" style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', width: size, height: size, flexShrink: 0, margin: '0 auto' }}>
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="transparent"
              stroke="#f1f5f9"
              strokeWidth={strokeWidth}
            />
            {validData.map((d, idx) => {
              const val = Number(d.value || 0);
              const percent = val / total;
              const strokeDasharray = `${percent * circumference} ${circumference}`;
              const strokeDashoffset = -cumulativePercent * circumference;
              cumulativePercent += percent;

              const color = d.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length];
              const isHovered = hoveredIdx === idx;

              return (
                <circle
                  key={idx}
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="transparent"
                  stroke={color}
                  strokeWidth={isHovered ? strokeWidth + 4 : strokeWidth}
                  strokeDasharray={strokeDasharray}
                  strokeDashoffset={strokeDashoffset}
                  transform={`rotate(-90 ${center} ${center})`}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  style={{
                    cursor: 'pointer',
                    transition: 'stroke-width 0.2s ease, opacity 0.2s ease',
                    opacity: hoveredIdx !== null && !isHovered ? 0.6 : 1,
                  }}
                />
              );
            })}
          </svg>
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              textAlign: 'center',
              pointerEvents: 'none',
              maxWidth: '85px',
            }}
          >
            <div style={{ fontSize: '0.7rem', color: '#64748b', textTransform: 'uppercase' }}>
              {hoveredIdx !== null ? validData[hoveredIdx]?.label : 'Total'}
            </div>
            <div style={{ fontSize: '0.92rem', fontWeight: 'bold', color: '#0f172a' }}>
              {hoveredIdx !== null
                ? formatValue(validData[hoveredIdx]?.value)
                : formatValue(total)}
            </div>
          </div>
        </div>

        {/* Legend */}
        <div className="donut-legend" style={{ flex: 1, minWidth: '160px' }}>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            {validData.map((d, idx) => {
              const val = Number(d.value || 0);
              const pct = ((val / total) * 100).toFixed(1);
              const color = d.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length];
              const isHovered = hoveredIdx === idx;

              return (
                <li
                  key={idx}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    padding: '0.2rem 0.4rem',
                    borderRadius: '4px',
                    background: isHovered ? '#f8fafc' : 'transparent',
                    fontWeight: isHovered ? '600' : 'normal',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <span
                      style={{
                        width: '10px',
                        height: '10px',
                        borderRadius: '50%',
                        backgroundColor: color,
                        display: 'inline-block',
                      }}
                    />
                    <span style={{ color: '#334155' }}>{d.label}</span>
                  </span>
                  <span style={{ color: '#64748b', fontSize: '0.8rem' }}>
                    {formatValue(val)} ({pct}%)
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
