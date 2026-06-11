-- Replace Razorpay naming with Cashfree while preserving existing payment rows.
ALTER TYPE "PaymentMode" RENAME VALUE 'RAZORPAY' TO 'CASHFREE';

ALTER TABLE "Payment" RENAME COLUMN "razorpayOrderId" TO "cashfreeOrderId";
ALTER TABLE "Payment" RENAME COLUMN "razorpayPaymentId" TO "cashfreePaymentId";
ALTER TABLE "Payment" RENAME COLUMN "razorpaySignature" TO "cashfreeSignature";

ALTER INDEX IF EXISTS "Payment_razorpayOrderId_key" RENAME TO "Payment_cashfreeOrderId_key";
ALTER INDEX IF EXISTS "Payment_razorpayPaymentId_key" RENAME TO "Payment_cashfreePaymentId_key";
