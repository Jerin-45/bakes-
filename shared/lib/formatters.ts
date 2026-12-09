export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCategoryLabel(category: string): string {
  switch (category) {
    case 'brownies':
      return 'Brownies';
    case 'blondies':
      return 'Blondies';
    case 'assorted-boxes':
      return 'Assorted Boxes';
    default:
      return category;
  }
}

export function calculateDiscountPercentage(
  originalPrice: number | null,
  offerPrice: number
): number | null {
  if (originalPrice === null || originalPrice <= offerPrice || originalPrice <= 0) {
    return null;
  }
  return Math.round(((originalPrice - offerPrice) / originalPrice) * 100);
}

export function calculateUnitGrossProfit(
  offerPrice: number,
  productionCost: number | null
): number | null {
  if (productionCost === null || Number.isNaN(productionCost) || productionCost < 0) {
    return null;
  }
  return Math.round((offerPrice - productionCost) * 100) / 100;
}

export function calculateProfitMarginPercentage(
  offerPrice: number,
  productionCost: number | null
): number | null {
  const profit = calculateUnitGrossProfit(offerPrice, productionCost);
  if (profit === null || offerPrice <= 0) return null;
  return Math.round((profit / offerPrice) * 100);
}
