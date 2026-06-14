import {
  ComposedChart, Line, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ReferenceLine, ResponsiveContainer, Legend, Scatter,
} from 'recharts'

// ── Helpers ──────────────────────────────────────────────────────────────────
function scoreColor(s) {
  return s >= 80 ? '#10b981' : s >= 50 ? '#f59e0b' : '#ef4444'
}

function fmtDate(iso) {
  const d = new Date(iso)
  return d.toLocaleDateString('en-NZ', { day: 'numeric', month: 'short', year: '2-digit' })
}

// ── Custom tooltip ────────────────────────────────────────────────────────────
function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const p = payload[0]?.payload || {}
  return (
    <div className="forecast-tooltip">
      <div className="forecast-tt-date">{fmtDate(p.created_at)}</div>
      {p.isForecast ? (
        <div className="forecast-tt-row forecast">
          <span>🔮 Forecast</span>
          <strong style={{ color: scoreColor(p.forecastScore) }}>{p.forecastScore}</strong>
        </div>
      ) : (
        <div className="forecast-tt-row actual">
          <span>📊 Actual</span>
          <strong style={{ color: scoreColor(p.y) }}>{p.y}</strong>
        </div>
      )}
      {p.domain && <div className="forecast-tt-domain">{p.domain}</div>}
    </div>
  )
}

// ── Anomaly dot (rendered on the actual line) ─────────────────────────────────
function AnomalyDot(props) {
  const { cx, cy, payload, anomalies } = props
  if (!anomalies || !payload?.created_at) return null
  const isAnomaly = anomalies.some(a => a.created_at === payload.created_at)
  if (!isAnomaly) return null
  return (
    <g>
      <circle cx={cx} cy={cy} r={10} fill="#ef444422" stroke="#ef4444" strokeWidth={2} />
      <circle cx={cx} cy={cy} r={4} fill="#ef4444" />
    </g>
  )
}

// ── Main component ────────────────────────────────────────────────────────────
export default function ScoreForecastChart({ forecastData }) {
  if (!forecastData) return null

  const {
    history = [],
    forecast = [],
    anomalies = [],
    trend,
    trendSlope,
    forecastAt30,
    forecastAt60,
    forecastAt90,
    categoryTrends,
    totalDataPoints,
  } = forecastData

  // Merge history + forecast into one array for the chart
  // History points have { y, created_at, domain }
  // Forecast points have { forecastScore, created_at, isForecast }
  const chartData = [
    ...history.map(p => ({ ...p, actual: p.y })),
    ...forecast.map(p => ({ ...p, actual: null })),
  ]

  const trendColor = trend === 'improving' ? '#10b981'
                   : trend === 'declining' ? '#ef4444'
                   : '#f59e0b'
  const trendIcon  = trend === 'improving' ? '📈' : trend === 'declining' ? '📉' : '➡️'
  const trendLabel = trend === 'improving' ? 'Improving'
                   : trend === 'declining' ? 'Declining'
                   : trend === 'stable'    ? 'Stable'
                   : 'Not enough data'

  // Today's vertical reference line index
  const todayIndex = history.length > 0 ? history[history.length - 1].created_at : null

  return (
    <div className="forecast-wrapper card">
      {/* ── Header ── */}
      <div className="forecast-header">
        <div>
          <div className="forecast-title">📈 Score Forecast & Anomaly Detection</div>
          <div className="forecast-subtitle">
            Linear regression on {totalDataPoints} analysis{totalDataPoints !== 1 ? 'es' : ''}
            {totalDataPoints < 3 && <span className="forecast-notice"> — analyse more URLs for better accuracy</span>}
          </div>
        </div>
        <div className="forecast-trend-badge" style={{ borderColor: trendColor, color: trendColor }}>
          {trendIcon} {trendLabel}
          {trendSlope !== 0 && (
            <span className="forecast-slope">
              {trendSlope > 0 ? '+' : ''}{trendSlope} pts/day
            </span>
          )}
        </div>
      </div>

      {/* ── Forecast KPI pills ── */}
      {forecastAt30 !== null && (
        <div className="forecast-pills">
          {[
            { label: 'In 30 days', val: forecastAt30 },
            { label: 'In 60 days', val: forecastAt60 },
            { label: 'In 90 days', val: forecastAt90 },
          ].map(({ label, val }) => (
            <div key={label} className="forecast-pill">
              <div className="forecast-pill-label">{label}</div>
              <div className="forecast-pill-val" style={{ color: scoreColor(val) }}>{val}</div>
              <div className="forecast-pill-sub">predicted score</div>
            </div>
          ))}
        </div>
      )}

      {/* ── Anomaly alerts ── */}
      {anomalies.length > 0 && (
        <div className="forecast-anomalies">
          <div className="forecast-anomaly-title">🚨 Score Drop Anomalies Detected</div>
          {anomalies.map((a, i) => (
            <div key={i} className={`forecast-anomaly-item ${a.severity}`}>
              <span className="forecast-anomaly-icon">{a.severity === 'critical' ? '🔴' : '🟠'}</span>
              <div className="forecast-anomaly-body">
                <strong>{a.domain}</strong> dropped <strong style={{ color: '#ef4444' }}>−{a.drop} pts</strong>
                <span> ({a.prevScore} → {a.score})</span>
              </div>
              <div className="forecast-anomaly-date">{fmtDate(a.created_at)}</div>
            </div>
          ))}
        </div>
      )}

      {/* ── Main Chart ── */}
      <div className="forecast-chart-wrap">
        {chartData.length < 2 ? (
          <div className="forecast-empty">
            Analyse at least 2 URLs to generate a trend chart.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <ComposedChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="actualGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#00e5ff" stopOpacity={0.18} />
                  <stop offset="95%" stopColor="#00e5ff" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="forecastGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#a855f7" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
                </linearGradient>
              </defs>

              <CartesianGrid strokeDasharray="3 3" stroke="#1e2130" />

              <XAxis
                dataKey="created_at"
                tickFormatter={fmtDate}
                tick={{ fill: '#6b7280', fontSize: 11 }}
                axisLine={{ stroke: '#1e2130' }}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fill: '#6b7280', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={32}
              />

              <Tooltip content={<CustomTooltip />} />

              {/* Today divider */}
              {todayIndex && (
                <ReferenceLine
                  x={todayIndex}
                  stroke="#6b7280"
                  strokeDasharray="4 4"
                  label={{ value: 'Today', fill: '#6b7280', fontSize: 10, position: 'insideTopRight' }}
                />
              )}

              {/* Actual score area + line */}
              <Area
                type="monotone"
                dataKey="actual"
                stroke="#00e5ff"
                strokeWidth={2.5}
                fill="url(#actualGrad)"
                dot={<AnomalyDot anomalies={anomalies} />}
                activeDot={{ r: 5, fill: '#00e5ff' }}
                connectNulls={false}
                name="Actual Score"
              />

              {/* Forecast dashed line */}
              <Line
                type="monotone"
                dataKey="forecastScore"
                stroke="#a855f7"
                strokeWidth={2}
                strokeDasharray="6 4"
                dot={{ r: 3, fill: '#a855f7' }}
                activeDot={{ r: 5 }}
                connectNulls={false}
                name="Forecast"
              />

              <Legend
                wrapperStyle={{ fontSize: 12, color: '#9ca3af', paddingTop: 8 }}
                formatter={(val) => <span style={{ color: '#9ca3af' }}>{val}</span>}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* ── Category trends ── */}
      {categoryTrends && (
        <div className="forecast-categories">
          <div className="forecast-cat-title">📊 Category Trends (Recent vs All-time avg)</div>
          <div className="forecast-cat-grid">
            {Object.entries(categoryTrends).map(([cat, { recent, all }]) => {
              const diff = recent - all
              const diffColor = diff > 0 ? '#10b981' : diff < 0 ? '#ef4444' : '#f59e0b'
              const diffIcon  = diff > 0 ? '↑' : diff < 0 ? '↓' : '→'
              const labels = { meta: '🏷️ Meta', content: '📝 Content', technical: '⚙️ Technical', social: '📡 Social' }
              return (
                <div key={cat} className="forecast-cat-item">
                  <div className="forecast-cat-label">{labels[cat]}</div>
                  <div className="forecast-cat-bar-wrap">
                    <div className="forecast-cat-bar" style={{ width: `${recent}%`, background: scoreColor(recent) }} />
                  </div>
                  <div className="forecast-cat-scores">
                    <span style={{ color: scoreColor(recent) }}>{recent}</span>
                    <span className="forecast-cat-diff" style={{ color: diffColor }}>
                      {diffIcon}{Math.abs(diff)}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div className="forecast-footnote">
        🔮 Forecast uses simple linear regression on your score history.
        Anomalies flagged when score drops ≥ 1.5× standard deviation from mean.
        Red circles on the chart mark detected anomalies.
      </div>
    </div>
  )
}
