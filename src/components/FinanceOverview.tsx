import Link from '@/components/Link';
import { amountNumber, formatAmount, getRow, getSchool, HOME_SCHOOL_ID, schoolFinance } from '@/data/school-finance';

export default function FinanceOverview() {
  const home = getSchool(HOME_SCHOOL_ID);
  const final = getRow(home, 'final', 2025)!;
  const budget = getRow(home, 'budget', 2026)!;
  const procurement = final.procurement ?? {};

  const sixTotal = schoolFinance.schools.reduce((sum, school) => {
    const row = getRow(school, 'final', 2025);
    return sum + (row?.expend ? amountNumber(row.expend) : 0);
  }, 0);

  const cards = [
    {
      title: '2025 年实际支出',
      href: '/finance#charts',
      rows: [['本年支出', final.expend ?? '0'], ['基本支出', final.basic], ['项目支出', final.project]]
    },
    {
      title: '2026 年初安排',
      href: '/finance#charts',
      rows: [['支出预算', budget.total ?? '0'], ['基本支出', budget.basic], ['项目支出', budget.project]]
    },
    {
      title: '2025 年政府采购',
      href: '/finance#ledger',
      rows: [
        ['货物', procurement.procGoods ?? '0'],
        ['工程', procurement.procWorks ?? '0'],
        ['服务', procurement.procServices ?? '0']
      ]
    }
  ];

  return (
    <section className="topic-section" id="finance" aria-labelledby="finance-heading">
      <div className="sec-title">
        <h3 id="finance-heading">财政数据</h3>
        <Link className="more" href="/finance">六校经费公开&gt;&gt;</Link>
      </div>
      <div className="topic-grid">
        {cards.map((card) => (
          <div className="topic-card" key={card.title}>
            <h4><Link href={card.href}>{card.title}</Link></h4>
            <ul>
              {card.rows.map(([label, value]) => (
                <li key={label}>
                  <Link href={card.href}>
                    {label}：<span style={{ whiteSpace: 'nowrap' }}>{formatAmount(value)} 万元</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="topic-card">
          <h4><Link href="/finance">六校经费公开</Link></h4>
          <ul>
            <li><Link href="/finance#charts">六校五年走势与支出构成</Link></li>
            <li><Link href="/finance#ledger">逐年原值与政府原文</Link></li>
            <li><Link href="/finance#notes">原文差异与阅读口径</Link></li>
          </ul>
        </div>
      </div>
      <p className="small-note">
        前三张卡是 166 中学的数字，单位万元。六校 2025 年实际支出合计 {formatAmount(sixTotal)} 万元。
        预算与决算分年分口径列示，采购已包含在本年支出里，不重复相加。资料核对：{schoolFinance.meta.checkedAt}。
      </p>
    </section>
  );
}
