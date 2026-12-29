import type { Metadata } from 'next';
import Link from '@/components/Link';
import FinanceExplorer from '@/components/finance/FinanceExplorer';
import {
  amountNumber,
  financePdfPage,
  financePortalUrl,
  formatAmount,
  getSchool,
  schoolFinance
} from '@/data/school-finance';
import styles from './finance.module.css';

export const metadata: Metadata = {
  title: '财政数据 · 六校经费公开总览',
  description: '北京市第一六六中学、第二中学、景山学校、东直门中学、第一七一中学、第五中学2022—2026年初预算与2021—2025年度决算。逐项标注政府 PDF 物理页码，可切换比较收支规模与结构。',
  alternates: { canonical: '/finance' }
};

const home = getSchool('166');
const final2025 = home.finals.find((row) => row.year === 2025)!;
const final2024 = home.finals.find((row) => row.year === 2024)!;
const final2021 = home.finals.find((row) => row.year === 2021)!;
const budget2026 = home.budgets.find((row) => row.year === 2026)!;
const budget2025 = home.budgets.find((row) => row.year === 2025)!;

const spend2025 = amountNumber(final2025.expend ?? '0');
const spend2024 = amountNumber(final2024.expend ?? '0');
const spend2021 = amountNumber(final2021.expend ?? '0');
const income2025 = amountNumber(final2025.income);
const basicBasic2025 = amountNumber(final2025.basic);
const project2025 = amountNumber(final2025.project);
const fiscal2025 = amountNumber(final2025.fiscalExpend);
const basicShare = basicBasic2025 / spend2025 * 100;
const projectShare = project2025 / spend2025 * 100;
const fiscalShare = fiscal2025 / spend2025 * 100;
const delta2025 = spend2025 - spend2024;
const delta2025Pct = delta2025 / spend2024 * 100;
const fiveYearPct = (spend2025 - spend2021) / spend2021 * 100;
const budget2026Total = amountNumber(budget2026.total ?? '0');
const budget2025Total = amountNumber(budget2025.total ?? '0');
const deltaBudget = budget2026Total - budget2025Total;
const deltaBudgetPct = deltaBudget / budget2025Total * 100;
const incomeGap = spend2025 - income2025;

const total2025 = schoolFinance.schools.reduce((sum, school) => {
  const row = school.finals.find((item) => item.year === 2025)!;
  return sum + amountNumber(row.expend ?? '0');
}, 0);
const totalBudget2026 = schoolFinance.schools.reduce((sum, school) => {
  const row = school.budgets.find((item) => item.year === 2026)!;
  return sum + amountNumber(row.total ?? '0');
}, 0);
const planVsActual = total2025 - totalBudget2026;
const documentCount = schoolFinance.schools.reduce((sum, school) => sum + school.documents.length, 0);

const trend = home.finals.map((row) => {
  const value = amountNumber(row.expend ?? '0');
  return {
    year: row.year,
    value,
    height: `${value / spend2025 * 100}%`,
    pdfUrl: row.pdfUrl,
    page: row.refs.expend ?? 1
  };
});

function signed(value: number, digits = 2): string {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${Math.abs(value).toLocaleString('zh-CN', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

function orderedDocuments(schoolId: string) {
  const docs = getSchool(schoolId).documents;
  return [
    ...docs.filter((doc) => doc.kind === 'final').sort((a, b) => b.year - a.year),
    ...docs.filter((doc) => doc.kind === 'budget').sort((a, b) => b.year - a.year)
  ];
}

export default function FinancePage() {
  return (
    <main className="main">
      <div className={`wrap ${styles.shell}`}>
        <section className={styles.hero} aria-labelledby="finance-hero-title">
          <div className={styles.heroMain}>
            <p className={styles.heroEyebrow}><i aria-hidden="true" />PUBLIC FINANCE · DONGCHENG</p>
            <h1 id="finance-hero-title" className={styles.heroTitle}>六校经费<span>公开总览</span></h1>
            <p className={styles.heroYears}>2021—2025 年度决算 <b>／</b> 2022—2026 年初预算</p>
            <p className={styles.heroText}>
              以北京市东城区人民政府公开发布的预算、决算 PDF 为底稿，把六所学校的收支放在同一把尺子上。
              每个关键数字，都能回到原文那一页。
            </p>
            <div className={styles.heroBadges} aria-label="数据范围">
              <span><i aria-hidden="true" />政府公开原文 {documentCount} 份</span>
              <span><i aria-hidden="true" />覆盖 6 所学校</span>
              <span><i aria-hidden="true" />原值精确到小数位</span>
            </div>
            <div className={styles.heroActions}>
              <a href="#focus">先看 166 财报速读 <span aria-hidden="true">↓</span></a>
              <a href="#compare" className={styles.heroGhost}>直接比较六校 <span aria-hidden="true">→</span></a>
            </div>
          </div>

          <div className={styles.heroFigure} role="group" aria-label={`2025年六校本年支出合计${formatAmount(total2025)}万元`}>
            <div className={styles.figureTop}>
              <span>2025 年度决算</span>
              <em>六校合计 · 本年支出</em>
            </div>
            <div className={styles.figureNumber}>{formatAmount(total2025)}<small>万元</small></div>
            <p className={styles.figureCaption}>按六校公开原值相加的派生合计 · 全口径</p>
            <div className={styles.figureRule} />
            <div className={styles.figureMini}>
              <div>
                <small>2026 年初预算合计</small>
                <strong>{formatAmount(totalBudget2026)}<em>万元</em></strong>
              </div>
              <div>
                <small>2025 实际较 2026 年初安排</small>
                <strong className={styles.figureUp}>+{formatAmount(planVsActual)}<em>万元</em></strong>
              </div>
            </div>
            <p className={styles.figureNote}>合计与差值是派生计算；决算为实际发生数，年初预算不是实际支出。</p>
          </div>
        </section>

        <div className={styles.kpiGrid} aria-label="关键读数">
          <article className={styles.kpiCard}>
            <div className={styles.kpiTop}><span>01</span><h2>166 · 2025 本年支出</h2></div>
            <div className={styles.kpiValue}>{formatAmount(final2025.expend ?? '0')}<small>万元</small></div>
            <div className={styles.kpiFoot}>
              <p>较 2024 <b>{signed(delta2025)} 万元</b><i>{signed(delta2025Pct)}%</i></p>
              <a href={financePdfPage(final2025.pdfUrl, final2025.refs.expend ?? 6)} target="_blank" rel="noreferrer">p.{final2025.refs.expend} ↗</a>
            </div>
          </article>
          <article className={styles.kpiCard}>
            <div className={styles.kpiTop}><span>02</span><h2>166 · 2026 年初预算</h2></div>
            <div className={styles.kpiValue}>{formatAmount(budget2026.total ?? '0')}<small>万元</small></div>
            <div className={styles.kpiFoot}>
              <p>较 2025 年初 <b>{signed(deltaBudget)} 万元</b><i>{signed(deltaBudgetPct)}%</i></p>
              <a href={financePdfPage(budget2026.pdfUrl, budget2026.refs.total ?? 4)} target="_blank" rel="noreferrer">p.{budget2026.refs.total} ↗</a>
            </div>
          </article>
          <article className={`${styles.kpiCard} ${styles.kpiWarm}`}>
            <div className={styles.kpiTop}><span>03</span><h2>166 · 基本支出占比</h2></div>
            <div className={styles.kpiValue}>{basicShare.toFixed(2)}<small>%</small></div>
            <div className={styles.kpiFoot}>
              <p>2025 实际支出结构 · 基本 <b>{formatAmount(final2025.basic)}</b> 万元</p>
              <a href={financePdfPage(final2025.pdfUrl, final2025.refs.basic)} target="_blank" rel="noreferrer">p.{final2025.refs.basic} ↗</a>
            </div>
          </article>
          <article className={styles.kpiCard}>
            <div className={styles.kpiTop}><span>04</span><h2>可核政府原文</h2></div>
            <div className={styles.kpiValue}>{documentCount}<small>份 PDF</small></div>
            <div className={styles.kpiFoot}>
              <p>官方公开文件 · 逐金额标注所在页</p>
              <a href="#sources">原文索引 ↓</a>
            </div>
          </article>
        </div>
        <p className={styles.kpiFootnote}>注：带“较上期”“占比”的数值由公开原表计算，属派生指标，不是官方评价；较深的蓝色仅用于在图表中突出 166 中学，不表示优劣。</p>

        <nav className={styles.quickNav} aria-label="本页浏览">
          <a href="#focus"><span>01</span>166 财报速读</a>
          <a href="#compare"><span>02</span>六校对比</a>
          <a href="#annual"><span>03</span>逐年查账</a>
          <a href="#sources"><span>04</span>官方原文</a>
        </nav>

        <section id="focus" className={styles.focusSection} aria-labelledby="focus-title">
          <div className={styles.sectionHeading}>
            <div>
              <p className={styles.eyebrow}>01 · SCHOOL FOCUS</p>
              <h2 id="focus-title">先看 <span>166</span>：一份财报的三条线索</h2>
            </div>
            <Link href="/finance/166" className={styles.headingLink}>打开 166 完整复核 <span aria-hidden="true">→</span></Link>
          </div>

          <div className={styles.focusGrid}>
            <div className={styles.featureCard}>
              <div className={styles.featureFlags}>
                <span className={styles.featureSchool}>北京市第一六六中学</span>
                <span className={styles.featureYear}>2025 年度决算</span>
              </div>
              <div className={styles.featureLabel}>
                <span>本年支出 · 全口径</span>
                <a href={financePdfPage(final2025.pdfUrl, final2025.refs.expend ?? 6)} target="_blank" rel="noreferrer">原文 p.{final2025.refs.expend} ↗</a>
              </div>
              <div className={styles.featureNumber}>{formatAmount(final2025.expend ?? '0')}<small>万元</small></div>
              <div className={styles.featureChange}>
                <span aria-hidden="true">↘</span>
                <p>较 2024 年 <strong>{signed(delta2025)} 万元</strong><em>{signed(delta2025Pct)}%</em></p>
                <small>派生</small>
              </div>
              <div className={styles.featureRule} />
              <div className={styles.featureStats}>
                <div>
                  <small>本年收入</small>
                  <a href={financePdfPage(final2025.pdfUrl, final2025.refs.income)} target="_blank" rel="noreferrer"><strong>{formatAmount(final2025.income)}</strong><span>万元 · p.{final2025.refs.income} ↗</span></a>
                </div>
                <div>
                  <small>基本支出</small>
                  <a href={financePdfPage(final2025.pdfUrl, final2025.refs.basic)} target="_blank" rel="noreferrer"><strong>{formatAmount(final2025.basic)}</strong><span>万元 · p.{final2025.refs.basic} ↗</span></a>
                </div>
                <div>
                  <small>项目支出</small>
                  <a href={financePdfPage(final2025.pdfUrl, final2025.refs.project)} target="_blank" rel="noreferrer"><strong>{formatAmount(final2025.project)}</strong><span>万元 · p.{final2025.refs.project} ↗</span></a>
                </div>
              </div>
              <p className={styles.featureNote}>全口径本年收支不含年初结转，单位：万元；金额照录政府 PDF，小箭头可点开对应页。</p>
            </div>

            <div className={styles.trendCard}>
              <div className={styles.trendHead}>
                <div>
                  <p className={styles.trendKicker}>FIVE-YEAR TRACE</p>
                  <h3>五年支出轨迹</h3>
                </div>
                <span>本年支出 · 万元</span>
              </div>
              <div className={styles.trendBars} role="img" aria-label={`166中学2021至2025本年支出分别为${home.finals.map((row) => `${row.year}年${formatAmount(row.expend ?? '0')}万元`).join('、')}`}>
                {trend.map((item) => (
                  <div className={styles.trendCol} key={item.year}>
                    <span className={styles.trendValue}>{formatAmount(item.value)}</span>
                    <div className={styles.trendBarArea}>
                      <div className={`${styles.trendBar} ${item.year === 2025 ? styles.trendBarNow : ''}`} style={{ height: item.height }} />
                    </div>
                    <span className={item.year === 2025 ? styles.trendYearNow : styles.trendYear}>{item.year}</span>
                  </div>
                ))}
              </div>
              <div className={styles.trendAxis} aria-hidden="true" />
              <div className={styles.trendFoot}>
                <p>2025 较 2021 <strong>{signed(fiveYearPct)}%</strong><small>派生 · 纵轴从零起</small></p>
                <a href={financePdfPage(final2021.pdfUrl, final2021.refs.expend ?? 9)} target="_blank" rel="noreferrer">2021 原表 p.{final2021.refs.expend} ↗</a>
              </div>
              <div className={styles.budgetRibbon}>
                <div>
                  <span>2026 年初支出预算</span>
                  <strong>{formatAmount(budget2026.total ?? '0')}<small>万元</small></strong>
                </div>
                <div className={styles.budgetRibbonRight}>
                  <span>预算安排 · 非实际支出</span>
                  <a href={financePdfPage(budget2026.pdfUrl, budget2026.refs.total ?? 4)} target="_blank" rel="noreferrer">p.{budget2026.refs.total} ↗</a>
                </div>
              </div>
            </div>
          </div>

          <div className={styles.insightGrid}>
            <article className={styles.insight}>
              <div className={styles.insightTop}><span>01</span><small>钱花在哪 · 结构</small></div>
              <h3>近九成在本年支出中归为<em>基本支出</em></h3>
              <p><strong>{basicShare.toFixed(2)}%</strong> 为基本支出 <b>{formatAmount(final2025.basic)} 万元</b>；项目支出 {formatAmount(final2025.project)} 万元，占 {projectShare.toFixed(2)}%。</p>
              <p className={styles.insightSmall}>基本支出对应人员、公用等日常运转经费；项目支出对应特定工作任务。比例按原表金额计算。</p>
              <a href={financePdfPage(final2025.pdfUrl, final2025.refs.basic)} target="_blank" rel="noreferrer">核对支出决算表 p.{final2025.refs.basic} <span aria-hidden="true">↗</span></a>
            </article>
            <article className={styles.insight}>
              <div className={styles.insightTop}><span>02</span><small>收支之间 · 差额</small></div>
              <h3>本年支出比本年收入高 <em>{formatAmount(incomeGap)} 万元</em></h3>
              <p>本年收入 <b>{formatAmount(final2025.income)} 万元</b>；本年支出 <b>{formatAmount(final2025.expend ?? '0')} 万元</b>。支大于收 {formatAmount(incomeGap)} 万元。</p>
              <p className={styles.insightSmall}>这是两行本年数的差额，不等同于“亏损”或“赤字”；还需结合结转、结余和预算调整理解，不能仅凭差额判断财务健康。</p>
              <div className={styles.insightLinks}>
                <a href={financePdfPage(final2025.pdfUrl, final2025.refs.income)} target="_blank" rel="noreferrer">收入 p.{final2025.refs.income} ↗</a>
                <a href={financePdfPage(final2025.pdfUrl, final2025.refs.expend ?? 6)} target="_blank" rel="noreferrer">支出 p.{final2025.refs.expend} ↗</a>
              </div>
            </article>
            <article className={styles.insight}>
              <div className={styles.insightTop}><span>03</span><small>财政保障 · 口径</small></div>
              <h3>一般公共预算财政拨款支出占 <em>{fiscalShare.toFixed(2)}%</em></h3>
              <p>财政拨款支出 <b>{formatAmount(final2025.fiscalExpend)} 万元</b>，占本年支出 {formatAmount(spend2025)} 万元的 {fiscalShare.toFixed(2)}%。</p>
              <p className={styles.insightSmall}>这是本年支出中的一个口径，不是当年“财政收入”，也不等于财政补助收入；比例由两项原表数值派生。</p>
              <a href={financePdfPage(final2025.pdfUrl, final2025.refs.fiscalExpend)} target="_blank" rel="noreferrer">核对财政拨款支出决算表 p.{final2025.refs.fiscalExpend} <span aria-hidden="true">↗</span></a>
            </article>
          </div>
        </section>

        <section id="compare" className={styles.boardSection} aria-labelledby="compare-title">
          <div className={styles.sectionHeading}>
            <div>
              <p className={styles.eyebrow}>02 · COMPARE THE SIX</p>
              <h2 id="compare-title">把六所学校放在<span>同一把尺子上</span></h2>
            </div>
            <p className={styles.headingLead}>切换实际／年初、年度与指标，规模、结构、位次即时联动。图上每个金额都附原页。</p>
          </div>
          <FinanceExplorer />
        </section>

        <section id="sources" className={styles.sources} aria-labelledby="sources-title">
          <div className={styles.sectionHeading}>
            <div>
              <p className={styles.eyebrow}>03 · VERIFY AT SOURCE</p>
              <h2 id="sources-title">每个数字，<span>都有原文那一页</span></h2>
            </div>
            <p className={styles.headingLead}>以下为数据底稿自身：六校各 10 份，共 {documentCount} 份政府公开 PDF。展开学校可查发布页与整份文件。</p>
          </div>
          <div className={styles.sourceNotice}>
            <div>
              <strong>官方来源</strong>
              <p>北京市东城区人民政府 · 部门及单位财政信息公示专题。本站只整理公开 PDF，不是学校或政府官方发布渠道。</p>
            </div>
            <a href={financePortalUrl} target="_blank" rel="noreferrer">打开东城区财政信息公示专题 <span aria-hidden="true">↗</span></a>
          </div>
          <div className={styles.sourceGrid}>
            {schoolFinance.schools.map((school, index) => {
              const docs = orderedDocuments(school.id);
              return (
                <details key={school.id} className={styles.sourceGroup} open={index === 0 ? true : undefined}>
                  <summary>
                    <span className={styles.sourceSchool}><i>{String(index + 1).padStart(2, '0')}</i><strong>{school.name}</strong></span>
                    <span className={styles.sourceCount}>{docs.length} 份公开文件</span>
                    <span className={styles.sourceToggle} aria-hidden="true" />
                  </summary>
                  <div className={styles.sourceList}>
                    {docs.map((doc) => (
                      <div className={styles.sourceRow} key={doc.id}>
                        <span className={`${styles.sourceKind} ${doc.kind === 'final' ? styles.kindFinal : styles.kindBudget}`}>{doc.kind === 'final' ? '决算' : '预算'} {doc.year}</span>
                        <span className={styles.sourceTitle}>{doc.title}</span>
                        <span className={styles.sourceDate}>发布 {doc.publishedAt}</span>
                        <span className={styles.sourceActions}>
                          <a href={doc.pdfUrl} target="_blank" rel="noreferrer">PDF <span aria-hidden="true">↗</span></a>
                          <a href={doc.publicationUrl} target="_blank" rel="noreferrer">发布页 <span aria-hidden="true">↗</span></a>
                        </span>
                      </div>
                    ))}
                  </div>
                </details>
              );
            })}
          </div>

          <div className={styles.boundary}>
            <div className={styles.boundaryTitle}><span>读表边界</span><h3>先分清口径，再比较数字</h3></div>
            <div className={styles.boundaryItems}>
              <p><strong>预算 ≠ 决算。</strong>预算是年初安排，可能经调整；决算是年度实际发生数，两者不直接计算为“执行率”。</p>
              <p><strong>全口径 ≠ 财政拨款。</strong>本年收支包含全部纳入决算的收支；财政拨款支出只是其中一个口径，不重复加到总支出。</p>
              <p><strong>原值 ≠ 评价。</strong>规模受办学层次、校舍、项目周期等影响；排名只描述金额。派生比例、差额已单独标明，四舍五入尾差照录原表。</p>
            </div>
          </div>
          <div className={styles.pageFoot}>
            <p><strong>数据核对至 <time dateTime={schoolFinance.meta.checkedAt}>{schoolFinance.meta.checkedAt}</time></strong> · 单位：{schoolFinance.meta.unit}。本页为公开信息整理，不构成审计结论。原始政府文件与本站整理不一致时，以原始文件为准。</p>
            <Link href="/finance/166">查看 166 中学专项复核与差异记录 <span aria-hidden="true">→</span></Link>
          </div>
        </section>
      </div>
    </main>
  );
}
