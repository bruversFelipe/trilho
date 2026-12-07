import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { addDays, addMonths, dateKey, startOfMonth, startOfWeek } from '../utils/date.js';
import WeekView from './WeekView.jsx';
import MonthView from './MonthView.jsx';
import ListView from './ListView.jsx';

/** Week mode's step/anchor depend on `dayCount` (the mobile "dia"/"3 dias"/"semana"
 * density - see DensityPicker): a full week always snaps to Sunday so it reads as
 * "the" week, but the narrower densities step by their own size starting from
 * whatever day is focused, with no week alignment (confirmed behavior, not a bug). */
function stepFor(mode, dayCount) {
  if (mode === 'list') return (d, n) => addDays(d, 7 * n);
  return mode === 'week' ? (d, n) => addDays(d, dayCount * n) : (d, n) => addMonths(d, n);
}

function anchorFor(mode, dayCount) {
  if (mode === 'list') return startOfWeek;
  if (mode !== 'week') return startOfMonth;
  return dayCount === 7 ? startOfWeek : (d) => d;
}

/** Scrolls `container` to the focused day (list layout), to 6am just below the
 * pinned header (week grid - most days start around there) or to the top of
 * `periodEl` (month). */
function scrollToPeriod(container, periodEl, dayKey) {
  const hour = periodEl.querySelector('[data-hour="6"]');
  const target = hour || periodEl.querySelector(`[data-day="${dayKey}"]`) || periodEl;
  // The wrapper is only a box on desktop; on mobile just the day bar is pinned.
  const pinned = hour
    ? periodEl.querySelector('.week-header').offsetHeight || periodEl.querySelector('.week-daybar').offsetHeight
    : 0;
  container.scrollTop += target.getBoundingClientRect().top - container.getBoundingClientRect().top - pinned;
}

export default function CalendarScroller({
  mode,
  focusDate,
  dayCount = 7,
  jumpToken,
  refreshKey,
  onEditTask,
  onToggleComplete,
  onSelectDay,
  onVisiblePeriodChange,
  onCreateAt,
  onAddTodo,
  onMoveTask,
}) {
  // Memoized so effects keyed on these (the intersection observer below) don't tear
  // down and rebuild on every unrelated re-render - only when mode/dayCount actually change.
  const step = useMemo(() => stepFor(mode, dayCount), [mode, dayCount]);
  const anchor = useMemo(() => anchorFor(mode, dayCount), [mode, dayCount]);

  const [periods, setPeriods] = useState(() => {
    const base = anchor(focusDate);
    return [step(base, -1), base, step(base, 1), step(base, 2)];
  });

  const containerRef = useRef(null);
  const contentRef = useRef(null);
  // True from a (re)center until the user touches the calendar: tasks load after the
  // first scroll and grow the days above the target, so it has to be put back.
  const pinnedRef = useRef(true);
  const topSentinelRef = useRef(null);
  const bottomSentinelRef = useRef(null);
  const periodRefs = useRef({});
  const prependAdjustRef = useRef(null);
  const centerKeyRef = useRef(dateKey(anchor(focusDate)));
  const pendingCenterRef = useRef(true); // scroll to the current period once, on mount
  const lastFocusKeyRef = useRef(dateKey(focusDate));
  const lastJumpTokenRef = useRef(jumpToken);
  const lastDayCountRef = useRef(dayCount);

  // Recenter when the caller jumps to a different date (e.g. picking a day in Month view),
  // explicitly asks to jump back to the current period (e.g. the "Hoje" button), or switches
  // the mobile density (dia/3 dias/semana) - even if the date itself didn't change, since we
  // might just be scrolled away from it or the period size itself just changed.
  useEffect(() => {
    const key = dateKey(focusDate);
    const dateChanged = key !== lastFocusKeyRef.current;
    const jumped = jumpToken !== lastJumpTokenRef.current;
    const densityChanged = dayCount !== lastDayCountRef.current;
    if (!dateChanged && !jumped && !densityChanged) return;

    lastFocusKeyRef.current = key;
    lastJumpTokenRef.current = jumpToken;
    lastDayCountRef.current = dayCount;
    const base = anchor(focusDate);
    centerKeyRef.current = dateKey(base);
    pendingCenterRef.current = true;
    pinnedRef.current = true;
    setPeriods([step(base, -1), base, step(base, 1), step(base, 2)]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateKey(focusDate), jumpToken, dayCount, mode]);

  useLayoutEffect(() => {
    if (pendingCenterRef.current && containerRef.current) {
      const target = periodRefs.current[centerKeyRef.current];
      if (target) {
        scrollToPeriod(containerRef.current, target, lastFocusKeyRef.current);
        pendingCenterRef.current = false;
        return;
      }
    }

    if (prependAdjustRef.current != null && containerRef.current) {
      containerRef.current.scrollTop += containerRef.current.scrollHeight - prependAdjustRef.current;
      prependAdjustRef.current = null;
    }
  }, [periods]);

  useEffect(() => {
    const container = containerRef.current;
    const observer = new ResizeObserver(() => {
      const target = periodRefs.current[centerKeyRef.current];
      if (pinnedRef.current && target) scrollToPeriod(container, target, lastFocusKeyRef.current);
    });
    observer.observe(contentRef.current);

    const unpin = () => {
      pinnedRef.current = false;
    };
    const events = ['pointerdown', 'touchstart', 'wheel', 'keydown'];
    events.forEach((name) => container.addEventListener(name, unpin, { passive: true }));

    return () => {
      observer.disconnect();
      events.forEach((name) => container.removeEventListener(name, unpin));
    };
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;

          if (entry.target === bottomSentinelRef.current) {
            setPeriods((prev) => [...prev, step(prev[prev.length - 1], 1)]);
          } else if (entry.target === topSentinelRef.current) {
            setPeriods((prev) => {
              if (prependAdjustRef.current == null) {
                prependAdjustRef.current = container.scrollHeight;
              }
              return [step(prev[0], -1), ...prev];
            });
          }
        }
      },
      { root: container, rootMargin: '200px 0px' }
    );

    if (topSentinelRef.current) observer.observe(topSentinelRef.current);
    if (bottomSentinelRef.current) observer.observe(bottomSentinelRef.current);

    return () => observer.disconnect();
  }, [step]);

  const periodsRef = useRef(periods);
  useEffect(() => {
    periodsRef.current = periods;
  }, [periods]);

  const lastReportedKeyRef = useRef(null);

  // Tells the caller which period is currently at the top of the viewport as the
  // user free-scrolls, so e.g. the goals sidebar can follow along to a future week.
  useEffect(() => {
    if (!onVisiblePeriodChange) return undefined;
    const container = containerRef.current;
    if (!container) return undefined;

    let frame = null;
    function computeActive() {
      frame = null;
      const probeY = container.getBoundingClientRect().top + 4;

      for (const period of periodsRef.current) {
        const el = periodRefs.current[dateKey(period)];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= probeY && rect.bottom > probeY) {
          const key = dateKey(period);
          if (lastReportedKeyRef.current !== key) {
            lastReportedKeyRef.current = key;
            onVisiblePeriodChange(period);
          }
          break;
        }
      }
    }

    function handleScroll() {
      if (frame == null) frame = requestAnimationFrame(computeActive);
    }

    container.addEventListener('scroll', handleScroll, { passive: true });
    computeActive();

    return () => {
      container.removeEventListener('scroll', handleScroll);
      if (frame != null) cancelAnimationFrame(frame);
    };
  }, [onVisiblePeriodChange]);

  const View = { week: WeekView, list: ListView, month: MonthView }[mode];
  const propName = mode === 'month' ? 'monthStart' : 'weekStart';

  return (
    <div className="calendar-scroller" ref={containerRef}>
      <div ref={contentRef}>
      <div ref={topSentinelRef} className="scroll-sentinel" />
      {periods.map((periodStart) => {
        const key = dateKey(periodStart);
        return (
          <div key={key} ref={(el) => (periodRefs.current[key] = el)}>
            <View
              {...{ [propName]: periodStart }}
              dayCount={dayCount}
              refreshKey={refreshKey}
              onEditTask={onEditTask}
              onToggleComplete={onToggleComplete}
              onSelectDay={onSelectDay}
              onCreateAt={onCreateAt}
              onAddTodo={onAddTodo}
              onMoveTask={onMoveTask}
            />
          </div>
        );
      })}
      <div ref={bottomSentinelRef} className="scroll-sentinel" />
      </div>
    </div>
  );
}
