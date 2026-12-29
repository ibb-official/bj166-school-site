'use client';

import { useMemo, useState } from 'react';
import styles from './charts.module.css';

export interface LineSeries {
  id: string;
  name: string;
  color: string;
  /** 年份 → 数值；缺年不画点。 */
  values: Record<number, number | null>;
  emphasis?: boolean;
}

interface Props {
  title: string;
  lead?: string;
  years: number[];
  series: LineSeries[];
  format: (value: number) => string;
  ariaLabel: string;
  children?: React.ReactNode;
}

const W = 760;
const H = 300;
const PAD = { top: 18, right: 22, bottom: 34, left: 62 };

/** 取整到好看的刻度上界。 */
function niceMax(max: number): number {
  if (max <= 0) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(max)));
  const norm = max / pow;
  const step = norm <= 1.2 ? 1.2 : norm <= 1.5 ? 1.5 : norm <= 2 ? 2 : norm <= 3 ? 3 : norm <= 4 ? 4 : norm <= 5 ? 5 : norm <= 6 ? 6 : norm <= 8 ? 8 : 10;
  return step * pow;
}

export default function LineChart({ title, lead, years, series, format, ariaLabel, children }: Props) {
  const [hover, setHover] = useState<string | null>(null);
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const { max, ticks } = useMemo(() => {
    let m = 0;
    for (const s of series) for (const y of years) m = Math.max(m, s.values[y] ?? 0);
    const top = niceMax(m);
    return { max: top, ticks: [0, 0.25, 0.5, 0.75, 1].map((t) => top * t) };
  }, [series, years]);

  const x = (year: number) => PAD.left + (years.length === 1 ? plotW / 2 : ((year - years[0]) / (years[years.length - 1] - years[0])) * plotW);
  const y = (value: number) => PAD.top + plotH - (value / max) * plotH;

  return (
    <figure className={styles.figure}>
      <div className={styles.head}>
        <h3 className={styles.title}>{title}</h3>
      </div>
      {lead && <p className={styles.lead}>{lead}</p>}

      <svg className={styles.svg} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel}>
        {ticks.map((t) => (
          <g key={t}>
            <line className={styles.grid} x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} />
            <text className={styles.tick} x={PAD.left - 8} y={y(t) + 4} textAnchor="end">
              {format(t)}
            </text>
          </g>
        ))}
        <line className={styles.axis} x1={PAD.left} x2={W - PAD.right} y1={PAD.top + plotH} y2={PAD.top + plotH} />

        {years.map((year) => (
          <text className={styles.tick} key={year} x={x(year)} y={H - 12} textAnchor="middle">
            {year}
          </text>
        ))}

        {series.map((s) => {
          const pts = years.map((year) => ({ year, value: s.values[year] ?? null })).filter((p) => p.value !== null) as { year: number; value: number }[];
          if (pts.length === 0) return null;
          const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.year).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
          const len = pts.reduce((sum, p, i) => (i === 0 ? 0 : sum + Math.hypot(x(p.year) - x(pts[i - 1].year), y(p.value) - y(pts[i - 1].value))), 0);
          const dim = hover !== null && hover !== s.id;
          return (
            <g key={s.id} opacity={dim ? 0.18 : 1} onMouseEnter={() => setHover(s.id)} onMouseLeave={() => setHover(null)}>
              <path
                className={styles.line}
                d={d}
                stroke={s.color}
                strokeWidth={s.emphasis ? 3 : 1.6}
                style={{ ['--len' as string]: Math.ceil(len) }}
              />
              {pts.map((p) => (
                <circle className={styles.dot} key={p.year} cx={x(p.year)} cy={y(p.value)} r={s.emphasis ? 4 : 2.6} fill={s.color} />
              ))}
            </g>
          );
        })}
      </svg>

      <p className={styles.legend}>
        {series.map((s) => (
          <span key={s.id} onMouseEnter={() => setHover(s.id)} onMouseLeave={() => setHover(null)}>
            <i style={{ background: s.color }} />
            {s.name}
          </span>
        ))}
      </p>

      {children}
    </figure>
  );
}
