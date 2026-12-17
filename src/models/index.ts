// Modele danych – zgodne z istniejącą strukturą Firebase Realtime Database.
// Nie zmieniamy nazw pól ani ścieżek, aby zachować kompatybilność z danymi.

export interface AppExpense {
  id: string;
  name: string;
  amount: number;
  date: string;
  category: string;
  description?: string;
  store?: string;
  receiptId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppIncome {
  id: string;
  source: string;
  date: string;
  amount: number;
  category: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppReceipt {
  id: string;
  store: string;
  date: string;
  total: number;
  category: string;
  items: string;
  description?: string;
  imageUrl?: string;
  fileId?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  createdAt: string;
  updatedAt: string;
  linkedExpenseId?: string;
}

export interface AppDocument {
  id: string;
  name: string;
  type: string;
  date: string;
  warrantyEnd?: string;
  description?: string;
  fileId?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  createdAt: string;
  updatedAt: string;
}

export interface AppMedia {
  id: string;
  type: string;
  date: string;
  periodFrom?: string;
  periodTo?: string;
  amount: number;
  category: string;
  description?: string;
  fileId?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  createdAt: string;
  updatedAt: string;
}

export interface AppGoal {
  id: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  targetDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppDebt {
  id: string;
  name: string;
  totalAmount: number;
  remainingAmount: number;
  payments: Array<{ amount: number; date: string; id: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface AppCategory {
  id: string;
  name: string;
  type: "expense" | "income";
  createdAt: string;
  updatedAt: string;
}

export interface AppFile {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl: string;
  createdAt: string;
}

export interface AppSettings {
  monthlyLimit?: number;
  sidebarCollapsed?: boolean;
  updatedAt?: string;
}

export type DbRecord =
  | AppExpense
  | AppIncome
  | AppReceipt
  | AppDocument
  | AppMedia
  | AppGoal
  | AppDebt
  | AppSettings
  | AppCategory
  | AppFile;