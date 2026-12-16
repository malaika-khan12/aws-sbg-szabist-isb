import mongoose from 'mongoose';

/**
 * A payment receipt uploaded with a registration. Kept apart from MediaFile on purpose: media files are served
 * publicly, receipts only to signed-in admins (GET /api/admin/registrations/:id/receipt).
 */
const paymentReceiptSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    data: { type: Buffer, required: true },
    contentType: { type: String, required: true },
    bytes: Number,
  },
  { timestamps: true },
);
export const PaymentReceipt = mongoose.model('PaymentReceipt', paymentReceiptSchema);
