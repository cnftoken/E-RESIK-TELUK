export function formatRupiah(amount: bigint | number): string {
  const num = typeof amount === 'bigint' ? Number(amount) : amount;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatRupiahCompact(amount: bigint | number): string {
  const num = typeof amount === 'bigint' ? Number(amount) : amount;
  if (num >= 1_000_000_000) {
    return `Rp ${(num / 1_000_000_000).toFixed(1)}M`;
  }
  if (num >= 1_000_000) {
    return `Rp ${(num / 1_000_000).toFixed(1)}Jt`;
  }
  if (num >= 1_000) {
    return `Rp ${(num / 1_000).toFixed(1)}Rb`;
  }
  return `Rp ${num}`;
}

export function parseRupiah(input: string): bigint {
  const cleaned = input.replace(/[^\d]/g, '');
  return BigInt(cleaned || '0');
}

export function toRupiahBigInt(amount: bigint | number | string): bigint {
  if (typeof amount === 'string') {
    return parseRupiah(amount);
  }
  if (typeof amount === 'bigint') {
    return amount;
  }
  return BigInt(Math.round(amount));
}

export function addRupiah(...amounts: Array<bigint | number>): bigint {
  return amounts.reduce((sum: bigint, a: bigint | number) => sum + toRupiahBigInt(a), 0n);
}

export function subtractRupiah(minuend: bigint | number, subtrahend: bigint | number): bigint {
  return toRupiahBigInt(minuend) - toRupiahBigInt(subtrahend);
}

export function multiplyRupiah(amount: bigint | number, multiplier: number): bigint {
  const result = Number(toRupiahBigInt(amount)) * multiplier;
  return BigInt(Math.round(result));
}

export function divideRupiah(amount: bigint | number, divisor: number): bigint {
  const result = Number(toRupiahBigInt(amount)) / divisor;
  return BigInt(Math.round(result));
}

export function calculatePercentage(amount: bigint | number, percent: number): bigint {
  const result = (Number(toRupiahBigInt(amount)) * percent) / 100;
  return BigInt(Math.round(result));
}

export function roundRupiah(amount: bigint | number, unit: number = 100): bigint {
  const num = Number(toRupiahBigInt(amount));
  return BigInt(Math.round(num / unit) * unit);
}

export const RUPIAH_ZERO = 0n;
export const RUPIAH_ONE = 1n;
