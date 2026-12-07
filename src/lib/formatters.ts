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
