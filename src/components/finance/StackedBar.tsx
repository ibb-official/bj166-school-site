'use client';

import styles from './charts.module.css';

export interface StackSegment {
  key: string;
  label: string;
  value: number;
  color: string;
}

export interface StackRow {
  id: string;
  name: string;
  total: number;
  segments: StackSegment[];
  /** 该行总额对应的原文页；没有就不给链接。 */
  href?: string;
  hrefLabel?: string;
  emphasis?: boolean;
}

interface Props {
  title: string;
  lead?: string;
  rows: StackRow[];
  format: (value: number) => string;
  ariaLabel: string;
  /** true 时每行按自身合计归一到 100%，false 时按最大合计等比绘制。 */
  normalized?: boolean;
  children?: React.ReactNode;
}

const W = 760;
const ROW_H = 40;
const PAD = { top: 8, right: 20, bottom: 10, left: 132 };
/** 右侧留给合计数，条形不压住数字。 */
const VALUE_W = 96;

export default function StackedBar({ title, lead, rows, format, ariaLabel, normalized = true, children }: Props) {
  const max = normalized ? 1 : Math.max(...rows.map((r) => r.total), 1);
  const plotW = W - PAD.left - PAD.right - VALUE_W;
  const H = PAD.top + rows.length * ROW_H + PAD.bottom;
  const barH = 22;

  return (
    <figure className={styles.figure}>
      <div className={styles.head}>
        <h3 className={styles.title}>{title}</h3>
      </div>
      {lead && <p className={styles.lead}>{lead}</p>}

      <svg className={styles.svg} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel}>
        {rows.map((row, index) => {
          const top = PAD.top + index * ROW_H;
          const sum = row.segments.reduce((s, seg) => s + seg.value, 0) || 1;
          let offset = 0;
          return (
            <g key={row.id}>
              <text className={styles.label} x={PAD.left - 10} y={top + barH / 2 + 4} textAnchor="end" fontWeight={row.emphasis ? 700 : 400}>
                {row.name}
              </text>
              <rect className={styles.track} x={PAD.left} y={top} width={plotW} height={barH} rx={3} />
              {row.segments.map((seg, si) => {
                const width = (seg.value / sum) * plotW * (normalized ? 1 : (row.total / max));
                const x = PAD.left + offset;
                offset += width;
                if (width <= 0) return null;
                return (
                  <rect
                    key={seg.key}
                    className={styles.seg}
                    x={x}
                    y={top}
                    width={width}
                    height={barH}
                    fill={seg.color}
                    style={{ animationDelay: `${si * 80}ms` }}
                  >
                    <title>{`${seg.label} ${format(seg.value)}`}</title>
                  </rect>
                );
              })}
              <text className={styles.value} x={W - PAD.right} y={top + barH / 2 + 4} textAnchor="end">
                {format(row.total)}
              </text>
            </g>
          );
        })}
      </svg>

      {children}
    </figure>
  );
}
