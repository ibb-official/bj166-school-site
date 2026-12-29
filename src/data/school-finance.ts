import raw from './school-finance.json';

/**
 * 六校财政公开数据的页面入口。
 *
 * 金额一律是政府 PDF 原表里的十进制字符串（可能带千分位逗号）；
 * 这里只读取和计算展示值，不回写、不舍入原值。
 * 所有原文链接都由数据里的物理页码拼出，不能凭记忆补页。
 *
 * 数据由 scripts/extract-finance.py 从 60 份政府 PDF 解析生成，
 * scripts/verify-finance.py 做加和与页码校验。
 */
export type FinanceKind = 'budget' | 'final';

export interface FinanceRefs {
  income: number;
  total?: number;
  expend?: number;
  basic: number;
  project: number;
  fiscalExpend: number | null;
  personnel?: number | null;
  procure?: number | null;
  three?: number | null;
  assets?: number | null;
  projects?: number | null;
  profile?: number | null;
  performance?: number | null;
  education?: number | null;
  threeNote?: number | null;
  procureNote?: number | null;
}

/** 支出功能分类：钱花在哪几类事上。 */
export interface FinanceFunction {
  edu?: string;
  social?: string;
  health?: string;
  housing?: string;
  otherFunction?: string;
}

/** 收入来源：钱从哪来。 */
export interface FinanceIncomeSource {
  fiscalIncome?: string;
  specialAccount?: string;
  upperSubsidy?: string;
  businessIncome?: string;
  operatingIncome?: string;
  otherIncome?: string;
}

export interface FinanceProcurement {
  procTotal?: string;
  procGoods?: string;
  procWorks?: string;
  procServices?: string;
  procSme?: string;
  procMicro?: string;
}

export interface FinanceAssets {
  vehicles?: string;
  bigEquipment?: string;
  bigEquipmentBasis?: string;
  fixedAssets?: string;
}

/** 2026 年各校都有的「后勤保障经费」食堂补助项目。 */
export interface FinanceProject {
  name: string;
  page: number;
  amount?: string;
  people?: string;
  dailyRate?: string;
  days?: string;
  satisfaction?: string;
  costCap?: string;
  costCapUnit?: string;
}

export interface FinanceProfile {
  students?: string;
  staff?: string;
  staffBasis?: string;
  retired?: string;
  cadres?: string;
  sites?: string;
  departments?: string;
  schoolType?: string;
}

export interface FinancePerformance {
  perfProjects?: string;
  perfAmount?: string;
  perfExcellent?: string;
}

/** 文件自述的教育支出年初预算与决算对比。 */
export interface FinanceEducation {
  eduBudget?: string;
  eduActual?: string;
  eduCompletion?: string;
  eduReason?: string;
}

export interface FinanceThreeNote {
  threeActualNote?: string;
  threeBudgetNote?: string;
  threeReason?: string;
  threeVehicles?: string;
  abroadGroups?: string;
  abroadPersons?: string;
  receptionBatches?: string;
}

export interface FinanceProcureNote {
  smeAmount?: string;
  smeShare?: string;
  microAmount?: string;
  microShare?: string;
}

export interface FinanceStage {
  total: string;
  basic: string | null;
  project: string | null;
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
  fiscalIncome?: string;
  fiscalBasic?: string;
  fiscalProject?: string;
  personnel?: string;
  public?: string;
  carry?: string;
  incomeBudget?: string;
  expendBudget?: string;
  grandTotal?: string;
  beginCarry?: string;
  endCarry?: string;
  otherExpend?: string;
  function?: FinanceFunction;
  incomeSource?: FinanceIncomeSource;
  byStage?: Record<string, FinanceStage>;
  fiscalByFunction?: Record<string, string>;
  procurement?: FinanceProcurement;
  threePublic?: string;
  threePublicBudget?: string;
  assets?: FinanceAssets;
  projects?: FinanceProject[];
  profile?: FinanceProfile;
  performance?: FinancePerformance;
  education?: FinanceEducation;
  threeNote?: FinanceThreeNote;
  procureNote?: FinanceProcureNote;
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

/** 公开文本自身不一致的记录，两侧证据都保留。 */
export interface FinanceNote {
  id: string;
  kind: string;
  title: string;
  side_a: string;
  side_b: string;
  assessment: string;
  needed: string;
  refs: { sourceId: string; page: number }[];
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
  notes: FinanceNote[];
}

export const schoolFinance = raw as unknown as SchoolFinanceData;
export const financePortalUrl = 'https://www.bjdch.gov.cn/ztzl/bmyjsgkzl/index.html';
export const HOME_SCHOOL_ID = '166';

export function amountNumber(value: string | number): number {
  return Number(String(value).replace(/,/g, ''));
}

export function formatAmount(value: string | number, digits = 2): string {
  const numeric = typeof value === 'number' ? value : amountNumber(value);
  return new Intl.NumberFormat('zh-CN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  }).format(numeric);
}

/** 金额简写：过万时用「亿」，否则用「万」。仅用于图表轴标签。 */
export function formatWan(value: number): string {
  if (value >= 10000) return `${(value / 10000).toFixed(2)} 亿`;
  return `${Math.round(value).toLocaleString('zh-CN')} 万`;
}

export function formatPercent(value: number, digits = 1): string {
  return `${value.toFixed(digits)}%`;
}

export function formatSignedPercent(value: number, digits = 1): string {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${Math.abs(value).toFixed(digits)}%`;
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

export function getRow(school: FinanceSchool, kind: FinanceKind, year: number): FinanceYearRow | undefined {
  return (kind === 'final' ? school.finals : school.budgets).find((item) => item.year === year);
}

/** 取某校某年的展示金额；mode=final 取本年决算支出，budget 取年初支出预算。 */
export function getAmount(row: FinanceYearRow, mode: FinanceKind, key: 'income' | 'expend' | 'basic' | 'project'): string {
  if (key === 'expend') return mode === 'final' ? row.expend ?? '0' : row.total ?? '0';
  if (key === 'income') return row.income;
  return row[key];
}

/** 金额对应的原文页码；找不到时退到该行主表页，绝不返回 0。 */
export function pageFor(row: FinanceYearRow, mode: FinanceKind, key: string): number | null {
  const refs = row.refs;
  if (key === 'expend') {
    const page = mode === 'final' ? refs.expend ?? refs.total : refs.total;
    return page ?? null;
  }
  if (key === 'income') return refs.income ?? null;
  if (key === 'fiscalExpend') return refs.fiscalExpend ?? null;
  if (key === 'personnel' || key === 'public') return refs.personnel ?? null;
  if (key === 'procure') return refs.procure ?? null;
  if (key === 'three') return refs.three ?? null;
  const page = (refs as unknown as Record<string, number | null | undefined>)[key];
  return typeof page === 'number' && page > 0 ? page : null;
}

/** 图表里可切换的指标。 */
export const financeMetrics = {
  final: [
    { key: 'expend', label: '本年支出', hint: '这一年实际花掉的钱' },
    { key: 'income', label: '本年收入', hint: '这一年实际进账的钱' },
    { key: 'basic', label: '基本支出', hint: '人员工资社保和日常运转经费' },
    { key: 'project', label: '项目支出', hint: '为特定任务安排的专项经费' }
  ],
  budget: [
    { key: 'expend', label: '支出预算', hint: '年初计划要花的钱' },
    { key: 'income', label: '收入预算', hint: '年初预计能进账的钱' },
    { key: 'basic', label: '基本支出预算', hint: '年初安排的人员和日常运转经费' },
    { key: 'project', label: '项目支出预算', hint: '年初安排的专项经费' }
  ]
} as const;

export type MetricKey = (typeof financeMetrics)['final'][number]['key'];

/** 支出功能分类的中文名。 */
export const functionLabels: Record<keyof FinanceFunction, string> = {
  edu: '教育',
  social: '社会保障和就业',
  health: '卫生健康',
  housing: '住房保障',
  otherFunction: '其他'
};

/** 收入来源的中文名。 */
export const incomeSourceLabels: Record<keyof FinanceIncomeSource, string> = {
  fiscalIncome: '财政拨款',
  specialAccount: '财政专户管理资金',
  upperSubsidy: '上级补助',
  businessIncome: '事业收入',
  operatingIncome: '经营收入',
  otherIncome: '其他收入'
};

/** 学段细分的中文名。 */
export const stageLabels: Record<string, string> = {
  小学教育: '小学',
  初中教育: '初中',
  高中教育: '高中',
  其他普通教育支出: '其他普通教育',
  成人高等教育: '成人高等教育',
  其他教育费附加安排的支出: '教育费附加'
};
