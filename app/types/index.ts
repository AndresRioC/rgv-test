export interface User {
  id: number;
  name: string;
  email: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Expense {
  id: number;
  userId: number;
  amount: number;
  payment: number;
  description: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface BankAccount {
  id: number;
  userId: number;
  accountNumber: string;
  bankName: string;
  createdAt: Date;
  updatedAt: Date;
}
