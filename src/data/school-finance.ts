import raw from './school-finance.json';

/**
 * 六校财政公开数据的页面入口。
 * 金额均为政府 PDF 原表里的十进制字符串；这里只读取、计算展示值，不回写原值。
 * 所有页面链接都由数据库内的物理页码拼出，不能凭记忆补页。
 */
export type FinanceKind = 'budget' | 'final';
export type BudgetAmountKey = 'income' | 'total' | 'basic' | 'project';
export type FinalAmountKey = 'income' | 'expend' | 'basic' | 'project' | 'fiscalExpend';

export interface FinanceRefs {
  income: number;
  total?: number;
  expend?: number;
  basic: number;
  project: number;
  fiscalExpend: number;
}

export interface FinanceYearRow {
  year: number;
  sourceId: string;
  income: string;
  total?: string;
  expend?: string;
  basic: string;
  project: string;
  fiscalExpend: string;
  refs: FinanceRefs;
  pdfUrl: string;
  publicationUrl: string;
}

export interface FinanceDocument {
  id: string;
  schoolId: string;
  year: number;
  kind: FinanceKind;
  title: string;
  publishedAt: string;
  pdfUrl: string;
  publicationUrl: string;
  pageCount: number;
}

export interface FinanceSchool {
  id: string;
  name: string;
  shortName: string;
  unitKind: string;
  budgets: FinanceYearRow[];
  finals: FinanceYearRow[];
  documents: FinanceDocument[];
}

export interface SchoolFinanceData {
  meta: {
    checkedAt: string;
    unit: string;
    budgetYears: number[];
    finalYears: number[];
    schoolCount: number;
    documentCount: number;
  };
  schools: FinanceSchool[];
  documents: FinanceDocument[];
}

export const schoolFinance = raw as unknown as SchoolFinanceData;
export const financePortalUrl = 'https://www.bjdch.gov.cn/ztzl/bmyjsgkzl/index.html';
export const financeColors = ['#155b96', '#0e7490', '#2563a6', '#7c5cbf', '#b7791f', '#2f7d5b'];

export function amountNumber(value: string): number {
  return Number(value.replace(/,/g, ''));
}

export function formatAmount(value: string | number, digits = 2): string {
  const numeric = typeof value === 'number' ? value : amountNumber(value);
  return new Intl.NumberFormat('zh-CN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  }).format(numeric);
}

export function formatSignedPercent(value: number): string {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${Math.abs(value).toFixed(1)}%`;
}

export function financePdfPage(url: string, physicalPage: number): string {
  if (!Number.isInteger(physicalPage) || physicalPage < 1) throw new Error(`无效的PDF物理页码：${physicalPage}`);
  return `${url}#page=${physicalPage}`;
}

export function getSchool(id: string): FinanceSchool {
  const school = schoolFinance.schools.find((item) => item.id === id);
  if (!school) throw new Error(`未知学校：${id}`);
  return school;
}

/** 返回某校某年的排行展示原值；mode=final 取本年决算，budget 取年初预算。 */
export function getAmount(row: FinanceYearRow, mode: FinanceKind, key: 'income' | 'expend' | 'basic' | 'project'): string {
  if (key === 'expend') return mode === 'final' ? row.expend ?? '0' : row.total ?? '0';
  if (key === 'income') return row.income;
  return row[key];
}

/** 图表中使用的指标名；预算表的 total 表示年初支出预算。 */
export const financeMetrics = {
  final: [
    { key: 'expend', label: '本年支出', hint: '本年支出合计（全口径）' },
    { key: 'income', label: '本年收入', hint: '本年收入合计（全口径）' },
    { key: 'basic', label: '基本支出', hint: '本年支出中的人员、公用等日常运转经费' },
    { key: 'project', label: '项目支出', hint: '本年支出中为完成特定任务的项目经费' }
  ],
  budget: [
    { key: 'expend', label: '支出预算', hint: '本年支出预算合计（含按预算安排的结转支出）' },
    { key: 'income', label: '收入预算', hint: '本年收入预算合计' },
    { key: 'basic', label: '基本支出预算', hint: '年初安排的基本支出' },
    { key: 'project', label: '项目支出预算', hint: '年初安排的项目支出' }
  ]
} as const;

export type MetricKey = (typeof financeMetrics)['final'][number]['key'];
