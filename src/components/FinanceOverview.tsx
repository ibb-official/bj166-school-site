import Link from '@/components/Link';
import { financeCheckedAt, financeUnit, formatFinanceAmount, latestFinanceBudget, latestFinanceFinal } from '@/data/finance';

export default function FinanceOverview() {
  const budget = latestFinanceBudget;
  const final = latestFinanceFinal;
  const cards = [
    {
      title: `${budget.year}年初预算`,
      href: '/finance/166#budgets',
      rows: [['支出总预算', budget.total], ['基本支出', budget.basic], ['项目支出', budget.project]]
    },
    {
      title: `${final.year}年度决算`,
      href: '/finance/166#finals',
      rows: [['本年支出', final.expend], ['基本支出', final.basic], ['项目支出', final.project]]
    },
    {
      title: `${final.year}政府采购决算`,
      href: '/finance/166#procurement',
      rows: [['货物采购', final.goods], ['工程采购', final.works], ['服务采购', final.services]]
    }
  ];

  return (
    <section className="topic-section" id="finance" aria-labelledby="finance-heading">
      <div className="sec-title"><h3 id="finance-heading">财政数据</h3><Link className="more" href="/finance">六校总览与原文&gt;&gt;</Link></div>
      <div className="topic-grid">
        {cards.map((card) => (
          <div className="topic-card" key={card.title}>
            <h4><Link href={card.href}>{card.title}</Link></h4>
            <ul>{card.rows.map(([label, value]) => <li key={label}><Link href={card.href}>{label}：<span style={{ whiteSpace: 'nowrap' }}>{formatFinanceAmount(value)}{financeUnit}</span></Link></li>)}</ul>
          </div>
        ))}
        <div className="topic-card">
          <h4><Link href="/finance">六校经费公开总览</Link></h4>
          <ul>
            <li><Link href="/finance#compare">六校五年收支对比</Link></li>
            <li><Link href="/finance#annual">逐年原值与政府原文</Link></li>
            <li><Link href="/finance/166#notes">166中学差异与阅读口径</Link></li>
          </ul>
        </div>
      </div>
      <p className="small-note">上列三卡为166中学最近公开年度，单位：{financeUnit}；展示保留两位小数，原值见详情。另已汇总六所中学五年决算、五年预算，逐项附政府原文页码。预算与决算分年、分口径列示，采购不与本年支出重复相加。166资料核对：{financeCheckedAt}；六校总览核对：2026-12-29。</p>
    </section>
  );
}
