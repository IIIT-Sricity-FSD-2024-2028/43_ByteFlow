export class Finance {
  id: number;
  revenue: number;
  expenses: {
    labour: number;
    fertilizer: number;
    equipment: number;
    seeds: number;
    water: number;
    others: number;
  };
  expenseCategories: string[];
  createdBy: number;
  createdAt: Date;
  updatedAt: Date;
}
