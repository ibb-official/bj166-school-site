'use client';

import { useMemo, useState } from 'react';
import {
  amountNumber,
  financeMetrics,
  financePdfPage,
  formatAmount,
  getAmount,
  schoolFinance,
  type FinanceKind,
  type FinanceSchool,
  type FinanceYearRow,
  type MetricKey
} from '@/data/school-finance';
import styles from '@/app/finance/finance.module.css';

const MODE_LABEL: Record<FinanceKind, string> = { final: '年度决算', budget: '年初预算' };

function pageFor(row: FinanceYearRow, mode: FinanceKind, metric: MetricKey): number {
  if (metric === 'expend') return mode === 'final' ? row.refs.expend ?? row.refs.total ?? 1 : row.refs.total ?? 1;
  return row.refs[metric];
}

function yearRow(school: FinanceSchool, mode: FinanceKind, year: number): FinanceYearRow {
  const row = (mode === 'final' ? school.finals : school.budgets).find((item) => item.year === year);
  if (!row) throw new Error(`缺少${school.name}${year}年数据`);
  return row;
}

function AmountLink({ value, row, page, what }: { value: string; row: FinanceYearRow; page: number; what: string }) {
  return (
    <a
      className={styles.amountLink}
      href={financePdfPage(row.pdfUrl, page)}
      target="_blank"
      rel="noreferrer"
      aria-label={`${what}${value}万元，打开政府PDF第${page}页核对`}
      title={`政府PDF · 物理页 p.${page}`}
    >
      {value}<span aria-hidden="true">↗</span>
    </a>
  );
}

export default function FinanceExplorer() {
  const [mode, setMode] = useState<FinanceKind>('final');
  const [year, setYear] = useState(2025);
  const [metric, setMetric] = useState<MetricKey>('expend');
  const [schoolId, setSchoolId] = useState('166');
  const years = mode === 'final' ? schoolFinance.meta.finalYears : schoolFinance.meta.budgetYears;
  const metrics = financeMetrics[mode];
  const activeMetric = metrics.find((item) => item.key === metric) ?? metrics[0];

  const comparison = useMemo(() => {
    const rows = schoolFinance.schools.map((school) => {
      const row = yearRow(school, mode, year);
      const value = amountNumber(getAmount(row, mode, metric));
      return { school, row, value };
    }).sort((a, b) => b.value - a.value);
    const max = Math.max(...rows.map((item) => item.value), 1);
    const sum = rows.reduce((total, item) => total + item.value, 0);
    return { rows, max, sum };
  }, [mode, year, metric]);

  const structure = useMemo(() => {
    const rows = schoolFinance.schools.map((school, index) => {
      const row = yearRow(school, mode, year);
      const total = amountNumber(getAmount(row, mode, 'expend'));
      const basic = amountNumber(row.basic);
      const project = amountNumber(row.project);
      const rawGap = total - basic - project;
      // 原表四舍五入可留下 ±0.01 万元尾差；超过该范围的部分才单列为未分列余额。
      const other = rawGap > 0.011 ? rawGap : 0;
      const denom = basic + project + other;
      return {
        school,
        index,
        total,
        basic,
        project,
        other,
        rawGap,
        widthTotal: (total / Math.max(...schoolFinance.schools.map((item) => {
          const probe = yearRow(item, mode, year);
          return amountNumber(getAmount(probe, mode, 'expend'));
        }), 1)) * 100,
        basicWidth: denom > 0 ? basic / denom * 100 : 0,
        projectWidth: denom > 0 ? project / denom * 100 : 0,
        otherWidth: denom > 0 ? other / denom * 100 : 0,
        basicShare: total > 0 ? basic / total * 100 : 0,
        projectShare: total > 0 ? project / total * 100 : 0,
        otherShare: total > 0 ? other / total * 100 : 0
      };
    });
    return {
      rows,
      maxTotal: Math.max(...rows.map((item) => item.total), 1),
      hasOther: rows.some((item) => item.other > 0),
      hasRounding: rows.some((item) => Math.abs(item.rawGap) > 0.000001 && item.rawGap <= 0.011)
    };
  }, [mode, year]);

  const activeSchool = schoolFinance.schools.find((item) => item.id === schoolId) ?? schoolFinance.schools[0];
  const activeDocs = activeSchool.documents;

  function switchMode(next: FinanceKind) {
    setMode(next);
    setYear(next === 'final' ? 2025 : 2026);
  }

  return (
    <div className={styles.explorer}>
      <div className={styles.controlPanel}>
        <div className={styles.controlLine}>
          <div className={styles.segment} role="group" aria-label="数据类型">
            <button type="button" className={mode === 'final' ? styles.segmentOn : ''} aria-pressed={mode === 'final'} onClick={() => switchMode('final')}>
              <span>实际数据</span><small>年度决算</small>
            </button>
            <button type="button" className={mode === 'budget' ? styles.segmentOn : ''} aria-pressed={mode === 'budget'} onClick={() => switchMode('budget')}>
              <span>年初安排</span><small>年初预算</small>
            </button>
          </div>
          <div className={styles.yearPills} role="group" aria-label="查看年度">
            {years.map((item) => (
              <button key={item} type="button" aria-pressed={year === item} className={year === item ? styles.yearOn : ''} onClick={() => setYear(item)}>{item}</button>
            ))}
          </div>
        </div>
        <div className={styles.metricLine}>
          <span className={styles.controlLabel}>比较指标</span>
          <div className={styles.metricPills} role="group" aria-label="比较指标">
            {metrics.map((item) => (
              <button key={item.key} type="button" aria-pressed={metric === item.key} className={metric === item.key ? styles.metricOn : ''} onClick={() => setMetric(item.key)}>{item.label}</button>
            ))}
          </div>
        </div>
      </div>

      <div className={styles.comparisonGrid}>
        <div className={styles.chartPanel}>
          <div className={styles.chartHeader}>
            <div>
              <p className={styles.eyebrow}>{year} · {MODE_LABEL[mode]}</p>
              <h3>{activeMetric.label}<span>六校规模对比</span></h3>
            </div>
            <p className={styles.chartHint}>{activeMetric.hint}。按金额从高到低排列，单位：万元。</p>
          </div>
          <div className={styles.bars} role="list" aria-label={`${year}年六校${activeMetric.label}对比`}>
            {comparison.rows.map((item, index) => {
              const isHome = item.school.id === '166';
              const page = pageFor(item.row, mode, metric);
              return (
                <div className={styles.barItem} key={item.school.id} role="listitem">
                  <div className={styles.barMeta}>
                    <span className={styles.barName}>
                      <i>{String(index + 1).padStart(2, '0')}</i>
                      {item.school.name}
                      {isHome && <em>本校</em>}
                    </span>
                    <span className={styles.barValueWrap}>
                      <strong className={isHome ? styles.valueHome : ''}>{formatAmount(item.value)}</strong>
                      <a href={financePdfPage(item.row.pdfUrl, page)} target="_blank" rel="noreferrer" aria-label={`${item.school.name}${year}年${activeMetric.label}，打开官方PDF第${page}页`}>p.{page} ↗</a>
                    </span>
                  </div>
                  <div className={styles.barTrack}>
                    <div
                      className={`${styles.barFill} ${isHome ? styles.barHome : ''}`}
                      style={{ width: `${Math.max(1.8, item.value / comparison.max * 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className={styles.chartFoot}>
            <span>六校合计（按公开原值相加）</span>
            <strong>{formatAmount(comparison.sum)}<small>万元</small></strong>
          </div>
        </div>

        <aside className={styles.chartAside}>
          <div className={styles.asideBadge}>读数卡</div>
          <p className={styles.asideYear}>{year}<small>{MODE_LABEL[mode]}</small></p>
          <div className={styles.asideMain}>
            <span>规模最高</span>
            <strong>{comparison.rows[0].school.shortName}</strong>
            <p>{formatAmount(comparison.rows[0].value)} <small>万元</small></p>
          </div>
          <dl className={styles.asideList}>
            <div><dt>六校合计</dt><dd>{formatAmount(comparison.sum)}<small>万元</small></dd></div>
            <div><dt>最高／最低</dt><dd>{comparison.rows[0].value > 0 && comparison.rows[comparison.rows.length - 1].value > 0 ? `${(comparison.rows[0].value / comparison.rows[comparison.rows.length - 1].value).toFixed(2)} 倍` : '—'}</dd></div>
            <div><dt>166中学位次</dt><dd>{comparison.rows.findIndex((item) => item.school.id === '166') + 1} / 6<small>按金额</small></dd></div>
          </dl>
          <div className={styles.asideNote}>
            <p>{mode === 'final' ? '决算为实际发生数；不同学校体量、学段和项目安排不同，位次只描述公开金额。' : '预算是年初安排，后续可能调整；不能当作实际支出，也不计算预算执行率。'}</p>
            <span>读数卡中的合计、倍数、占比均为原表数值的派生计算，非官方评价。</span>
          </div>
        </aside>
      </div>

      <div className={styles.structure} id="structure">
        <div className={styles.subHead}>
          <div>
            <p className={styles.eyebrow}>WHERE THE MONEY GOES</p>
            <h3>支出去哪了<span>基本支出与项目支出</span></h3>
          </div>
          <div className={styles.legend} aria-label="图例">
            <span><i className={styles.dotBasic} />基本支出</span>
            <span><i className={styles.dotProject} />项目支出</span>
            {structure.hasOther && <span><i className={styles.dotOther} />其他／未单列</span>}
          </div>
        </div>
        <p className={styles.subLead}>{year} 年{mode === 'final' ? '决算' : '预算'}口径 · 每行总长度按该校本项总额绘制，内部色段为构成占比。</p>
        <div className={styles.stackList}>
          {structure.rows.map((item) => (
            <div className={styles.stackRow} key={item.school.id}>
              <div className={styles.stackLabel}>
                <strong>{item.school.name}{item.school.id === '166' && <em>本校</em>}</strong>
                <span><b>{formatAmount(item.total)}</b> 万元</span>
              </div>
              <div className={styles.stackLine}>
                <div className={styles.stackTrack} style={{ width: `${Math.max(12, item.widthTotal)}%` }}>
                  <span className={styles.segBasic} style={{ width: `${item.basicWidth}%` }} title={`基本支出 ${formatAmount(item.basic)} 万元，占 ${item.basicShare.toFixed(1)}%`}>{item.basicShare >= 12 && <><em>基本</em> {item.basicShare.toFixed(1)}%</>}</span>
                  <span className={styles.segProject} style={{ width: `${item.projectWidth}%` }} title={`项目支出 ${formatAmount(item.project)} 万元，占 ${item.projectShare.toFixed(1)}%`}>{item.projectShare >= 8 && <><em>项目</em> {item.projectShare.toFixed(1)}%</>}</span>
                  {item.other > 0 && <span className={styles.segOther} style={{ width: `${item.otherWidth}%` }} title={`其他／未单列 ${formatAmount(item.other)} 万元，占 ${item.otherShare.toFixed(1)}%`}>{item.otherShare >= 8 && <><em>其他</em> {item.otherShare.toFixed(1)}%</>}</span>}
                </div>
                <span className={styles.stackNumbers}>基本 {formatAmount(item.basic)} · 项目 {formatAmount(item.project)}{item.other > 0 ? ` · 其他 ${formatAmount(item.other)}` : ''}</span>
              </div>
            </div>
          ))}
        </div>
        <p className={styles.footnote}>
          占比按各校原值计算，显示四舍五入至一位小数；“其他／未单列”是本年支出合计减去基本、项目后的余额（如经营支出等未在本图单列的部分）。
          {structure.hasRounding && ' 个别年度原表合计与分项存在 ±0.01 万元以内尾差，照录原值，不将其误算为其他支出。'}
          {' '}历年个别表基本＋项目略高于合计 0.01 万元时，堆叠图按原表三项归一绘制，表格仍显示原文原值。
        </p>
      </div>

      <div className={styles.lookup} id="annual">
        <div className={styles.subHead}>
          <div>
            <p className={styles.eyebrow}>ANNUAL LEDGER · ORIGINAL VALUES</p>
            <h3>逐年查账<span>六校原始披露值</span></h3>
          </div>
          <p className={styles.subLead}>切换学校，查看五年完整明细。金额保留官方原始小数位，不做四舍五入；点击任意金额打开东城区政府 PDF 对应物理页。</p>
        </div>
        <div className={styles.schoolTabs} role="group" aria-label="选择学校">
          {schoolFinance.schools.map((school, index) => (
            <button key={school.id} type="button" aria-pressed={activeSchool.id === school.id} className={activeSchool.id === school.id ? styles.schoolOn : ''} onClick={() => setSchoolId(school.id)}>
              <i>{String(index + 1).padStart(2, '0')}</i>{school.name}
            </button>
          ))}
        </div>

        <div className={styles.schoolSummary}>
          <div>
            <h4>{activeSchool.name}<span>公开资料 {activeDocs.length} 份</span></h4>
            <p>下表全部为该校独立法人预算单位公开信息；不含分校、附属学校或集团其他成员。</p>
          </div>
          <div className={styles.summaryActions}>
            <a href={activeDocs.find((doc) => doc.year === 2025 && doc.kind === 'final')?.pdfUrl} target="_blank" rel="noreferrer">2025 决算 PDF ↗</a>
            <a href={activeDocs.find((doc) => doc.year === 2026 && doc.kind === 'budget')?.pdfUrl} target="_blank" rel="noreferrer">2026 预算 PDF ↗</a>
          </div>
        </div>

        <div className={styles.tableBlock}>
          <div className={styles.tableTitle}><span>预算表</span><h5>年初预算 · 2022—2026</h5><small>单位：万元 · 原始精度</small><em className={styles.swipeHint}>左右滑动查看完整表 →</em></div>
          <div className={styles.tableScroll} tabIndex={0} aria-label={`${activeSchool.name}年初预算明细，可横向滚动`}>
            <table className={styles.dataTable}>
              <thead><tr><th scope="col">年度</th><th scope="col">本年收入预算</th><th scope="col">支出预算合计</th><th scope="col">基本支出</th><th scope="col">项目支出</th><th scope="col">官方原表</th></tr></thead>
              <tbody>
                {activeSchool.budgets.map((row) => (
                  <tr key={row.year}>
                    <th scope="row">{row.year}</th>
                    <td><AmountLink value={row.income} row={row} page={row.refs.income} what={`${row.year}年收入预算`} /></td>
                    <td><AmountLink value={row.total ?? ''} row={row} page={row.refs.total ?? 1} what={`${row.year}年支出预算合计`} /></td>
                    <td><AmountLink value={row.basic} row={row} page={row.refs.basic} what={`${row.year}年基本支出预算`} /></td>
                    <td><AmountLink value={row.project} row={row} page={row.refs.project} what={`${row.year}年项目支出预算`} /></td>
                    <td><a className={styles.rawFile} href={row.pdfUrl} target="_blank" rel="noreferrer">预算 PDF <span aria-hidden="true">↗</span></a></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className={styles.tableBlock}>
          <div className={styles.tableTitle}><span>决算表</span><h5>年度决算 · 2021—2025</h5><small>单位：万元 · 原始精度</small><em className={styles.swipeHint}>左右滑动查看完整表 →</em></div>
          <div className={styles.tableScroll} tabIndex={0} aria-label={`${activeSchool.name}年度决算明细，可横向滚动`}>
            <table className={styles.dataTable}>
              <thead><tr><th scope="col">年度</th><th scope="col">本年收入</th><th scope="col">本年支出</th><th scope="col">基本支出</th><th scope="col">项目支出</th><th scope="col">财政拨款支出</th><th scope="col">官方原表</th></tr></thead>
              <tbody>
                {activeSchool.finals.map((row) => (
                  <tr key={row.year}>
                    <th scope="row">{row.year}</th>
                    <td><AmountLink value={row.income} row={row} page={row.refs.income} what={`${row.year}年本年收入`} /></td>
                    <td><AmountLink value={row.expend ?? ''} row={row} page={row.refs.expend ?? row.refs.total ?? 1} what={`${row.year}年本年支出`} /></td>
                    <td><AmountLink value={row.basic} row={row} page={row.refs.basic} what={`${row.year}年基本支出`} /></td>
                    <td><AmountLink value={row.project} row={row} page={row.refs.project} what={`${row.year}年项目支出`} /></td>
                    <td><AmountLink value={row.fiscalExpend} row={row} page={row.refs.fiscalExpend} what={`${row.year}年一般公共预算财政拨款支出`} /></td>
                    <td><a className={styles.rawFile} href={row.pdfUrl} target="_blank" rel="noreferrer">决算 PDF <span aria-hidden="true">↗</span></a></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <p className={styles.footnote}>
          口径：本年收入／支出不含年初结转收入和结转结余总计；基本、项目是本年支出的分类；“财政拨款支出”指一般公共预算财政拨款支出，范围小于或等于本年支出，不是当年财政收入。
          2024、2025 年沿用政府 PDF 披露的六位小数原值；小箭头指向该金额所在的 PDF 物理页（非印刷页号）。
        </p>
      </div>
    </div>
  );
}
