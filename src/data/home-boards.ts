// 首页节庆展板机制：预设时间窗内展示特色内容，时间一到自动回到标准首页。
//
// 数据与判定逻辑都在这里，纯函数、不依赖 React，可单独测试。
// 渲染体在 src/components/HomeBoards.tsx 里按 id 注册。
//
// 撤回某个展板：把它 enabled 改为 false（或运行 npm run feature:off），提交推送后整块消失；
// 内容保留在 src/data/home-feature.ts 和 public/images/home-feature/ 中，随时可以重新开启。

export const STANDARD_BOARD_ID = 'standard';
export const DEFAULT_TIME_ZONE = 'Asia/Shanghai';

export type HomeBoard = {
  /** 唯一标识，同时用于 URL 参数 ?board=<id> */
  id: string;
  /** 切换按钮上的名字 */
  label: string;
  /** 主题图标名，见 src/components/BoardIcon.tsx 的 ICONS；留空用默认图标 */
  icon?: string;
  /** 冲突时数值大的优先 */
  priority: number;
  /** 总开关，false 即整块撤回 */
  enabled: boolean;
  /**
   * 起始日（含）。每年重复写 'MM-DD'，只展示一次写 'YYYY-MM-DD'。
   * 例如 '12-29' 配 end '01-01' 表示每年 12-29、30、31 三天全天。
   */
  start: string;
  /** 结束日（不含）。写 '01-01' 即 1 月 1 日 00:00 整失效。 */
  end: string;
  /** 判定用时区，默认上海 */
  timeZone?: string;
};

export const homeBoards: HomeBoard[] = [
  {
    id: '2026-yearend',
    label: '卷首',
    icon: 'lantern',
    priority: 100,
    // 已按 4aadde2（撤下首页卷首置顶区）的意图保持关闭。
    // 重新上线：改为 true（或 npm run boards:on 2026-yearend）后推送。
    enabled: false,
    start: '12-29',
    end: '01-01',
  },
];

/* ---------- 时间判定 ---------- */

const ANNUAL = /^\d{2}-\d{2}$/;
const FULL = /^\d{4}-\d{2}-\d{2}$/;

export type ZonedParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getFormatter(timeZone: string) {
  let formatter = formatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatterCache.set(timeZone, formatter);
  }
  return formatter;
}

/** 取指定时区的墙上时间，避免受访问者本地时区设置影响。 */
export function getZonedParts(date: Date, timeZone: string = DEFAULT_TIME_ZONE): ZonedParts {
  const parts = getFormatter(timeZone).formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes) => {
    const found = parts.find((part) => part.type === type);
    return found ? Number(found.value) : NaN;
  };
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: read('hour') % 24,
    minute: read('minute'),
    second: read('second'),
  };
}

function monthDay(value: string) {
  const [month, day] = value.split('-').map(Number);
  return month * 100 + day;
}

function fullDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return year * 10000 + month * 100 + day;
}

/** 展板当前是否在展示时间窗内。格式非法一律视为不生效，安全回退到标准首页。 */
export function isBoardActive(board: HomeBoard, now: Date): boolean {
  if (!board.enabled) return false;

  const annual = ANNUAL.test(board.start) && ANNUAL.test(board.end);
  const single = FULL.test(board.start) && FULL.test(board.end);
  if (!annual && !single) return false;

  const parts = getZonedParts(now, board.timeZone ?? DEFAULT_TIME_ZONE);
  if (!Number.isFinite(parts.year) || !Number.isFinite(parts.month) || !Number.isFinite(parts.day)) {
    return false;
  }

  if (annual) {
    const current = parts.month * 100 + parts.day;
    const from = monthDay(board.start);
    const to = monthDay(board.end);
    if (from === to) return false; // 空区间
    // 跨年区间（如 12-29 → 01-01）：月份序上 end < start
    return from < to ? current >= from && current < to : current >= from || current < to;
  }

  const current = fullDate(
    `${String(parts.year).padStart(4, '0')}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`
  );
  return current >= fullDate(board.start) && current < fullDate(board.end);
}

/**
 * 排序：priority 降序 → start 较晚者优先 → id 字典序。
 * 后两级只为让结果确定（同一时刻多次计算结果一致），不改变“优先级最高者胜出”。
 */
export function sortBoards(boards: HomeBoard[]): HomeBoard[] {
  return [...boards].sort(
    (a, b) =>
      b.priority - a.priority ||
      b.start.localeCompare(a.start) ||
      a.id.localeCompare(b.id)
  );
}

export function getActiveBoards(boards: HomeBoard[], now: Date): HomeBoard[] {
  return sortBoards(boards.filter((board) => isBoardActive(board, now)));
}

/** 默认展示谁：生效展板中优先级最高的一个；没有则回标准首页。 */
export function getDefaultBoardId(activeBoards: HomeBoard[]): string {
  return activeBoards.length > 0 ? activeBoards[0].id : STANDARD_BOARD_ID;
}
