'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from '@/components/Link';
import { glossaryById, type GlossaryEntry } from '@/data/finance-glossary';
import { financePdfPage, schoolFinance } from '@/data/school-finance';
import styles from './Term.module.css';

/** 官方定义出处的原文链接。 */
function officialHref(ref: { sourceId: string; page: number }): string | null {
  const doc = schoolFinance.documents.find((item) => item.id === ref.sourceId);
  if (!doc) return null;
  return financePdfPage(doc.pdfUrl, ref.page);
}

function TermBody({ entry }: { entry: GlossaryEntry }) {
  const href = entry.officialRef ? officialHref(entry.officialRef) : null;
  return (
    <>
      <p className={styles.plain}>{entry.plain}</p>
      {entry.example && <p className={styles.example}>{entry.example}</p>}
      {entry.pitfall && <p className={styles.pitfall}>{entry.pitfall}</p>}
      {entry.official && (
        <p className={styles.official}>
          <span>文件原话</span>
          {entry.official}
          {href && entry.officialRef && (
            <a href={href} target="_blank" rel="noreferrer">
              {entry.officialRef.sourceId} p.{entry.officialRef.page} ↗
            </a>
          )}
        </p>
      )}
      <p className={styles.more}>
        <Link href="/finance#glossary">术语表</Link>
      </p>
    </>
  );
}

/**
 * 术语问号：点一下展开人话解释，再点、点外部、按 Esc 都能关。
 * 桌面端是气泡，移动端是底部面板（由 CSS 决定，这里只管状态）。
 */
export default function Term({ id }: { id: string }) {
  const entry = glossaryById.get(id);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        wrapRef.current?.querySelector('button')?.focus();
      }
    }
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!entry) return null;

  return (
    <span className={styles.wrap} ref={wrapRef}>
      <button
        type="button"
        className={styles.trigger}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`${entry.term}是什么意思`}
        onClick={() => setOpen((value) => !value)}
      >
        ?
      </button>
      {open && (
        <span className={styles.panel} id={panelId} role="note">
          <span className={styles.head}>
            <strong>{entry.term}</strong>
            <button type="button" className={styles.close} aria-label="关闭解释" onClick={() => setOpen(false)}>
              ×
            </button>
          </span>
          <TermBody entry={entry} />
        </span>
      )}
    </span>
  );
}
