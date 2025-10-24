const mongoose = require('mongoose');

const PaymentSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
  razorpayOrderId: { type: String, required: true },
  razorpayPaymentId: { type: String },
  razorpaySignature: { type: String },
  amount: { type: Number, required: true }, // Amount in paise
  currency: { type: String, default: 'INR' },
  status: { 
    type: String, 
    enum: ['created', 'paid', 'failed', 'refunded'], 
    default: 'created' 
  },
  paymentMethod: { type: String },
  failureReason: { type: String },
  createdAt: { type: Date, default: Date.now },
  paidAt: { type: Date },
  metadata: {
    userEmail: { type: String },
    userName: { type: String },
    courseTitle: { type: String }
  },
  invoice: {
    invoiceNumber: { type: String, unique: true },
    registrationFee: { type: Number, default: 49 },
    courseFee: { type: Number },
    totalAmount: { type: Number },
    generatedAt: { type: Date }
  }
});

module.exports = mongoose.model('Payment', PaymentSchema);