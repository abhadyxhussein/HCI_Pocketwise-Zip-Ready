export type EntryType = 'expense' | 'income';

export interface Entry {
  id: string;
  title: string;
  category: string;
  amount: number;
  date: string;
  type: EntryType;
  recurring: boolean;
}

export interface Budget {
  id: string;
  category: string;
  limit: number;
  color: string;
}

export interface Goal {
  id: string;
  title: string;
  target: number;
  saved: number;
  due: string;
  icon: string;
}

export interface AppData {
  entries: Entry[];
  budgets: Budget[];
  goals: Goal[];
}
