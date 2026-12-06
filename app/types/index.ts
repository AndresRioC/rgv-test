// Shapes the API sends to the pages. Money travels as a string with two
// decimals ("1250.00") so it never passes through a float.

export interface User {
  id: number;
  name: string;
  email: string;
  createdAt: Date;
  updatedAt: Date;
}

export type PaymentStatus = "PENDING" | "APPROVED" | "MADE" | "CANCELED";

export type Section = "PENDING_APPROVAL" | "APPROVED" | "PARTIALLY_PAID" | "PAID" | "CANCELED";

export const SECTION_LABELS: Record<Section, string> = {
  PENDING_APPROVAL: "Pending approval",
  APPROVED: "Approved",
  PARTIALLY_PAID: "Partially paid",
  PAID: "Paid",
  CANCELED: "Canceled",
};

export const SECTION_ORDER: Section[] = [
  "PENDING_APPROVAL",
  "APPROVED",
  "PARTIALLY_PAID",
  "PAID",
  "CANCELED",
];

export interface BankAccountView {
  id: number;
  name: string;
  balance: string;
  madePaymentCount: number;
  canDelete: boolean;
}

export interface PaymentView {
  id: number;
  expenseId: number;
  amount: string;
  status: PaymentStatus;
  bankAccountName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseView {
  id: number;
  description: string;
  supplier: string;
  amount: string;
  date: string; // YYYY-MM-DD
  payments: PaymentView[];
  section: Section;
  outstandingAmount: string;
  minimumAmount: string;
  activePayment: PaymentView | null;
  canEdit: boolean;
  canDelete: boolean;
  canPay: boolean;
  canCancel: boolean;
  canceledAt: string | null;
}

export interface CanceledPaymentView extends PaymentView {
  expenseDescription: string;
}

export interface ExpensesResponse {
  expenses: ExpenseView[];
  canceledPayments: CanceledPaymentView[];
  availableBalance: string;
}

export interface BankAccountsResponse {
  bankAccounts: BankAccountView[];
  inAccounts: string;
  heldByApproved: string;
  availableBalance: string;
}
