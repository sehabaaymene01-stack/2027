import type { ReactNode } from 'react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line, Legend, AreaChart, Area } from 'recharts'

// Graphiques sobres : une seule teinte (accent) pour une série ; accent + gris neutre pour une comparaison.
const axis = { stroke: 'var(--muted)', fontSize: 11, tickLine: false, axisLine: false }
const tooltipStyle = {
  contentStyle: { background: 'var(--bg2)', border: '1px solid var(--line)', borderRadius: 12, color: 'var(--text)', fontSize: 12.5 },
  labelStyle: { color: 'var(--muted)', marginBottom: 2 },
  itemStyle: { color: 'var(--text)' },
  cursor: { fill: 'var(--line)' },
}

export interface Pt {
  label: string
  [k: string]: string | number | null
}

export function ChartBox({ children, height = 190 }: { children: ReactNode; height?: number }) {
  return (
    <div style={{ width: '100%', height }} className="-ml-2">
      <ResponsiveContainer width="100%" height="100%">
        {children as never}
      </ResponsiveContainer>
    </div>
  )
}

export function Bars({ data, keys, height, fmt, names }: { data: Pt[]; keys: string[]; height?: number; fmt?: (v: number) => string; names?: Record<string, string> }) {
  const colors = ['var(--accent)', 'var(--muted)']
  return (
    <ChartBox height={height}>
      <BarChart data={data} barGap={2} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="label" {...axis} interval="preserveStartEnd" />
        <YAxis {...axis} width={44} tickFormatter={(v) => (fmt ? fmt(v) : String(v))} />
        <Tooltip {...tooltipStyle} formatter={(v, n) => [fmt ? fmt(Number(v)) : String(v), names?.[String(n)] || String(n)]} />
        {keys.length > 1 && <Legend formatter={(v) => <span style={{ color: 'var(--muted)', fontSize: 12 }}>{names?.[v] || v}</span>} iconType="circle" iconSize={8} />}
        {keys.map((k, i) => (
          <Bar key={k} dataKey={k} fill={colors[i] || colors[1]} radius={[4, 4, 0, 0]} maxBarSize={22} opacity={i === 1 ? 0.55 : 1} />
        ))}
      </BarChart>
    </ChartBox>
  )
}

export function Lines({ data, keys, height, fmt, names, domain }: { data: Pt[]; keys: string[]; height?: number; fmt?: (v: number) => string; names?: Record<string, string>; domain?: [number, number] }) {
  const colors = ['var(--accent)', 'var(--muted)']
  return (
    <ChartBox height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="label" {...axis} interval="preserveStartEnd" />
        <YAxis {...axis} width={44} domain={domain || ['auto', 'auto']} tickFormatter={(v) => (fmt ? fmt(v) : String(v))} />
        <Tooltip {...tooltipStyle} cursor={{ stroke: 'var(--muted)', strokeDasharray: '3 3' }} formatter={(v, n) => [fmt ? fmt(Number(v)) : String(v), names?.[String(n)] || String(n)]} />
        {keys.length > 1 && <Legend formatter={(v) => <span style={{ color: 'var(--muted)', fontSize: 12 }}>{names?.[v] || v}</span>} iconType="circle" iconSize={8} />}
        {keys.map((k, i) => (
          <Line key={k} dataKey={k} type="monotone" stroke={colors[i] || colors[1]} strokeWidth={2} dot={{ r: 3, fill: colors[i], strokeWidth: 0 }} activeDot={{ r: 5 }} connectNulls strokeDasharray={i === 1 ? '4 3' : undefined} />
        ))}
      </LineChart>
    </ChartBox>
  )
}

export function AreaTrend({ data, k, height, fmt, name }: { data: Pt[]; k: string; height?: number; fmt?: (v: number) => string; name?: string }) {
  return (
    <ChartBox height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="ga" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.35} />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="label" {...axis} interval="preserveStartEnd" />
        <YAxis {...axis} width={44} tickFormatter={(v) => (fmt ? fmt(v) : String(v))} />
        <Tooltip {...tooltipStyle} cursor={{ stroke: 'var(--muted)', strokeDasharray: '3 3' }} formatter={(v) => [fmt ? fmt(Number(v)) : String(v), name || k]} />
        <Area dataKey={k} type="monotone" stroke="var(--accent)" strokeWidth={2} fill="url(#ga)" connectNulls />
      </AreaChart>
    </ChartBox>
  )
}

/** Barres horizontales avec libellés et valeurs (répartitions : dépenses, catégories). */
export function HBars({ items, fmt }: { items: { label: string; value: number }[]; fmt: (v: number) => string }) {
  const max = Math.max(1, ...items.map((i) => i.value))
  return (
    <div className="space-y-2.5">
      {items.map((i) => (
        <div key={i.label}>
          <div className="mb-1 flex justify-between text-[13px]">
            <span>{i.label}</span>
            <span className="text-muted tabular">{fmt(i.value)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-card2">
            <div className="h-full rounded-full bg-accent" style={{ width: `${(i.value / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  )
}

export const compactDA = (v: number) => (Math.abs(v) >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}M` : Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}k` : String(Math.round(v)))
export const pctFmt = (v: number) => `${Math.round(v)}%`
