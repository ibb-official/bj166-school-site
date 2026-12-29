/**
 * 展板主题图标。
 * 用内联 SVG 而不是 emoji：emoji 在不同系统上渲染差别大，尺寸和配色也压不住。
 * 新增图标时在 ICONS 里登记，展板数据里用 icon 字段引用。
 */

type IconProps = { size?: number; className?: string };

function Lantern({ size = 28, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {/* 提梁 */}
      <path d="M24 2v4" stroke="#f3cf8a" strokeWidth="2" strokeLinecap="round" />
      {/* 上盖 */}
      <rect x="17" y="6" width="14" height="4" rx="1.5" fill="#f3cf8a" />
      {/* 灯身 */}
      <ellipse cx="24" cy="22" rx="15" ry="13" fill="#d92b2b" />
      {/* 灯骨 */}
      <ellipse cx="24" cy="22" rx="9" ry="13" stroke="#f3cf8a" strokeWidth="1.2" opacity=".75" />
      <ellipse cx="24" cy="22" rx="3.5" ry="13" stroke="#f3cf8a" strokeWidth="1.2" opacity=".75" />
      {/* 高光 */}
      <ellipse cx="17" cy="17" rx="3" ry="4.5" fill="#fff" opacity=".22" />
      {/* 下盖 */}
      <rect x="17" y="34" width="14" height="4" rx="1.5" fill="#f3cf8a" />
      {/* 流苏 */}
      <path d="M24 38v8M20.5 38v6M27.5 38v6" stroke="#f3cf8a" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function Sparkle({ size = 28, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path
        d="M24 4l4.6 13.4L42 22l-13.4 4.6L24 40l-4.6-13.4L6 22l13.4-4.6L24 4z"
        fill="#f3cf8a"
        stroke="#d92b2b"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const ICONS: Record<string, (props: IconProps) => React.ReactElement> = {
  lantern: Lantern,
  sparkle: Sparkle,
};

/** 展板未指定图标或图标名未登记时的兜底。 */
export default function BoardIcon({ name, size, className }: IconProps & { name?: string }) {
  const Icon = (name && ICONS[name]) || Sparkle;
  return <Icon size={size} className={className} />;
}
