import accountArchive from './wechat-2026.json';
import accountArchiveHistory from './wechat-archive.json';
import attachedArchive from './wechat-attached.json';

export const schoolMap = {
  title: '北京市第一六六中学（灯市口校区）',
  url: 'https://map.beijing.gov.cn/place?categoryId=zx&placeId=684a86b0f8f52a79c0ac892c',
  publisher: '北京12345服务导图·市教委数据',
  date: '2025-06-12'
};

export const schoolAccount = {
  name: '北京市第166中学',
  certifiedEntity: '北京市第一六六中学',
  introduction: '北京市第166中学微言视角话教育。',
  checkedAt: '2026-12-29',
  historyFrom: '2016-05',
  historyCheckedAt: '2026-11-01'
};

export interface AccountUpdate {
  date: string;
  displayDate: string;
  title: string;
}

// 2026年条目据微信历史目录整理（1—10月核对于2026-10-26，12-29补采10-27至12-24的31条）；
// 2016—2025年条目据2026-11-01公开索引补充，仅核对标题与推送日期。已核读正文的推送另整理为新闻中心报道。
// displayDate 尽量保留微信侧的相对或绝对时间显示供回查。
export const accountUpdates: AccountUpdate[] = [...accountArchive, ...accountArchiveHistory]
  .sort((a, b) => b.date.localeCompare(a.date));
export const accountMonths = [...new Set(accountUpdates.map((item) => item.date.slice(0, 7)))].sort().reverse();
export const accountYears = [...new Set(accountUpdates.map((item) => item.date.slice(0, 4)))].sort().reverse();

// 附属校尉胡同小学公众号：与本校账号分开维护，仅整理标题与推送日期，未核读正文。
export const attachedAccount = {
  name: '北京第166中学附属校尉胡同小学',
  certifiedEntity: '北京市第一六六中学附属校尉胡同小学',
  checkedAt: '2026-11-01'
};

export const attachedUpdates: AccountUpdate[] = [...attachedArchive]
  .sort((a, b) => b.date.localeCompare(a.date));
export const attachedMonths = [...new Set(attachedUpdates.map((item) => item.date.slice(0, 7)))].sort().reverse();
export const attachedYears = [...new Set(attachedUpdates.map((item) => item.date.slice(0, 4)))].sort().reverse();

export const policySources = [
  {
    title: '义务教育课程方案和课程标准（2022年版）',
    publisher: '教育部',
    date: '2022-04',
    url: 'https://hudong.moe.gov.cn/srcsite/A26/s8001/202204/t20220420_619921.html',
    summary: '义务教育阶段课程设置与学科课程标准的官方文件入口。'
  },
  {
    title: '教育强国建设规划纲要（2024—2035年）',
    publisher: '中共中央、国务院／教育部公开文本',
    date: '2025-01-19',
    url: 'https://hudong.moe.gov.cn/jyb_xxgk/moe_1777/moe_1778/202501/t20250119_1176193.html',
    summary: '教育强国建设的总体部署，涉及立德树人、基础教育和教育改革等方面。'
  },
  {
    title: '教育部部署开展义务教育阶段科学教育“做中学”领航行动',
    publisher: '教育部',
    date: '2026-08-04',
    url: 'https://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202608/t20260804_1446039.html',
    summary: '关注科学探究与实践活动，为阅读学校科学教育报道提供政策背景。'
  },
  {
    title: '“做中学”京版方案发布 科学教育贯通培养可向高中阶段延伸',
    publisher: '首都之窗·北京日报',
    date: '2026-09-19',
    url: 'https://www.beijing.gov.cn/fuwu/bmfw/sy/jrts/202609/t20260919_4871059.html',
    summary: '北京市科学教育“做中学”的政策背景，适用范围为全市，不作为学校实施细则。'
  },
  {
    title: '全链条培育科学少年！东城发布2026年科学教育任务清单',
    publisher: '东城区人民政府',
    date: '2026-03-25',
    url: 'https://www.bjdch.gov.cn/ywdt/dcyw/202603/t20260325_4565931.html',
    summary: '东城区2026年科学教育工作的公开部署，供了解区域教育背景。'
  }
];
