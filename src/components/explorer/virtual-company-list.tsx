"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import type { CompanyDetail } from "@/components/company-detail-drawer";
import { CompanyListCard } from "@/components/explorer/company-card";
import { getVirtualRange, type VirtualRange } from "@/lib/utils/virtual-window";

const ESTIMATED_ROW_HEIGHT = 124;
const OVERSCAN = 500;

type Props = {
  companies: CompanyDetail[];
  /** All matching companies, of which `companies` are the ones loaded so far. */
  total?: number;
  /** Called when the rendered window nears the last loaded company and more exist. */
  onEndReached?: () => void;
  /** Shown after the loaded companies while the next page loads or has failed. */
  footer?: ReactNode;
  scrollerRef: RefObject<HTMLDivElement | null>;
  hubName: string;
  selectedId: string | null;
  saved: Set<string>;
  jobCount: (company: CompanyDetail) => number;
  onToggleSave: (id: string) => void;
  onSelect: (company: CompanyDetail) => void;
  onHover: (id: string | null) => void;
  onOpenProfile: () => void;
};

function MeasuredRow({
  company,
  index,
  total,
  onMeasure,
  ...cardProps
}: {
  company: CompanyDetail;
  index: number;
  total: number;
  onMeasure: (id: string, height: number) => void;
} & Pick<Props, "hubName" | "onToggleSave" | "onSelect" | "onHover" | "onOpenProfile"> & {
  jobCount: number;
  selected: boolean;
  saved: boolean;
}) {
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const observer = new ResizeObserver(([entry]) => {
      onMeasure(company.id, entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height);
    });
    observer.observe(row);
    return () => observer.disconnect();
  }, [company.id, onMeasure]);

  return (
    <div ref={rowRef} role="listitem" aria-posinset={index + 1} aria-setsize={total}>
      <CompanyListCard company={company} {...cardProps} />
    </div>
  );
}

export function VirtualCompanyList({
  companies,
  total = companies.length,
  onEndReached,
  footer,
  scrollerRef,
  hubName,
  selectedId,
  saved,
  jobCount,
  onToggleSave,
  onSelect,
  onHover,
  onOpenProfile,
}: Props) {
  const listRef = useRef<HTMLDivElement>(null);
  const heights = useRef(new Map<string, number>());
  const [measurementVersion, setMeasurementVersion] = useState(0);
  const [range, setRange] = useState<VirtualRange>({ start: 0, end: 12 });
  const [focusedId, setFocusedId] = useState<string | null>(null);

  const offsets = useMemo(() => {
    const result = [0];
    for (const company of companies) {
      result.push(result[result.length - 1] + (heights.current.get(company.id) ?? ESTIMATED_ROW_HEIGHT));
    }
    return result;
    // Measurements are stored outside React state to keep individual row observers stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companies, measurementVersion]);

  const onMeasure = useCallback((id: string, height: number) => {
    if (height <= 0 || Math.abs((heights.current.get(id) ?? 0) - height) < 0.5) return;
    heights.current.set(id, height);
    setMeasurementVersion((version) => version + 1);
  }, []);

  useEffect(() => {
    const scroller = scrollerRef.current;
    const list = listRef.current;
    if (!scroller || !list) return;

    let frame = 0;
    let width = scroller.clientWidth;
    const update = () => {
      frame = 0;
      const listTop = scroller.scrollTop + list.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
      const next = getVirtualRange(offsets, scroller.scrollTop - listTop, scroller.clientHeight, OVERSCAN);
      setRange((previous) => previous.start === next.start && previous.end === next.end ? previous : next);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const observer = new ResizeObserver(() => {
      if (scroller.clientWidth !== width) {
        width = scroller.clientWidth;
        heights.current.clear();
        setMeasurementVersion((version) => version + 1);
      }
      schedule();
    });
    observer.observe(scroller);
    scroller.addEventListener("scroll", schedule, { passive: true });
    update();

    return () => {
      observer.disconnect();
      scroller.removeEventListener("scroll", schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [offsets, scrollerRef]);

  const indices = useMemo(() => {
    const visible: number[] = [];
    for (let index = range.start; index < Math.min(range.end, companies.length); index += 1) {
      visible.push(index);
    }
    const focusedIndex = focusedId ? companies.findIndex((company) => company.id === focusedId) : -1;
    if (focusedIndex >= 0 && !visible.includes(focusedIndex)) visible.push(focusedIndex);
    return visible.sort((a, b) => a - b);
  }, [companies, focusedId, range]);

  // Ask for the next page while about a screen of loaded rows remains below the window.
  useEffect(() => {
    if (onEndReached && companies.length < total && range.end >= companies.length - 10) onEndReached();
  }, [companies.length, onEndReached, range.end, total]);

  const moveFocus = (index: number) => {
    const scroller = scrollerRef.current;
    const list = listRef.current;
    if (!scroller || !list || index < 0 || index >= companies.length) return;
    const listTop = scroller.scrollTop + list.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    scroller.scrollTo({ top: listTop + offsets[index] });
    requestAnimationFrame(() => requestAnimationFrame(() => {
      list.querySelector<HTMLElement>(`[data-listing-id="${CSS.escape(companies[index].id)}"]`)?.focus();
    }));
  };

  const rows = indices.map((index, position) => {
    const previousIndex = position === 0 ? 0 : indices[position - 1] + 1;
    const spacer = offsets[index] - offsets[previousIndex];
    const company = companies[index];
    return (
      <div key={company.id}>
        {spacer > 0 && <div aria-hidden="true" style={{ height: spacer }} />}
        <MeasuredRow
          company={company}
          index={index}
          total={total}
          onMeasure={onMeasure}
          hubName={hubName}
          jobCount={jobCount(company)}
          selected={selectedId === company.id}
          saved={saved.has(company.id)}
          onToggleSave={onToggleSave}
          onSelect={onSelect}
          onHover={onHover}
          onOpenProfile={onOpenProfile}
        />
      </div>
    );
  });
  const lastRenderedIndex = indices.length ? indices[indices.length - 1] + 1 : 0;

  return (
    <div
      ref={listRef}
      role="list"
      aria-label={`${hubName} companies`}
      onFocusCapture={(event) => {
        const row = (event.target as HTMLElement).closest<HTMLElement>("[data-listing-id]");
        setFocusedId(row?.dataset.listingId ?? null);
      }}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocusedId(null);
      }}
      onKeyDown={(event) => {
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        const row = (event.target as HTMLElement).closest<HTMLElement>("[data-listing-id]");
        if (!row || event.target !== row) return;
        const index = companies.findIndex((company) => company.id === row.dataset.listingId);
        const next = index + (event.key === "ArrowDown" ? 1 : -1);
        if (next >= 0 && next < companies.length) {
          event.preventDefault();
          moveFocus(next);
        }
      }}
    >
      {rows}
      {lastRenderedIndex < companies.length && (
        <div aria-hidden="true" style={{ height: offsets[companies.length] - offsets[lastRenderedIndex] }} />
      )}
      {footer}
      <div className="h-20 md:h-4" aria-hidden="true" />
    </div>
  );
}
