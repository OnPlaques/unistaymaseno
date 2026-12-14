// Manual M-Pesa payment configuration shared across the app.
export const MPESA_TILL_NUMBER = "3381704";
export const STUDENT_PREMIUM_PRICE = 350;              // KES / 30 days

// Basic transaction-code validator: M-Pesa refs are 10 alphanumeric chars,
// but we accept 6–15 to allow some variation.
export const TRANSACTION_CODE_REGEX = /^[A-Z0-9]{6,15}$/;

export const isValidTransactionCode = (code: string) =>
  TRANSACTION_CODE_REGEX.test(code.trim().toUpperCase());
