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
  fileId?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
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
  fileId?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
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
  amount?: number;
  category?: string;
  warrantyEnd?: string;
  description?: string;
  fileId?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  linkedExpenseId?: string;
  linkedBillId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppMedia {
  id: string;
  type: string;
  supplier?: string;
  date: string;
  periodFrom?: string;
  periodTo?: string;
  paymentDueDate?: string;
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
  creditor?: string;
  totalAmount: number;
  remainingAmount: number;
  startDate?: string;
  plannedEndDate?: string;
  description?: string;
  payments: Array<{ amount: number; date: string; id: string }>;
  installments: Array<{
    id: string;
    number: number;
    amount: number;
    dueDate: string;
    status: "oczekuje" | "zapłacona" | "zaległa";
    paidDate?: string;
    description?: string;
  }>;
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