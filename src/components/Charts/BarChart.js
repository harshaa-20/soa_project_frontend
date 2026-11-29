import React, { useState } from 'react';

const DEFAULT_COLORS = [
  '#0284c7', '#6366f1', '#8b5cf6', '#ec4899', '#f43f5e',
  '#f97316', '#eab308', '#10b981', '#14b8a6', '#06b6d4',
];

export default function BarChart({
  data = [],
  title = '',
  height = 200,
  formatValue = (v) => `₹${Number(v).toFixed(0)}`,
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (!data || data.length === 0) {
    return <p className="muted" style={{ textAlign: 'center', padding: '1rem' }}>No data to display in chart</p>;
  }

  const maxValue = Math.max(...data.map((d) => Number(d.value || 0)), 1);
  const width = Math.max(380, data.length * 52);
  const paddingBottom = 40;
  const paddingTop = 25;
  const paddingLeft = 10;
  const paddingRight = 10;
  const chartHeight = height - paddingTop - paddingBottom;
  const barWidth = Math.min(32, (width - paddingLeft - paddingRight) / data.length - 12);

  return (
    <div className="chart-container">
      {title && <h4 className="chart-title">{title}</h4>}
      <div style={{ overflowX: 'auto', width: '100%' }}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ width: '100%', height: 'auto', minWidth: `${Math.min(width, 500)}px`, maxHeight: `${height}px` }}
        >
          {/* Subtle Grid Lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((pct) => {
            const y = paddingTop + chartHeight * (1 - pct);
            return (
              <line
                key={pct}
                x1={paddingLeft}
                y1={y}
                x2={width - paddingRight}
                y2={y}
                stroke="#e2e8f0"
                strokeDasharray={pct === 0 ? 'none' : '3,3'}
                strokeWidth={pct === 0 ? '1.5' : '1'}
              />
            );
          })}

          {/* Bars */}
          {data.map((d, idx) => {
            const val = Number(d.value || 0);
            const barH = (val / maxValue) * chartHeight;
            const x = paddingLeft + (idx + 0.5) * ((width - paddingLeft - paddingRight) / data.length) - barWidth / 2;
            const y = paddingTop + chartHeight - barH;
            const color = d.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length];
            const isHovered = hoveredIdx === idx;

            return (
              <g
                key={idx}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                style={{ cursor: 'pointer' }}
              >
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={Math.max(barH, 2)}
                  rx="4"
                  fill={color}
                  opacity={hoveredIdx !== null && !isHovered ? 0.5 : 1}
                  style={{ transition: 'all 0.2s ease' }}
                />

                {/* Value on top of bar */}
                <text
                  x={x + barWidth / 2}
                  y={y - 6}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight={isHovered ? 'bold' : 'normal'}
                  fill="#475569"
                >
                  {formatValue(val)}
                </text>

                {/* Label under bar */}
                <text
                  x={x + barWidth / 2}
                  y={height - 12}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#64748b"
                  fontWeight={isHovered ? '600' : 'normal'}
                >
                  {d.label?.length > 8 ? `${d.label.slice(0, 7)}…` : d.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
