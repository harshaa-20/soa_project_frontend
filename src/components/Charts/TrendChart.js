import React, { useState } from 'react';

export default function TrendChart({
  data = [],
  title = '',
  height = 180,
  strokeColor = '#0284c7',
  fillGradient = '#38bdf8',
  formatValue = (v) => `₹${Number(v).toFixed(0)}`,
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (!data || data.length === 0) {
    return <p className="muted" style={{ textAlign: 'center', padding: '1rem' }}>No trend data available</p>;
  }

  const values = data.map((d) => Number(d.value || 0));
  const maxValue = Math.max(...values, 1);
  const width = Math.max(400, data.length * 40);
  const paddingTop = 25;
  const paddingBottom = 35;
  const paddingLeft = 20;
  const paddingRight = 20;
  const chartHeight = height - paddingTop - paddingBottom;
  const chartWidth = width - paddingLeft - paddingRight;

  const points = data.map((d, idx) => {
    const x = paddingLeft + (idx / Math.max(data.length - 1, 1)) * chartWidth;
    const y = paddingTop + chartHeight - (Number(d.value || 0) / maxValue) * chartHeight;
    return { x, y, ...d };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');
  const areaPoints = `${points[0].x},${paddingTop + chartHeight} ${polylinePoints} ${points[points.length - 1].x},${paddingTop + chartHeight}`;

  return (
    <div className="chart-container">
      {title && <h4 className="chart-title">{title}</h4>}
      <div style={{ overflowX: 'auto', width: '100%' }}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ width: '100%', height: 'auto', minWidth: `${Math.min(width, 500)}px`, maxHeight: `${height}px` }}
        >
          <defs>
            <linearGradient id="trendGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={fillGradient} stopOpacity="0.3" />
              <stop offset="100%" stopColor={fillGradient} stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          {[0, 0.5, 1].map((pct) => {
            const y = paddingTop + chartHeight * (1 - pct);
            return (
              <line
                key={pct}
                x1={paddingLeft}
                y1={y}
                x2={width - paddingRight}
                y2={y}
                stroke="#e2e8f0"
                strokeDasharray="3,3"
                strokeWidth="1"
              />
            );
          })}

          {/* Gradient Area under curve */}
          <polygon points={areaPoints} fill="url(#trendGradient)" />

          {/* Line */}
          <polyline
            points={polylinePoints}
            fill="none"
            stroke={strokeColor}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Dots and Labels */}
          {points.map((p, idx) => {
            const isHovered = hoveredIdx === idx;
            return (
              <g
                key={idx}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                style={{ cursor: 'pointer' }}
              >
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isHovered ? 6 : 3.5}
                  fill="#fff"
                  stroke={strokeColor}
                  strokeWidth="2"
                  style={{ transition: 'r 0.15s ease' }}
                />

                {/* Tooltip on hover or if hovered */}
                {isHovered && (
                  <text
                    x={p.x}
                    y={Math.max(p.y - 10, 15)}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="bold"
                    fill="#0f172a"
                  >
                    {formatValue(p.value)}
                  </text>
                )}

                {/* X Label */}
                <text
                  x={p.x}
                  y={height - 10}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#64748b"
                  fontWeight={isHovered ? 'bold' : 'normal'}
                >
                  {p.label?.length > 3 ? p.label.slice(0, 3) : p.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
