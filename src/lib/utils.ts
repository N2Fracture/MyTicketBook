import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function isValidDateString(dateString: string | null | undefined): dateString is string {
    if (!dateString) return false;
    // Basic regex for YYYY-MM-DD
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
        return false;
    }
    const date = new Date(dateString);
    // Check if the date is valid and not an incorrect date parsed from something like '2024-02-31'
    const [year, month, day] = dateString.split('-').map(Number);
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function getDaysUntilExpiry(expiryDate: string | null | undefined): number | null {
    if (!isValidDateString(expiryDate)) {
        return null;
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Parse as UTC to avoid local timezone shifts
    const [y, m, d] = expiryDate.split('-').map(Number);
    const expiry = new Date(Date.UTC(y, m - 1, d));
    
    const diffTime = expiry.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

export function getFormattedExpiryDate(expiryDate: string | null | undefined): string {
    if (!isValidDateString(expiryDate)) {
        return 'Check Expiry';
    }
    
    const [y, m, d] = expiryDate.split('-').map(Number);
    const expiry = new Date(Date.UTC(y, m - 1, d));
    
    return expiry.toLocaleDateString(undefined, { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric',
        timeZone: 'UTC' 
    });
}

/**
 * Formats a string as DD/MM/YYYY for input masking.
 */
export function formatAsDateMask(value: string): string {
    const digitsOnly = value.replace(/\D/g, '');
    let formatted = '';
    if (digitsOnly.length > 0) {
        formatted = digitsOnly.slice(0, 2);
    }
    if (digitsOnly.length > 2) {
        formatted += '/' + digitsOnly.slice(2, 4);
    }
    if (digitsOnly.length > 4) {
        formatted += '/' + digitsOnly.slice(4, 8);
    }
    return formatted;
}
