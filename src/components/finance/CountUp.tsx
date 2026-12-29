'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './charts.module.css';

/**
 * 数字滚动：进入视口后从 0 滚到目标值。
 * 服务端渲染直接输出最终值，爬虫和禁用 JS 时都能读到正确数字；
 * 客户端挂载后才启动动画。减少动效时不做动画。
 */
export default function CountUp({
  value,
  digits = 2,
  duration = 900
}: {
  value: number;
  digits?: number;
  duration?: number;
}) {
  const [display, setDisplay] = useState(value);
  const ref = useRef<HTMLSpanElement>(null);
  const started = useRef(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || started.current) return;
        started.current = true;
        const from = 0;
        const start = performance.now();
        let frame = 0;
        const step = (now: number) => {
          const progress = Math.min(1, (now - start) / duration);
          // ease-out cubic
          const eased = 1 - Math.pow(1 - progress, 3);
          setDisplay(from + (value - from) * eased);
          if (progress < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
      },
      { threshold: 0.2 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [value, duration]);

  return (
    <span className={styles.count} ref={ref}>
      {display.toLocaleString('zh-CN', { minimumFractionDigits: digits, maximumFractionDigits: digits })}
    </span>
  );
}
