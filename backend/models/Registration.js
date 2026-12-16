import mongoose from 'mongoose';

const { Schema } = mongoose;

const registrationSchema = new Schema(
  {
    event: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    universityId: { type: String, required: true, trim: true },
    department: { type: String, default: '', trim: true },
    semester: { type: String, default: '', trim: true },
    phone: { type: String, default: '', trim: true },
    status: { type: String, enum: ['confirmed', 'waitlisted'], default: 'confirmed' },
    paid: { type: Boolean, default: false },
    sheetResponseKey: { type: String, immutable: true },
    bringingLaptop: { type: String, default: '' },
    szabistWifi: { type: String, default: '' }, // "Is your laptop connected to SZABIST internet?" Yes / No
    skillLevel: { type: String, default: '' },
    paymentMethod: { type: String, default: '' }, // 'Cash' when an admin added them after paying in person; otherwise a receipt was uploaded
    addedBy: { type: String, default: '' }, // the admin who added a registration by hand
    feeDue: String, // the price when they signed up (early bird or normal), so admins know what the receipt should show
    receipt: { type: Schema.Types.ObjectId, ref: 'PaymentReceipt' }, // payment receipt image, admins only
    consentAt: Date, // when they agreed to their details being used for event communication
    // Emails to the participant: when each went out, or why the last try failed (shown in the admin)
    mail: {
      receivedAt: Date,
      ticketAt: Date,
      ticketFailedAt: Date, // last ticket email failed; "Send pending tickets" skips it until someone presses Resend
      error: String,
    },
    // The ticket: its code is the address /ticket/<code> and what the QR holds. Set when the first ticket is sent.
    ticketCode: String, // set once by ensureTicketCode (only when missing); not marked immutable, as that blocks setting it on an existing registration
    checkedInAt: Date, // scanned at the door by an admin
    checkedInBy: { type: Schema.Types.ObjectId, ref: 'Admin' },
    // Printed on the participation certificate; anyone can check it at /verify. Set once, never changes.
    certCode: String, // set once by assignCertCode (only when missing); not marked immutable, as that blocks setting it on an existing registration
    team: {
      teamName: String,
      leaderName: String,
      projectTitle: String,
      members: [{ name: String, email: String }],
    },
  },
  { timestamps: true },
);

registrationSchema.index({ event: 1, email: 1, sheetResponseKey: 1 }, { unique: true });
registrationSchema.index({ event: 1, status: 1, createdAt: 1 });
registrationSchema.index({ ticketCode: 1 }, { unique: true, partialFilterExpression: { ticketCode: { $type: 'string' } } });
registrationSchema.index({ certCode: 1 }, { unique: true, partialFilterExpression: { certCode: { $type: 'string' } } });

export const Registration = mongoose.model('Registration', registrationSchema);
