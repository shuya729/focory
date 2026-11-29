export interface DayCategory {
  key: string;
  color: string;
  label: string;
  maxSeconds: number | null;
}

export interface CalendarDay {
  dayOfMonth: number | null;
  category: DayCategory | null;
}

export interface ArchiveMonth {
  id: string;
  title: string;
  totalSeconds: number;
  weeks: CalendarDay[][];
}

export interface ArchiveRecord {
  startAt: Date;
  endAt: Date;
}
