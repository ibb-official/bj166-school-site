'use client';

import styles from './charts.module.css';

export interface DonutSlice {
  key: string;
  label: string;
  value: number;
  color: string;
}

interface Props {
  title: string;
  lead?: string;
  slices: DonutSlice[];
  total: number;
  format: (value: number) => string;
  ariaLabel: string;
  children?: React.ReactNode;
}

const SIZE = 200;
const CX = SIZE / 2;
const CY = SIZE / 2;
const R = 74;
const STROKE = 26;

export default function Donut({ title, lead, slices, total, format, ariaLabel, children }: Props) {
  const circumference = 2 * Math.PI * R;
  const sum = slices.reduce((s, item) => s + item.value, 0) || 1;
  let offset = 0;

  return (
    <figure className={styles.figure}>
      <div className={styles.head}>
        <h3 className={styles.title}>{title}</h3>
      </div>
      {lead && <p className={styles.lead}>{lead}</p>}

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '20px' }}>
        <svg
          className={styles.svg}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          style={{ width: 200, flex: 'none' }}
          role="img"
          aria-label={ariaLabel}
        >
          <circle cx={CX} cy={CY} r={R} fill="none" stroke="#f1f5fa" strokeWidth={STROKE} />
          <g transform={`rotate(-90 ${CX} ${CY})`}>
            {slices.map((slice, index) => {
              const len = (slice.value / sum) * circumference;
              const dash = `${len} ${circumference - len}`;
              const start = offset;
              offset += len;
              if (len <= 0) return null;
              return (
                <circle
                  key={slice.key}
                  className={styles.arc}
                  cx={CX}
                  cy={CY}
                  r={R}
                  stroke={slice.color}
                  strokeWidth={STROKE}
                  strokeDasharray={dash}
                  strokeDashoffset={-start}
                  style={{ ['--len' as string]: Math.ceil(len), animationDelay: `${index * 90}ms` }}
                >
                  <title>{`${slice.label} ${format(slice.value)}`}</title>
                </circle>
              );
            })}
          </g>
          <text className={styles.value} x={CX} y={CY - 2} textAnchor="middle" style={{ fontSize: 17 }}>
            {format(total)}
          </text>
          <text className={styles.tick} x={CX} y={CY + 16} textAnchor="middle">
            万元
          </text>
        </svg>

        <ul className={styles.legend} style={{ flexDirection: 'column', gap: 8, margin: 0 }}>
          {slices.map((slice) => (
            <li key={slice.key} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <i style={{ background: slice.color, width: 10, height: 10, borderRadius: 2, flex: 'none' }} />
              <span style={{ minWidth: 96 }}>{slice.label}</span>
              <span className={styles.value} style={{ fontVariantNumeric: 'tabular-nums' }}>
                {format(slice.value)}
              </span>
              <span className={styles.tick}>{((slice.value / sum) * 100).toFixed(1)}%</span>
            </li>
          ))}
        </ul>
      </div>

      {children}
    </figure>
  );
}
