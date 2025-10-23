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

// Admin: Get all payments
router.get('/admin/all', 
  authenticateToken, 
  restrictTo('admin'), 
  paymentController.getAllPayments
);

module.exports = router;