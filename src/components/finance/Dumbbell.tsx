'use client';

import styles from './charts.module.css';

export interface DumbbellRow {
  id: string;
  name: string;
  /** 年初安排（预算）。 */
  from: number;
  /** 实际发生（决算）。 */
  to: number;
  emphasis?: boolean;
}

interface Props {
  title: string;
  lead?: string;
  rows: DumbbellRow[];
  fromLabel: string;
  toLabel: string;
  format: (value: number) => string;
  ariaLabel: string;
  children?: React.ReactNode;
}

const W = 760;
const ROW_H = 44;
const PAD = { top: 14, right: 28, bottom: 30, left: 132 };

export default function Dumbbell({ title, lead, rows, fromLabel, toLabel, format, ariaLabel, children }: Props) {
  const max = Math.max(...rows.flatMap((r) => [r.from, r.to]), 1);
  const plotW = W - PAD.left - PAD.right;
  const H = PAD.top + rows.length * ROW_H + PAD.bottom;
  const x = (value: number) => PAD.left + (value / max) * plotW;
  const ticks = [0, max / 2, max];

  return (
    <figure className={styles.figure}>
      <div className={styles.head}>
        <h3 className={styles.title}>{title}</h3>
      </div>
      {lead && <p className={styles.lead}>{lead}</p>}

      <svg className={styles.svg} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel}>
        {/* 数值轴 */}
        {ticks.map((t) => (
          <g key={t}>
            <line className={styles.grid} x1={x(t)} x2={x(t)} y1={PAD.top} y2={H - PAD.bottom} />
            <text className={styles.tick} x={x(t)} y={H - 10} textAnchor="middle">
              {format(t)}
            </text>
          </g>
        ))}

        {rows.map((row, index) => {
          const y = PAD.top + index * ROW_H + ROW_H / 2;
          const xf = x(row.from);
          const xt = x(row.to);
          const lo = Math.min(xf, xt);
          const hi = Math.max(xf, xt);
          // 数值标在各自外侧，避免与对方重叠
          const fromLeft = xf <= xt;
          return (
            <g key={row.id}>
              <text className={styles.label} x={PAD.left - 10} y={y + 4} textAnchor="end" fontWeight={row.emphasis ? 700 : 400}>
                {row.name}
              </text>
              <line className={styles.dumbbellLink} x1={lo} x2={hi} y1={y} y2={y} />
              <circle cx={xf} cy={y} r={5} fill="#fff" stroke="#9db4cc" strokeWidth={2} />
              <text className={styles.tick} x={fromLeft ? xf - 9 : xf + 9} y={y + 4} textAnchor={fromLeft ? 'end' : 'start'}>
                {format(row.from)}
              </text>
              {/* 实心点＝实际支出，从预算位置滑到位 */}
              <g className={styles.slide} style={{ ['--from' as string]: `${(xf - xt).toFixed(1)}px` }}>
                <circle cx={xt} cy={y} r={5.5} fill={row.emphasis ? '#1b4e96' : '#205fc1'} />
              </g>
              <text className={styles.value} x={fromLeft ? xt + 9 : xt - 9} y={y + 4} textAnchor={fromLeft ? 'start' : 'end'}>
                {format(row.to)}
              </text>
            </g>
          );
        })}
      </svg>

      <p className={styles.legend}>
        <span>
          <i style={{ background: '#fff', border: '2px solid #9db4cc', borderRadius: '50%' }} />
          {fromLabel}
        </span>
        <span>
          <i style={{ background: '#205fc1', borderRadius: '50%' }} />
          {toLabel}
        </span>
      </p>

      {children}
    </figure>
  );
}
