import type { Metadata } from 'next';
import Link from '@/components/Link';
import ChartsPanel from '@/components/finance/ChartsPanel';
import Term from '@/components/finance/Term';
import {
  amountNumber,
  financePdfPage,
  financePortalUrl,
  formatAmount,
  getRow,
  getSchool,
  HOME_SCHOOL_ID,
  schoolFinance,
  type FinanceYearRow
} from '@/data/school-finance';
import { financeGlossary } from '@/data/finance-glossary';
import styles from './finance.module.css';

export const metadata: Metadata = {
  title: '财政数据 · 六校经费公开',
  description:
    '北京市第一六六中学、第二中学、景山学校、东直门中学、第一七一中学、第五中学 2021—2025 年度决算与 2022—2026 年初预算。60 份政府公开文件，每个数字都能回到原文那一页。',
  alternates: { canonical: '/finance' }
};

const home = getSchool(HOME_SCHOOL_ID);
const final2025 = getRow(home, 'final', 2025)!;
const budget2026 = getRow(home, 'budget', 2026)!;
const spend2025 = amountNumber(final2025.expend ?? '0');
const basicShare = (amountNumber(final2025.basic) / spend2025) * 100;
const personnelShare = final2025.personnel ? (amountNumber(final2025.personnel) / spend2025) * 100 : null;

const sixTotal2025 = schoolFinance.schools.reduce((sum, school) => {
  const row = getRow(school, 'final', 2025);
  return sum + (row?.expend ? amountNumber(row.expend) : 0);
}, 0);
const documentCount = schoolFinance.documents.length;

function orderedDocuments(schoolId: string) {
  const docs = getSchool(schoolId).documents;
  return [
    ...docs.filter((doc) => doc.kind === 'final').sort((a, b) => b.year - a.year),
    ...docs.filter((doc) => doc.kind === 'budget').sort((a, b) => b.year - a.year)
  ];
}

function docById(id: string) {
  const doc = schoolFinance.documents.find((item) => item.id === id);
  if (!doc) throw new Error(`未知文件：${id}`);
  return doc;
}

export default function FinancePage() {
  return (
    <main className="main">
      <div className={`wrap ${styles.shell}`}>
        <section className={styles.intro} aria-labelledby="finance-title">
          <h1 id="finance-title" className={styles.title}>六校经费公开</h1>
          <p className={styles.lead}>
            数据来自北京市东城区人民政府公开的预算、决算文件，共 {documentCount} 份，核对至{' '}
            <time dateTime={schoolFinance.meta.checkedAt}>{schoolFinance.meta.checkedAt}</time>。
            点任何一个数字旁边的页码，都能打开政府原文对应那一页。
          </p>

          <div className={styles.figures} aria-label="三个数字">
            <div className={styles.figure}>
              <span className={styles.figureLabel}>
                166 中学 2025 年实际支出<Term id="final" />
              </span>
              <strong className={styles.figureValue}>
                {formatAmount(spend2025)}
                <small>万元</small>
              </strong>
              <a href={financePdfPage(final2025.pdfUrl, final2025.refs.expend ?? 6)} target="_blank" rel="noreferrer">
                p.{final2025.refs.expend} ↗
              </a>
            </div>

            <div className={styles.figure}>
              <span className={styles.figureLabel}>
                166 中学 2026 年初安排<Term id="budget" />
              </span>
              <strong className={styles.figureValue}>
                {formatAmount(budget2026.total ?? '0')}
                <small>万元</small>
              </strong>
              <a href={financePdfPage(budget2026.pdfUrl, budget2026.refs.total ?? 4)} target="_blank" rel="noreferrer">
                p.{budget2026.refs.total} ↗
              </a>
            </div>

            <div className={styles.figure}>
              <span className={styles.figureLabel}>
                六校 2025 年实际支出合计<Term id="derived" />
              </span>
              <strong className={styles.figureValue}>
                {formatAmount(sixTotal2025)}
                <small>万元</small>
              </strong>
              <span className={styles.figureNote}>按六校公开原值相加</span>
            </div>
          </div>

          <p className={styles.summary}>
            166 中学 2025 年支出里，{basicShare.toFixed(1)}% 是维持日常运转的基本支出
            {personnelShare !== null ? `，其中 ${personnelShare.toFixed(1)}% 是人员经费` : ''}。
            <Term id="basic" />
            <Term id="personnel" />
          </p>
        </section>

        <section id="charts" className={styles.section} aria-labelledby="charts-title">
          <h2 id="charts-title" className={styles.sectionTitle}>看图</h2>
          <ChartsPanel />
        </section>

        <section id="ledger" className={styles.section} aria-labelledby="ledger-title">
          <h2 id="ledger-title" className={styles.sectionTitle}>逐年查账</h2>
          <p className={styles.sectionLead}>
            金额保留政府原始小数位。点数字打开东城区政府 PDF 对应页。
            <Term id="page" />
          </p>
          <Ledger />
        </section>

        <section id="profile" className={styles.section} aria-labelledby="profile-title">
          <h2 id="profile-title" className={styles.sectionTitle}>学校情况</h2>
          <p className={styles.sectionLead}>
            只有部分学校在决算里写了人数，没写的不做比较。
          </p>
          <Profile />
        </section>

        <section id="notes" className={styles.section} aria-labelledby="notes-title">
          <h2 id="notes-title" className={styles.sectionTitle}>原文差异</h2>
          <p className={styles.sectionLead}>
            下面几条是公开文件自己前后不一致的地方。两侧证据都保留，不替发布方改写，也不据此下结论。
          </p>
          <ul className={styles.noteList}>
            {schoolFinance.notes.map((note) => (
              <li key={note.id} className={styles.note}>
                <h3>
                  <span className={styles.noteId}>{note.id}</span>
                  {note.title}
                </h3>
                <p>
                  <strong>一侧：</strong>
                  {note.side_a}
                </p>
                <p>
                  <strong>另一侧：</strong>
                  {note.side_b}
                </p>
                <p>
                  <strong>这里怎么用：</strong>
                  {note.assessment}
                </p>
                <p className={styles.noteNeeded}>
                  <strong>还缺什么：</strong>
                  {note.needed}
                </p>
                <p className={styles.noteRefs}>
                  {note.refs.map((ref) => {
                    const doc = docById(ref.sourceId);
                    return (
                      <a key={`${ref.sourceId}-${ref.page}`} href={financePdfPage(doc.pdfUrl, ref.page)} target="_blank" rel="noreferrer">
                        {ref.sourceId} p.{ref.page} ↗
                      </a>
                    );
                  })}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section id="sources" className={styles.section} aria-labelledby="sources-title">
          <h2 id="sources-title" className={styles.sectionTitle}>官方原文</h2>
          <p className={styles.sectionLead}>
            发布方是东城区人民政府。日期是栏目发布页上的日期，不是预算或决算所属年度。
            同一发布页会挂很多单位的附件，请核对学校全称。
          </p>
          <div className={styles.sourceGroups}>
            {schoolFinance.schools.map((school) => {
              const docs = orderedDocuments(school.id);
              return (
                <details key={school.id} className={styles.sourceGroup} open={school.id === HOME_SCHOOL_ID}>
                  <summary>
                    <strong>{school.name}</strong>
                    <span>{docs.length} 份</span>
                  </summary>
                  <ul>
                    {docs.map((doc) => (
                      <li key={doc.id}>
                        <span className={doc.kind === 'final' ? styles.kindFinal : styles.kindBudget}>
                          {doc.kind === 'final' ? '决算' : '预算'} {doc.year}
                        </span>
                        <a href={doc.pdfUrl} target="_blank" rel="noreferrer">
                          {doc.title} ↗
                        </a>
                        <span className={styles.sourceMeta}>
                          发布 {doc.publishedAt} · {doc.pageCount} 页
                        </span>
                        <a className={styles.sourcePage} href={doc.publicationUrl} target="_blank" rel="noreferrer">
                          发布页 ↗
                        </a>
                      </li>
                    ))}
                  </ul>
                </details>
              );
            })}
          </div>
          <p className={styles.portal}>
            <a href={financePortalUrl} target="_blank" rel="noreferrer">
              东城区部门预决算公开专栏 ↗
            </a>
            <Link href="/disclosure">信息公示目录</Link>
          </p>
        </section>

        <section id="glossary" className={styles.section} aria-labelledby="glossary-title">
          <h2 id="glossary-title" className={styles.sectionTitle}>术语表</h2>
          <p className={styles.sectionLead}>
            页面上的问号点开是同一份解释。「文件原话」照录政府决算里的「专业名词解释」，可点开核对。
          </p>
          <dl className={styles.glossary}>
            {financeGlossary.map((entry) => (
              <div key={entry.id} className={styles.glossaryItem}>
                <dt>{entry.term}</dt>
                <dd>
                  <p>{entry.plain}</p>
                  {entry.example && <p className={styles.glossaryExample}>{entry.example}</p>}
                  {entry.pitfall && <p className={styles.glossaryPitfall}>{entry.pitfall}</p>}
                  {entry.official && (
                    <p className={styles.glossaryOfficial}>
                      <span>文件原话</span>
                      {entry.official}
                      {entry.officialRef && (
                        <a
                          href={financePdfPage(docById(entry.officialRef.sourceId).pdfUrl, entry.officialRef.page)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {entry.officialRef.sourceId} p.{entry.officialRef.page} ↗
                        </a>
                      )}
                    </p>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="howto" className={styles.section} aria-labelledby="howto-title">
          <h2 id="howto-title" className={styles.sectionTitle}>怎么读这些数字</h2>
          <ul className={styles.howto}>
            <li>
              <strong>预算不是决算。</strong>
              预算是年初安排，年中可能追加或调整；决算是实际发生数。两者不直接相除算「执行率」。
            </li>
            <li>
              <strong>全口径不等于财政拨款。</strong>
              本年收支包含全部纳入决算的收支，财政拨款支出只是其中一个口径，不能再加一次。
            </li>
            <li>
              <strong>采购额不重复计。</strong>
              政府采购已经包含在本年支出里。合同签订和实际付款还可能跨年。
            </li>
            <li>
              <strong>金额照录原值。</strong>
              原表四舍五入到万元，分项相加可能差 0.01，这是尾差，不是错账。
            </li>
            <li>
              <strong>派生指标只描述金额。</strong>
              占比、差额、倍数是用文件里的数算出来的，不是官方评价；学校规模受办学层次、校舍、项目周期影响。
            </li>
            <li>
              <strong>绩效评价是自评。</strong>
              各校自己给项目打分，全部「优秀」，不是审计结论。
            </li>
          </ul>
          <p className={styles.disclaimer}>
            本页是公开资料整理，不是学校或教育行政部门发布，也不构成审计结论。没取得的文件、最终调整预算、支付流水和验收台账这里都没有。
            原始政府文件与这里不一致时，以原始文件为准。
          </p>
        </section>
      </div>
    </main>
  );
}

/* ── 逐年查账表 ── */
function Ledger() {
  return (
    <div className={styles.ledger}>
      {schoolFinance.schools.map((school) => (
        <details key={school.id} className={styles.ledgerGroup} open={school.id === HOME_SCHOOL_ID}>
          <summary>
            <strong>{school.name}</strong>
            <span>10 份文件</span>
          </summary>

          <div className={styles.tableWrap} tabIndex={0} aria-label={`${school.name}预算明细，可横向滚动`}>
            <table className={styles.table}>
              <caption>年初预算 · 2022—2026（万元）</caption>
              <thead>
                <tr>
                  <th scope="col">年度</th>
                  <th scope="col">收入预算</th>
                  <th scope="col">支出预算</th>
                  <th scope="col">基本支出</th>
                  <th scope="col">项目支出</th>
                  <th scope="col">人员经费</th>
                  <th scope="col">公用经费</th>
                  <th scope="col">三公</th>
                </tr>
              </thead>
              <tbody>
                {school.budgets.map((row) => (
                  <tr key={row.year}>
                    <th scope="row">{row.year}</th>
                    <td><Amount value={row.income} href={pageHref(row, 'income')} /></td>
                    <td><Amount value={row.total} href={pageHref(row, 'total')} /></td>
                    <td><Amount value={row.basic} href={pageHref(row, 'basic')} /></td>
                    <td><Amount value={row.project} href={pageHref(row, 'project')} /></td>
                    <td><Amount value={row.personnel} href={pageHref(row, 'personnel')} /></td>
                    <td><Amount value={row.public} href={pageHref(row, 'personnel')} /></td>
                    <td><Amount value={row.threePublic} href={pageHref(row, 'three')} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={styles.tableWrap} tabIndex={0} aria-label={`${school.name}决算明细，可横向滚动`}>
            <table className={styles.table}>
              <caption>年度决算 · 2021—2025（万元）</caption>
              <thead>
                <tr>
                  <th scope="col">年度</th>
                  <th scope="col">本年收入</th>
                  <th scope="col">本年支出</th>
                  <th scope="col">基本支出</th>
                  <th scope="col">项目支出</th>
                  <th scope="col">人员经费</th>
                  <th scope="col">公用经费</th>
                  <th scope="col">财政拨款支出</th>
                  <th scope="col">政府采购</th>
                  <th scope="col">三公</th>
                </tr>
              </thead>
              <tbody>
                {school.finals.map((row) => (
                  <tr key={row.year}>
                    <th scope="row">{row.year}</th>
                    <td><Amount value={row.income} href={pageHref(row, 'income')} /></td>
                    <td><Amount value={row.expend} href={pageHref(row, 'expend')} /></td>
                    <td><Amount value={row.basic} href={pageHref(row, 'basic')} /></td>
                    <td><Amount value={row.project} href={pageHref(row, 'project')} /></td>
                    <td><Amount value={row.personnel} href={pageHref(row, 'personnel')} /></td>
                    <td><Amount value={row.public} href={pageHref(row, 'personnel')} /></td>
                    <td><Amount value={row.fiscalExpend} href={pageHref(row, 'fiscalExpend')} /></td>
                    <td><Amount value={row.procurement?.procTotal} href={pageHref(row, 'procure')} /></td>
                    <td><Amount value={row.threePublic} href={pageHref(row, 'three')} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className={styles.ledgerNote}>
            人员经费、公用经费取自财政拨款基本支出表，是财政拨款口径；「三公」为实际支出。
            <Term id="fullscope" />
            <Term id="procurement" />
          </p>
        </details>
      ))}
    </div>
  );
}

function pageHref(row: FinanceYearRow, key: string): string | null {
  const page = (row.refs as unknown as Record<string, number | null | undefined>)[key];
  return typeof page === 'number' && page > 0 ? financePdfPage(row.pdfUrl, page) : null;
}

function Amount({ value, href }: { value?: string; href: string | null }) {
  if (!value) return <span className={styles.na}>未取得</span>;
  const text = formatAmount(value);
  if (!href) return <span title={`完整精度：${value} 万元`}>{text}</span>;
  return (
    <a className={styles.amount} href={href} target="_blank" rel="noreferrer" title={`完整精度：${value} 万元`}>
      {text}
      <span aria-hidden="true">↗</span>
    </a>
  );
}

/* ── 学校画像 ── */
function Profile() {
  const rows = schoolFinance.schools
    .map((school) => ({ school, row: getRow(school, 'final', 2025) }))
    .filter(({ row }) => row && (row.profile || row.assets || row.performance));

  return (
    <div className={styles.profileGrid}>
      {rows.map(({ school, row }) => {
        const profile = row?.profile ?? {};
        const assets = row?.assets ?? {};
        const perf = row?.performance ?? {};
        return (
          <article key={school.id} className={styles.profileCard}>
            <h3>{school.name}</h3>
            <dl>
              {profile.schoolType && (
                <div>
                  <dt>办学类型</dt>
                  <dd>{profile.schoolType}</dd>
                </div>
              )}
              {profile.students && (
                <div>
                  <dt>学生</dt>
                  <dd>{profile.students} 人</dd>
                </div>
              )}
              {profile.staff && (
                <div>
                  <dt>{profile.staffBasis ?? '教职工'}</dt>
                  <dd>{profile.staff} 人</dd>
                </div>
              )}
              {profile.retired && (
                <div>
                  <dt>退休</dt>
                  <dd>{profile.retired} 人</dd>
                </div>
              )}
              {profile.cadres && (
                <div>
                  <dt>离休</dt>
                  <dd>{profile.cadres} 人</dd>
                </div>
              )}
              {profile.sites && (
                <div>
                  <dt>校址</dt>
                  <dd>{profile.sites} 处</dd>
                </div>
              )}
              {assets.vehicles && (
                <div>
                  <dt>公务用车</dt>
                  <dd>{assets.vehicles} 台</dd>
                </div>
              )}
              {assets.bigEquipment && (
                <div>
                  <dt>设备（{assets.bigEquipmentBasis ?? '100万元以上'}）</dt>
                  <dd>{assets.bigEquipment} 台套</dd>
                </div>
              )}
              {perf.perfProjects && (
                <div>
                  <dt>自评项目<Term id="performance" /></dt>
                  <dd>
                    {perf.perfProjects} 个
                    {perf.perfAmount ? ` · ${formatAmount(perf.perfAmount)} 万元` : ''}
                  </dd>
                </div>
              )}
            </dl>
            {row?.refs.profile && (
              <a className={styles.profileLink} href={financePdfPage(row.pdfUrl, row.refs.profile)} target="_blank" rel="noreferrer">
                单位基本情况 p.{row.refs.profile} ↗
              </a>
            )}
          </article>
        );
      })}
    </div>
  );
}
