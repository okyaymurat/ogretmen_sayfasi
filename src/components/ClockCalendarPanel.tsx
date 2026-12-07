import { useEffect, useMemo, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import type { NoteItem } from '../types/workspace';

interface ClockCalendarPanelProps {
  selectedDate: string;
  onSelectDate: (dateIso: string) => void;
  notes: NoteItem[];
}

const WEEKDAYS_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const MONTHS_TR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

function toIsoDate(year: number, monthZeroIndexed: number, day: number): string {
  const m = String(monthZeroIndexed + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export function ClockCalendarPanel({
  selectedDate,
  onSelectDate,
  notes,
}: ClockCalendarPanelProps) {
  const [now, setNow] = useState(() => new Date());
  const [viewYear, setViewYear] = useState(() => Number(selectedDate.slice(0, 4)) || new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(
    () => (Number(selectedDate.slice(5, 7)) || new Date().getMonth() + 1) - 1,
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const todayIso = toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());

  const formattedTime = useMemo(() => {
    return new Intl.DateTimeFormat('tr-TR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(now);
  }, [now]);

  const formattedFullDate = useMemo(() => {
    return new Intl.DateTimeFormat('tr-TR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      weekday: 'long',
    }).format(now);
  }, [now]);

  const noteDatesSet = useMemo(() => {
    const set = new Set<string>();
    for (const note of notes) {
      set.add(note.date);
    }
    return set;
  }, [notes]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const mondayBasedStart = (firstDay.getDay() + 6) % 7;
    const cells: Array<{ day: number | null; iso: string | null }> = [];

    for (let i = 0; i < mondayBasedStart; i += 1) {
      cells.push({ day: null, iso: null });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push({
        day,
        iso: toIsoDate(viewYear, viewMonth, day),
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  function handlePrevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function handleNextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function handleJumpToday() {
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    onSelectDate(todayIso);
  }

  return (
    <section
      aria-labelledby="clock-calendar-heading"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between"
    >
      <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Clock className="w-3.5 h-3.5 text-blue-800" aria-hidden="true" />
            <h2 id="clock-calendar-heading">Saat ve Takvim</h2>
          </div>
          <div className="mt-1.5 text-3xl font-bold tracking-tight font-mono tabular-nums text-slate-900">
            {formattedTime}
          </div>
          <p className="mt-1 text-xs text-slate-600">{formattedFullDate}</p>
        </div>

        <button
          type="button"
          onClick={handleJumpToday}
          className="h-9 px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Bugün
        </button>
      </div>

      <div className="pt-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <CalendarIcon className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <span>
              {MONTHS_TR[viewMonth]} {viewYear}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Önceki ay"
              className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Sonraki ay"
              className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center mb-1">
          {WEEKDAYS_TR.map((dayName) => (
            <div key={dayName} className="text-[11px] font-semibold text-slate-500 py-1">
              {dayName}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {calendarCells.map((cell, index) => {
            if (!cell.day || !cell.iso) {
              return <div key={`empty-${index}`} className="h-9" />;
            }

            const isToday = cell.iso === todayIso;
            const isSelected = cell.iso === selectedDate;
            const hasNotes = noteDatesSet.has(cell.iso);

            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => onSelectDate(cell.iso!)}
                aria-label={`${cell.day} ${MONTHS_TR[viewMonth]} ${viewYear}`}
                aria-pressed={isSelected}
                className={`relative h-9 rounded-lg text-xs font-mono tabular-nums transition-colors cursor-pointer flex flex-col items-center justify-center ${
                  isSelected
                    ? 'bg-blue-800 text-white font-semibold'
                    : isToday
                      ? 'bg-blue-50 text-blue-900 font-semibold border border-blue-200'
                      : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>{cell.day}</span>
                {hasNotes && (
                  <span
                    aria-hidden="true"
                    className={`w-3 h-0.5 rounded-full mt-0.5 ${
                      isSelected ? 'bg-white' : 'bg-blue-700'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
