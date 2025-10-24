const express = require('express');
const { authenticateToken, restrictTo } = require('../middleware/auth');
const paymentController = require('../controllers/paymentController');

const router = express.Router();

// Create payment order
router.post('/create-order', 
  authenticateToken, 
  restrictTo('student'), 
  paymentController.createOrder
);

// Verify payment
router.post('/verify', 
  authenticateToken, 
  restrictTo('student'), 
  paymentController.verifyPayment
);

// Get payment history
router.get('/history', 
  authenticateToken, 
  restrictTo('student'), 
  paymentController.getPaymentHistory
);

// Get my invoices
router.get('/my-invoices', 
  authenticateToken, 
  restrictTo('student'), 
  paymentController.getMyInvoices
);

// Admin: Get all payments
router.get('/admin/all', 
  authenticateToken, 
  restrictTo('admin'), 
  paymentController.getAllPayments
);

// Generate invoice
router.get('/invoice/:paymentId', 
  authenticateToken, 
  restrictTo('student'), 
  paymentController.generateInvoice
);

// Download receipt PDF
router.get('/receipt/:paymentId', 
  authenticateToken, 
  restrictTo('student'), 
  paymentController.downloadReceipt
);

// Admin: Payment analytics
router.get('/admin/analytics', 
  authenticateToken, 
  restrictTo('admin'), 
  paymentController.getPaymentAnalytics
);

module.exports = router;