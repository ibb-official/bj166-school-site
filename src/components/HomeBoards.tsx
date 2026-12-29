'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import BoardIcon from '@/components/BoardIcon';
import HomeFeature from '@/components/HomeFeature';
import {
  DEFAULT_TIME_ZONE,
  STANDARD_BOARD_ID,
  getActiveBoards,
  getDefaultBoardId,
  getZonedParts,
  homeBoards,
  type HomeBoard,
} from '@/data/home-boards';

/** 展板 id → 渲染体。新增展板时在这里登记。 */
const boardRenderers: Record<string, () => ReactNode> = {
  '2026-yearend': () => <HomeFeature />,
};

const STORAGE_KEY = 'bj166:home-board';
const STANDARD_LABEL = '标准首页';
/** 客户端时钟与服务器相差超过这个值就放弃展板，回退标准首页。 */
const CLOCK_SKEW_LIMIT = 24 * 60 * 60 * 1000;

function readBoardParam(): string | null {
  try {
    return new URLSearchParams(window.location.search).get('board');
  } catch {
    return null;
  }
}

/** 仅开发环境可用：?boardTime=2026-12-30T23:59 覆盖当前时间，便于本地验收边界。 */
function readNow(): Date {
  if (process.env.NODE_ENV === 'production') return new Date();
  try {
    const raw = new URLSearchParams(window.location.search).get('boardTime');
    if (!raw) return new Date();
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  } catch {
    return new Date();
  }
}

function readStored(): string | null {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStored(id: string) {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, id);
  } catch {
    /* 隐私模式下 sessionStorage 不可写，忽略即可 */
  }
}

/** 用服务器 Date 响应头校准本地时钟；请求失败时按本地时钟继续。 */
async function isClockTrustworthy(): Promise<boolean> {
  try {
    const response = await fetch(window.location.pathname, { method: 'HEAD', cache: 'no-store' });
    const header = response.headers.get('date');
    if (!header) return true;
    const serverTime = new Date(header).getTime();
    if (Number.isNaN(serverTime)) return true;
    return Math.abs(serverTime - Date.now()) <= CLOCK_SKEW_LIMIT;
  } catch {
    return true;
  }
}

/**
 * 访问者是否来自北京网段。
 * 请求失败或返回异常时一律按「非北京」处理，即默认展开展板——
 * 宁可多展示，也不要因为接口抖动把展板藏起来。
 */
async function isBeijingVisitor(): Promise<boolean> {
  try {
    const response = await fetch('/api/board-net', { cache: 'no-store' });
    if (!response.ok) return false;
    const data = (await response.json()) as { beijing?: unknown };
    return data?.beijing === true;
  } catch {
    return false;
  }
}

type Tab = { id: string; label: string; icon?: string };

/**
 * 首页展板容器。
 *
 * 服务端始终渲染标准首页（children），所以静态预渲染的 HTML、搜索引擎快照、
 * 以及关闭 JS 的访问者看到的都是标准首页；展板只在浏览器端按时间窗判定后替换上去。
 *
 * 默认展示哪个由三件事决定：URL 参数 > 本次会话的显式选择 > 网段（北京的默认收起，其余默认展开）。
 */
export default function HomeBoards({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<HomeBoard[]>([]);
  const [selected, setSelected] = useState<string>(STANDARD_BOARD_ID);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  /** 按时间窗重算生效展板；已选展板若已过期则回落到默认（优先级最高者）。 */
  const refresh = useCallback((preferred?: string | null) => {
    const boards = getActiveBoards(homeBoards, readNow());
    setActive(boards);
    const ids = new Set(boards.map((board) => board.id));
    const wanted = preferred ?? readStored();
    const next = wanted && (wanted === STANDARD_BOARD_ID || ids.has(wanted)) ? wanted : getDefaultBoardId(boards);
    setSelected(next);
    return next;
  }, []);

  useEffect(() => {
    let cancelled = false;
    const boards = getActiveBoards(homeBoards, readNow());

    // 没有生效展板时不必查网段也不必校准时钟，标准首页访问者零额外请求。
    if (boards.length === 0) {
      setActive([]);
      setSelected(STANDARD_BOARD_ID);
      return;
    }

    // URL 参数和本次会话的显式选择优先于网段默认，无需等待网络请求。
    const explicitChoice = readBoardParam() ?? readStored();
    if (explicitChoice) {
      const ids = new Set(boards.map((board) => board.id));
      if (explicitChoice === STANDARD_BOARD_ID || ids.has(explicitChoice)) {
        setActive(boards);
        setSelected(explicitChoice);
        if (readBoardParam()) writeStored(explicitChoice);
        return;
      }
    }

    // 无显式选择：查网段与时钟后再决定默认展示谁。
    void Promise.all([isBeijingVisitor(), isClockTrustworthy()]).then(([beijing, trusted]) => {
      if (cancelled) return;
      if (!trusted) {
        setActive([]);
        setSelected(STANDARD_BOARD_ID);
        return;
      }
      const chosen = beijing ? STANDARD_BOARD_ID : getDefaultBoardId(boards);
      setActive(boards);
      // 北京访客默认收起，不写入 sessionStorage：下次进来仍按网段重新判断。
      setSelected(chosen);
    });

    return () => {
      cancelled = true;
    };
  }, [refresh]);

  // 页面跨过零点时重算，让展板到点自动撤下，不必刷新。
  useEffect(() => {
    if (active.length === 0) return;
    const parts = getZonedParts(new Date(), DEFAULT_TIME_ZONE);
    const msToMidnight =
      ((24 - parts.hour) * 3600 + (60 - parts.minute) * 60 + (60 - parts.second)) * 1000;
    const timer = window.setTimeout(() => refresh(readStored()), msToMidnight + 1000);
    return () => window.clearTimeout(timer);
  }, [active, refresh]);

  const choose = useCallback((id: string) => {
    setSelected(id);
    writeStored(id);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('board', id);
      window.history.replaceState(null, '', url);
    } catch {
      /* 改不了地址栏也不影响切换 */
    }
  }, []);

  const tabs: Tab[] = useMemo(
    () => [
      ...active.map((board) => ({ id: board.id, label: board.label, icon: board.icon })),
      { id: STANDARD_BOARD_ID, label: STANDARD_LABEL },
    ],
    [active]
  );

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const index = tabs.findIndex((tab) => tab.id === selected);
    const next = tabs[(index + step + tabs.length) % tabs.length];
    choose(next.id);
    tabRefs.current[next.id]?.focus();
  };

  // 服务端与首帧：标准首页，不渲染切换条（无生效展板时也不渲染）。
  if (active.length === 0) return <>{children}</>;

  const renderBoard = boardRenderers[selected];
  const showStandard = selected === STANDARD_BOARD_ID || !renderBoard;
  // 收起时露出的入口：默认展板（优先级最高者）的主题图标
  const primary = active[0];

  return (
    <>
      <div className="board-switch" role="tablist" aria-label="首页展板切换" onKeyDown={onKeyDown}>
        <div className="wrap board-switch__inner">
          <span className="board-switch__hint">展板</span>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              ref={(node) => {
                tabRefs.current[tab.id] = node;
              }}
              type="button"
              role="tab"
              id={`board-tab-${tab.id}`}
              aria-selected={tab.id === selected}
              aria-controls={`board-panel-${tab.id}`}
              tabIndex={tab.id === selected ? 0 : -1}
              className={tab.id === selected ? 'board-switch__tab is-on' : 'board-switch__tab'}
              onClick={() => choose(tab.id)}
            >
              {tab.icon ? <BoardIcon name={tab.icon} size={18} className="board-switch__icon" /> : null}
              {tab.label}
            </button>
          ))}
        </div>
      </div>
      {showStandard ? (
        <div id={`board-panel-${STANDARD_BOARD_ID}`} role="tabpanel" aria-labelledby={`board-tab-${STANDARD_BOARD_ID}`}>
          {children}
          {/* 收起状态下的返回入口：点主题图标回到展板 */}
          <button
            type="button"
            className="board-dock"
            onClick={() => choose(primary.id)}
            aria-label={`回到「${primary.label}」展板`}
            title={`回到「${primary.label}」展板`}
          >
            <BoardIcon name={primary.icon} size={34} />
          </button>
        </div>
      ) : (
        <div
          id={`board-panel-${selected}`}
          role="tabpanel"
          aria-labelledby={`board-tab-${selected}`}
          className="board-panel"
        >
          {renderBoard()}
        </div>
      )}
    </>
  );
}
