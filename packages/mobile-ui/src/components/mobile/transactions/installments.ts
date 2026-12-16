export type InstallmentInfo = {
  groupId: string;
  current: number;
  total: number;
};

const INSTALLMENT_MARKER = /\[installment:([a-zA-Z0-9_-]+):(\d+)\/(\d+)\]/;

export function parseInstallmentInfo(
  notes: string | null | undefined,
): InstallmentInfo | null {
  if (!notes) {
    return null;
  }
  const match = notes.match(INSTALLMENT_MARKER);
  if (!match) {
    return null;
  }
  const current = Number.parseInt(match[2], 10);
  const total = Number.parseInt(match[3], 10);
  if (!Number.isInteger(current) || !Number.isInteger(total) || total < 2) {
    return null;
  }
  return { groupId: match[1], current, total };
}

export function addInstallmentMarker(
  notes: string | undefined,
  groupId: string,
  current: number,
  total: number,
) {
  const cleanNotes = stripInstallmentMetadata(notes);
  const marker = `[installment:${groupId}:${current}/${total}]`;
  return [cleanNotes, marker].filter(Boolean).join(' ');
}

export function stripInstallmentMetadata(notes: string | null | undefined) {
  if (!notes) {
    return '';
  }
  return notes
    .replace(INSTALLMENT_MARKER, '')
    .replace(/\s*[·•]\s*\d+\/\d+\s*installments?\.?\s*$/i, '')
    .replace(/\s*[·•]\s*\d+\/\d+\s*parcelas\.?\s*$/i, '')
    .replace(/\s+\d+\/\d+\s*parcelas\.?\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getInstallmentLabel(info: InstallmentInfo | null) {
  return info ? `(${info.current}/${info.total})` : '';
}

function dateForMonth(year: number, month: number, day: number) {
  const monthIndex = year * 12 + month - 1;
  const normalizedYear = Math.floor(monthIndex / 12);
  const normalizedMonth = (((monthIndex % 12) + 12) % 12) + 1;
  const lastDay = new Date(
    Date.UTC(normalizedYear, normalizedMonth, 0),
  ).getUTCDate();
  const normalizedDay = Math.min(day, lastDay);
  return `${String(normalizedYear).padStart(4, '0')}-${String(normalizedMonth).padStart(2, '0')}-${String(normalizedDay).padStart(2, '0')}`;
}

export function getPurchaseInvoiceDates(
  purchaseDate: string,
  closingDay: number,
  dueDay: number,
) {
  const [year, month, day] = purchaseDate.split('-').map(Number);
  let closingDate = dateForMonth(year, month, closingDay);
  if (closingDate < purchaseDate) {
    closingDate = dateForMonth(year, month + 1, closingDay);
  }

  const [closingYear, closingMonth] = closingDate.split('-').map(Number);
  let dueDate = dateForMonth(closingYear, closingMonth, dueDay);
  if (dueDate <= closingDate) {
    dueDate = dateForMonth(closingYear, closingMonth + 1, dueDay);
  }

  return { closingDate, dueDate };
}

export function formatInvoiceDateBR(date: string) {
  const [year, month, day] = date.split('-');
  return `${day}/${month}/${year}`;
}

export function splitInstallmentAmounts(
  totalCents: number,
  installments: number,
) {
  if (!Number.isInteger(totalCents) || totalCents < 0) {
    throw new Error('Total must be a non-negative integer amount');
  }
  if (!Number.isInteger(installments) || installments < 1) {
    throw new Error('Installments must be a positive integer');
  }

  const baseCents = Math.floor(totalCents / installments);
  const remainder = totalCents % installments;
  return Array.from(
    { length: installments },
    (_, index) => baseCents + (index === installments - 1 ? remainder : 0),
  );
}

export function getInstallmentScheduleDates(
  purchaseDate: string,
  closingDay: number,
  installments: number,
) {
  if (!Number.isInteger(installments) || installments < 1) {
    return [];
  }

  const [year, month, day] = purchaseDate.split('-').map(Number);
  const firstOffset =
    day > Math.min(closingDay, new Date(year, month, 0).getDate()) ? 1 : 0;

  return Array.from({ length: installments }, (_, index) => {
    if (index === 0) {
      return purchaseDate;
    }
    const monthIndex = month - 1 + firstOffset + index;
    const nextYear = year + Math.floor(monthIndex / 12);
    const nextMonth = ((monthIndex % 12) + 12) % 12;
    const lastDay = new Date(nextYear, nextMonth + 1, 0).getUTCDate();
    const installmentDay = Math.min(closingDay, lastDay);
    return `${String(nextYear).padStart(4, '0')}-${String(nextMonth + 1).padStart(2, '0')}-${String(installmentDay).padStart(2, '0')}`;
  });
}
