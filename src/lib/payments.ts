// Manual M-Pesa payment configuration shared across the app.
export const MPESA_TILL_NUMBER = "3381704";
export const STUDENT_PREMIUM_PRICE = 350;              // KES / 30 days
export const LISTING_FEE_PRICE = 550;                  // legacy per-listing fee (kept for renewals)
export const LANDLORD_SUBSCRIPTION_PRICE = 550;        // KES / 30 days — unlimited listings
export const FREE_LANDLORD_LISTING_LIMIT = 2;
export const PREMIUM_DURATION_DAYS = 30;
export const LISTING_DURATION_DAYS = 30;

// Basic transaction-code validator: M-Pesa refs are 10 alphanumeric chars,
// but we accept 6–15 to allow some variation.
export const TRANSACTION_CODE_REGEX = /^[A-Z0-9]{6,15}$/;

export const isValidTransactionCode = (code: string) =>
  TRANSACTION_CODE_REGEX.test(code.trim().toUpperCase());
