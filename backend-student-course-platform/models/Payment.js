const mongoose = require('mongoose');

const InvoiceSchema = new mongoose.Schema({
  invoiceNumber: { type: String, unique: true, sparse: true },
  registrationFee: { type: Number, default: 49 },
  courseFee: { type: Number },
  totalAmount: { type: Number },
  generatedAt: { type: Date }
}, { _id: false });

const PaymentSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
  razorpayOrderId: { type: String, required: true, unique: true },
  razorpayPaymentId: { type: String, unique: true, sparse: true },
  razorpaySignature: { type: String },
  amount: { type: Number, required: true }, // Amount in paise
  currency: { type: String, default: 'INR' },
  status: { 
    type: String, 
    enum: ['created', 'paid', 'failed', 'refunded'], 
    default: 'created',
    index: true
  },
  paymentMethod: { type: String },
  failureReason: { type: String },
  createdAt: { type: Date, default: Date.now, index: true },
  paidAt: { type: Date },
  metadata: {
    userEmail: { type: String },
    userName: { type: String },
    courseTitle: { type: String }
  },
  invoice: {
    type: InvoiceSchema,
    default: undefined
  }
});

PaymentSchema.index({ paidAt: -1 });
PaymentSchema.index({ userId: 1, createdAt: -1 });
PaymentSchema.index({ userId: 1, status: 1, paidAt: -1 });
PaymentSchema.index({ status: 1, paidAt: -1 });
PaymentSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('Payment', PaymentSchema);