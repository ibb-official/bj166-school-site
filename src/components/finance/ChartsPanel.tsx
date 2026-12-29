'use client';

import { useMemo, useState } from 'react';
import {
  amountNumber,
  financeMetrics,
  financePdfPage,
  formatAmount,
  formatWan,
  functionLabels,
  getAmount,
  getRow,
  getSchool,
  HOME_SCHOOL_ID,
  incomeSourceLabels,
  schoolFinance,
  type FinanceFunction,
  type FinanceIncomeSource,
  type FinanceKind,
  type FinanceYearRow,
  type MetricKey
} from '@/data/school-finance';
import CountUp from './CountUp';
import Donut from './Donut';
import Dumbbell from './Dumbbell';
import LineChart, { type LineSeries } from './LineChart';
import StackedBar, { type StackRow } from './StackedBar';
import Term from './Term';
import styles from './ChartsPanel.module.css';

/** 六校配色：166 用主色加粗，其余同色系低饱和。不排名、不暗示优劣。 */
const SCHOOL_COLORS: Record<string, string> = {
  '166': '#1b4e96',
  erzhong: '#6f95c4',
  jingshan: '#8fb0d4',
  dongzhimen: '#a9c3de',
  y171: '#7da6c9',
  wuzhong: '#b9cfe4'
};

/**
 * 分类配色：明度与色相拉开，色弱也能分辨。
 * 蓝 / 青 / 绿 / 橙 / 紫 / 灰 —— 不只用蓝系深浅。
 */
const SEGMENT_COLORS = ['#1b4e96', '#2e9aa8', '#5a9e6f', '#d08a2e', '#7c6bb5', '#8a9bb0'];

const TABS = [
  { key: 'trend', label: '五年走势' },
  { key: 'function', label: '钱花在哪' },
  { key: 'structure', label: '人员与公用' },
  { key: 'income', label: '钱从哪来' },
  { key: 'plan', label: '年初与实际' },
  { key: 'canteen', label: '食堂补助' }
] as const;

type TabKey = (typeof TABS)[number]['key'];

const fmt = (value: number) => formatAmount(value, 2);

function schoolColor(id: string): string {
  return SCHOOL_COLORS[id] ?? '#9db4cc';
}

/** 取一行里的功能分类，缺项跳过。 */
function functionSegments(row: FinanceYearRow) {
  const fn = row.function ?? {};
  return (Object.keys(functionLabels) as (keyof FinanceFunction)[])
    .map((key) => ({ key, label: functionLabels[key], value: fn[key] ? amountNumber(fn[key] as string) : 0 }))
    .filter((seg) => seg.value > 0);
}

function incomeSegments(row: FinanceYearRow) {
  const src = row.incomeSource ?? {};
  return (Object.keys(incomeSourceLabels) as (keyof FinanceIncomeSource)[])
    .map((key) => ({ key, label: incomeSourceLabels[key], value: src[key] ? amountNumber(src[key] as string) : 0 }))
    .filter((seg) => seg.value > 0);
}

export default function ChartsPanel() {
  const [tab, setTab] = useState<TabKey>('trend');
  const [kind, setKind] = useState<FinanceKind>('final');
  const [year, setYear] = useState(2025);
  const [metric, setMetric] = useState<MetricKey>('expend');

  const years = kind === 'final' ? schoolFinance.meta.finalYears : schoolFinance.meta.budgetYears;
  const metrics = financeMetrics[kind];
  const activeMetric = metrics.find((m) => m.key === metric) ?? metrics[0];
  const home = getSchool(HOME_SCHOOL_ID);

  function switchKind(next: FinanceKind) {
    setKind(next);
    setYear(next === 'final' ? 2025 : 2026);
  }

  // ── 折线：六校五年 ──
  const lineSeries = useMemo<LineSeries[]>(
    () =>
      schoolFinance.schools.map((school) => {
        const values: Record<number, number | null> = {};
        for (const y of schoolFinance.meta.finalYears) {
          const row = getRow(school, 'final', y);
          values[y] = row ? amountNumber(getAmount(row, 'final', metric === 'expend' ? 'expend' : metric)) : null;
        }
        return {
          id: school.id,
          name: school.shortName,
          color: schoolColor(school.id),
          values,
          emphasis: school.id === HOME_SCHOOL_ID
        };
      }),
    [metric]
  );

  // ── 环形：166 支出功能分类 ──
  const homeRow = getRow(home, kind, year);
  const donutSlices = homeRow
    ? functionSegments(homeRow).map((seg, i) => ({ ...seg, color: SEGMENT_COLORS[i % SEGMENT_COLORS.length] }))
    : [];

  // ── 堆叠：人员/公用/项目 ──
  const structureRows = useMemo<StackRow[]>(
    () =>
      schoolFinance.schools.map((school) => {
        const row = getRow(school, kind, year);
        const personnel = row?.personnel ? amountNumber(row.personnel) : 0;
        const pub = row?.public ? amountNumber(row.public) : 0;
        const project = row?.fiscalProject ? amountNumber(row.fiscalProject) : 0;
        return {
          id: school.id,
          name: school.shortName,
          total: personnel + pub + project,
          emphasis: school.id === HOME_SCHOOL_ID,
          segments: [
            { key: 'personnel', label: '人员经费', value: personnel, color: '#1b4e96' },
            { key: 'public', label: '公用经费', value: pub, color: '#2e9aa8' },
            { key: 'project', label: '项目支出', value: project, color: '#d08a2e' }
          ]
        };
      }),
    [kind, year]
  );

  // ── 堆叠：收入来源 ──
  const incomeRows = useMemo<StackRow[]>(
    () =>
      schoolFinance.schools.map((school) => {
        const row = getRow(school, kind, year);
        const segs = row ? incomeSegments(row) : [];
        return {
          id: school.id,
          name: school.shortName,
          total: segs.reduce((s, seg) => s + seg.value, 0),
          emphasis: school.id === HOME_SCHOOL_ID,
          segments: segs.map((seg, i) => ({ ...seg, color: SEGMENT_COLORS[i % SEGMENT_COLORS.length] }))
        };
      }),
    [kind, year]
  );

  // ── 哑铃：三公 年初预算 → 实际 ──
  const threeRows = useMemo(
    () =>
      schoolFinance.schools
        .map((school) => {
          const row = getRow(school, 'final', year);
          const from = row?.threePublicBudget ? amountNumber(row.threePublicBudget) : null;
          const to = row?.threePublic ? amountNumber(row.threePublic) : null;
          if (from === null || to === null) return null;
          return {
            id: school.id,
            name: school.shortName,
            from,
            to,
            emphasis: school.id === HOME_SCHOOL_ID,
            href: row?.refs.three ? financePdfPage(row.pdfUrl, row.refs.three) : undefined,
            hrefLabel: row?.refs.three ? `p.${row.refs.three}` : undefined
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null),
    [year]
  );

  // ── 食堂补助：2026 预算项目 ──
  const canteen = useMemo(
    () =>
      schoolFinance.schools.map((school) => {
        const row = getRow(school, 'budget', 2026);
        const project = row?.projects?.find((p) => p.name.includes('后勤保障'));
        return project ? { school, project, row } : null;
      }).filter((item): item is NonNullable<typeof item> => item !== null),
    []
  );

  return (
    <div className={styles.panel}>
      <div className={styles.tabs} role="tablist" aria-label="图表切换">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            id={`tab-${item.key}`}
            aria-selected={tab === item.key}
            aria-controls={`panel-${item.key}`}
            className={tab === item.key ? styles.tabOn : styles.tab}
            onClick={() => setTab(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'trend' && (
        <div className={styles.body} role="tabpanel" id="panel-trend" aria-labelledby="tab-trend">
          <div className={styles.controls}>
            <div className={styles.pills} role="group" aria-label="比较指标">
              {financeMetrics.final.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={metric === item.key}
                  className={metric === item.key ? styles.pillOn : styles.pill}
                  onClick={() => setMetric(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <p className={styles.hint}>
              {activeMetric.hint}
              <Term id="final" />
            </p>
          </div>

          <LineChart
            title="六校 2021—2025 年支出走势"
            lead="纵轴从零起。166 中学用深色加粗，其余五校同色系。"
            years={schoolFinance.meta.finalYears}
            series={lineSeries}
            format={formatWan}
            ariaLabel={`六校2021至2025年${activeMetric.label}走势，166中学${schoolFinance.meta.finalYears
              .map((y) => `${y}年${fmt(lineSeries[0].values[y] ?? 0)}万元`)
              .join('、')}`}
          >
            <details className={styles.table}>
              <summary>看数字</summary>
              <table>
                <thead>
                  <tr>
                    <th scope="col">学校</th>
                    {schoolFinance.meta.finalYears.map((y) => (
                      <th scope="col" key={y}>{y}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lineSeries.map((s) => (
                    <tr key={s.id}>
                      <th scope="row">{s.name}</th>
                      {schoolFinance.meta.finalYears.map((y) => (
                        <td key={y}>{s.values[y] === null || s.values[y] === undefined ? '未取得' : fmt(s.values[y] as number)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </LineChart>
        </div>
      )}

      {tab === 'function' && (
        <div className={styles.body} role="tabpanel" id="panel-function" aria-labelledby="tab-function">
          <div className={styles.controls}>
            <div className={styles.segment} role="group" aria-label="数据类型">
              <button type="button" aria-pressed={kind === 'final'} className={kind === 'final' ? styles.segOn : styles.seg} onClick={() => switchKind('final')}>
                实际（决算）
              </button>
              <button type="button" aria-pressed={kind === 'budget'} className={kind === 'budget' ? styles.segOn : styles.seg} onClick={() => switchKind('budget')}>
                年初安排（预算）
              </button>
            </div>
            <div className={styles.pills} role="group" aria-label="年度">
              {years.map((item) => (
                <button key={item} type="button" aria-pressed={year === item} className={year === item ? styles.pillOn : styles.pill} onClick={() => setYear(item)}>
                  {item}
                </button>
              ))}
            </div>
          </div>

          {homeRow && donutSlices.length > 0 ? (
            <Donut
              title={`166 中学 ${year} 年${kind === 'final' ? '实际' : '年初安排'}花在哪`}
              lead="按支出功能分类：办什么事花的钱。"
              slices={donutSlices}
              total={amountNumber(kind === 'final' ? homeRow.expend ?? '0' : homeRow.total ?? '0')}
              format={fmt}
              ariaLabel={`166中学${year}年支出功能分类：${donutSlices.map((s) => `${s.label}${fmt(s.value)}万元`).join('、')}`}
            >
              <p className={styles.foot}>
                <Term id="function" />
                <Term id="housing" />
                {homeRow.refs.expend && (
                  <a href={financePdfPage(homeRow.pdfUrl, homeRow.refs.expend)} target="_blank" rel="noreferrer">
                    原文 p.{homeRow.refs.expend} ↗
                  </a>
                )}
              </p>
            </Donut>
          ) : (
            <p className={styles.empty}>{year} 年该口径未取得功能分类数据。</p>
          )}

          <StackedBar
            title={`六校 ${year} 年四类支出构成`}
            lead="每行按各校自身合计归一，只比较构成比例，不比较规模。"
            rows={schoolFinance.schools.map((school) => {
              const row = getRow(school, kind, year);
              const segs = row ? functionSegments(row) : [];
              return {
                id: school.id,
                name: school.shortName,
                total: amountNumber(kind === 'final' ? row?.expend ?? '0' : row?.total ?? '0'),
                emphasis: school.id === HOME_SCHOOL_ID,
                segments: segs.map((seg, i) => ({ ...seg, color: SEGMENT_COLORS[i % SEGMENT_COLORS.length] }))
              };
            })}
            format={fmt}
            ariaLabel={`六校${year}年支出功能分类构成`}
          >
            <p className={styles.legend}>
              {functionSegments(homeRow ?? ({} as FinanceYearRow)).length === 0
                ? null
                : (Object.keys(functionLabels) as (keyof FinanceFunction)[])
                    .filter((key) => functionSegments(homeRow as FinanceYearRow).some((s) => s.key === key))
                    .map((key, i) => (
                      <span key={key}>
                        <i style={{ background: SEGMENT_COLORS[i % SEGMENT_COLORS.length] }} />
                        {functionLabels[key]}
                      </span>
                    ))}
            </p>
          </StackedBar>
        </div>
      )}

      {tab === 'structure' && (
        <div className={styles.body} role="tabpanel" id="panel-structure" aria-labelledby="tab-structure">
          <div className={styles.controls}>
            <div className={styles.segment} role="group" aria-label="数据类型">
              <button type="button" aria-pressed={kind === 'final'} className={kind === 'final' ? styles.segOn : styles.seg} onClick={() => switchKind('final')}>
                实际（决算）
              </button>
              <button type="button" aria-pressed={kind === 'budget'} className={kind === 'budget' ? styles.segOn : styles.seg} onClick={() => switchKind('budget')}>
                年初安排（预算）
              </button>
            </div>
            <div className={styles.pills} role="group" aria-label="年度">
              {years.map((item) => (
                <button key={item} type="button" aria-pressed={year === item} className={year === item ? styles.pillOn : styles.pill} onClick={() => setYear(item)}>
                  {item}
                </button>
              ))}
            </div>
          </div>

          <StackedBar
            title={`六校 ${year} 年财政拨款怎么花`}
            lead="人员经费是发给教职工和离退休人员的钱，公用经费是水电物业办公的钱。"
            rows={structureRows}
            format={fmt}
            ariaLabel={`六校${year}年人员经费、公用经费与项目支出构成`}
          >
            <p className={styles.legend}>
              <span><i style={{ background: '#1b4e96' }} />人员经费<Term id="personnel" /></span>
              <span><i style={{ background: '#2e9aa8' }} />公用经费<Term id="public" /></span>
              <span><i style={{ background: '#d08a2e' }} />项目支出<Term id="project" /></span>
            </p>
          </StackedBar>
        </div>
      )}

      {tab === 'income' && (
        <div className={styles.body} role="tabpanel" id="panel-income" aria-labelledby="tab-income">
          <div className={styles.controls}>
            <div className={styles.segment} role="group" aria-label="数据类型">
              <button type="button" aria-pressed={kind === 'final'} className={kind === 'final' ? styles.segOn : styles.seg} onClick={() => switchKind('final')}>
                实际（决算）
              </button>
              <button type="button" aria-pressed={kind === 'budget'} className={kind === 'budget' ? styles.segOn : styles.seg} onClick={() => switchKind('budget')}>
                年初安排（预算）
              </button>
            </div>
            <div className={styles.pills} role="group" aria-label="年度">
              {years.map((item) => (
                <button key={item} type="button" aria-pressed={year === item} className={year === item ? styles.pillOn : styles.pill} onClick={() => setYear(item)}>
                  {item}
                </button>
              ))}
            </div>
          </div>

          <StackedBar
            title={`六校 ${year} 年钱从哪来`}
            lead="六校都靠财政拨款为主。差异主要在事业收入和上级补助。"
            rows={incomeRows}
            format={fmt}
            ariaLabel={`六校${year}年收入来源构成`}
          >
            <p className={styles.legend}>
              {(Object.keys(incomeSourceLabels) as (keyof FinanceIncomeSource)[])
                .filter((key) => incomeRows.some((r) => r.segments.some((s) => s.key === key)))
                .map((key, i) => (
                  <span key={key}>
                    <i style={{ background: SEGMENT_COLORS[i % SEGMENT_COLORS.length] }} />
                    {incomeSourceLabels[key]}
                  </span>
                ))}
            </p>
          </StackedBar>
        </div>
      )}

      {tab === 'plan' && (
        <div className={styles.body} role="tabpanel" id="panel-plan" aria-labelledby="tab-plan">
          <div className={styles.controls}>
            <div className={styles.pills} role="group" aria-label="年度">
              {schoolFinance.meta.finalYears.map((item) => (
                <button key={item} type="button" aria-pressed={year === item} className={year === item ? styles.pillOn : styles.pill} onClick={() => setYear(item)}>
                  {item}
                </button>
              ))}
            </div>
            <p className={styles.hint}>
              年初安排不是实际支出，两个数不能相除算「执行率」。
              <Term id="budget" />
            </p>
          </div>

          {threeRows.length > 0 ? (
            <Dumbbell
              title={`${year} 年三公经费：年初安排 → 实际`}
              lead="空心点是年初预算，实心点是实际支出。"
              rows={threeRows}
              fromLabel="年初预算"
              toLabel="实际支出"
              format={fmt}
              ariaLabel={`六校${year}年三公经费年初预算与实际支出：${threeRows
                .map((r) => `${r.name}预算${fmt(r.from)}万元实际${fmt(r.to)}万元`)
                .join('、')}`}
            >
              <p className={styles.foot}>
                <Term id="three-public" />
                {threeRows.map((r) =>
                  r.href ? (
                    <a key={r.id} href={r.href} target="_blank" rel="noreferrer">
                      {r.name} {r.hrefLabel} ↗
                    </a>
                  ) : null
                )}
              </p>
            </Dumbbell>
          ) : (
            <p className={styles.empty}>{year} 年未取得三公经费数据。</p>
          )}
        </div>
      )}

      {tab === 'canteen' && (
        <div className={styles.body} role="tabpanel" id="panel-canteen" aria-labelledby="tab-canteen">
          <div className={styles.canteenHead}>
            <h3 className={styles.canteenTitle}>2026 年六校都有一笔「后勤保障经费」</h3>
            <p className={styles.canteenLead}>
              就是教职工的食堂补助。六校文件都写明每人每天 <strong>15 元</strong>、全年 <strong>185 天</strong>。
              <Term id="project" />
            </p>
          </div>

          <div className={styles.canteenGrid}>
            {canteen.map(({ school, project, row }) => (
              <article key={school.id} className={school.id === HOME_SCHOOL_ID ? styles.canteenHome : styles.canteenCard}>
                <h4>{school.shortName}</h4>
                <p className={styles.canteenAmount}>
                  {project.amount ? <CountUp value={amountNumber(project.amount)} /> : '—'}
                  <small>万元</small>
                </p>
                <dl>
                  {project.people && (
                    <div>
                      <dt>保障人数</dt>
                      <dd>{project.people} 人</dd>
                    </div>
                  )}
                  {project.dailyRate && (
                    <div>
                      <dt>每人每天</dt>
                      <dd>{project.dailyRate} 元</dd>
                    </div>
                  )}
                  {project.days && (
                    <div>
                      <dt>全年天数</dt>
                      <dd>{project.days} 天</dd>
                    </div>
                  )}
                  {project.satisfaction && (
                    <div>
                      <dt>满意度目标</dt>
                      <dd>≥ {project.satisfaction}%</dd>
                    </div>
                  )}
                </dl>
                {row?.refs.projects && (
                  <a className={styles.canteenLink} href={financePdfPage(row.pdfUrl, row.refs.projects)} target="_blank" rel="noreferrer">
                    原文 p.{row.refs.projects} ↗
                  </a>
                )}
              </article>
            ))}
          </div>

          <p className={styles.canteenNote}>
            166 中学这一笔有个待澄清的地方：文件写「15 元 × 185 天 × 261 人」，算下来是 72.43 万元，但表上列的是 36.21 万元。
            人数写的是「不超过 261 人」，所以可能只按实际就餐人数拨付，也可能有财政分担。原始测算表我们没有拿到，这里不做判断。
            <a href="#notes">看差异记录 Q06</a>
          </p>
        </div>
      )}
    </div>
  );
}
