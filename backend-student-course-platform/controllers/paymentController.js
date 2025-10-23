const Razorpay = require('razorpay');
const crypto = require('crypto');
const Payment = require('../models/Payment');
const User = require('../models/User');
const Course = require('../models/Course');

const razorpay = new Razorpay({
  key_id: process.env.key_id,
  key_secret: process.env.key_secret,
});

class PaymentController {
  async createOrder(req, res, next) {
    try {
      const { courseId } = req.body;
      const userId = req.user.id;

      // Get course details
      const course = await Course.findById(courseId);
      if (!course) {
        return res.status(404).json({
          status: 'error',
          message: 'Course not found'
        });
      }

      // Check if course is free
      if (course.isFree || course.price === 0) {
        return res.status(400).json({
          status: 'error',
          message: 'This course is free, no payment required'
        });
      }

      // Check if user already enrolled
      const user = await User.findById(userId);
      const existingEnrollment = user.enrolledCourses.find(
        enrollment => enrollment.courseId.toString() === courseId
      );

      if (existingEnrollment) {
        return res.status(400).json({
          status: 'error',
          message: 'Already enrolled in this course'
        });
      }

      // Create Razorpay order
      const amount = course.price * 100; // Convert to paise
      const receiptId = `rcpt_${Date.now().toString().slice(-10)}`;
      const options = {
        amount,
        currency: 'INR',
        receipt: receiptId,
        notes: {
          courseId,
          userId,
          courseTitle: course.title
        }
      };

      const order = await razorpay.orders.create(options);

      // Save payment record
      const payment = new Payment({
        userId,
        courseId,
        razorpayOrderId: order.id,
        amount,
        metadata: {
          userEmail: user.googleProfile?.email || user.email,
          userName: user.googleProfile?.name || 'Student',
          courseTitle: course.title
        }
      });

      await payment.save();

      res.json({
        status: 'success',
        data: {
          orderId: order.id,
          amount,
          currency: 'INR',
          courseTitle: course.title,
          key: process.env.key_id
        }
      });
    } catch (error) {
      next(error);
    }
  }

  async verifyPayment(req, res, next) {
    try {
      const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
      const userId = req.user.id;

      // Find payment record
      const payment = await Payment.findOne({ 
        razorpayOrderId: razorpay_order_id,
        userId 
      });

      if (!payment) {
        return res.status(404).json({
          status: 'error',
          message: 'Payment record not found'
        });
      }

      // Verify signature
      const body = razorpay_order_id + "|" + razorpay_payment_id;
      const expectedSignature = crypto
        .createHmac('sha256', process.env.key_secret)
        .update(body.toString())
        .digest('hex');

      if (expectedSignature !== razorpay_signature) {
        // Update payment status to failed
        payment.status = 'failed';
        payment.failureReason = 'Invalid signature';
        await payment.save();

        return res.status(400).json({
          status: 'error',
          message: 'Payment verification failed'
        });
      }

      // Update payment record
      payment.razorpayPaymentId = razorpay_payment_id;
      payment.razorpaySignature = razorpay_signature;
      payment.status = 'paid';
      payment.paidAt = new Date();
      await payment.save();

      // Enroll user in course
      const user = await User.findById(userId);
      user.enrolledCourses.push({
        courseId: payment.courseId,
        status: 'purchased',
        paymentId: razorpay_payment_id,
        amount: payment.amount / 100, // Convert back to rupees
        enrolledAt: new Date()
      });
      await user.save();

      res.json({
        status: 'success',
        message: 'Payment verified and course enrolled successfully',
        data: {
          paymentId: razorpay_payment_id,
          courseId: payment.courseId
        }
      });
    } catch (error) {
      next(error);
    }
  }

  async getPaymentHistory(req, res, next) {
    try {
      const userId = req.user.id;
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const skip = (page - 1) * limit;

      const payments = await Payment.find({ userId })
        .populate('courseId', 'title description price')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit);

      const totalPayments = await Payment.countDocuments({ userId });
      const totalPages = Math.ceil(totalPayments / limit);

      res.json({
        status: 'success',
        data: {
          payments,
          pagination: {
            currentPage: page,
            totalPages,
            totalPayments,
            limit
          }
        }
      });
    } catch (error) {
      next(error);
    }
  }

  async getAllPayments(req, res, next) {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const status = req.query.status || 'all';
      const search = req.query.search || '';
      const fromDate = req.query.fromDate;
      const toDate = req.query.toDate;
      const skip = (page - 1) * limit;

      let filter = {};
      
      // Status filter
      if (status !== 'all') {
        filter.status = status;
      }

      // Date range filter
      if (fromDate || toDate) {
        filter.createdAt = {};
        if (fromDate) {
          filter.createdAt.$gte = new Date(fromDate);
        }
        if (toDate) {
          filter.createdAt.$lte = new Date(toDate + 'T23:59:59.999Z');
        }
      }

      let payments;
      let totalPayments;

      if (search) {
        // Search with aggregation pipeline
        const pipeline = [
          {
            $lookup: {
              from: 'users',
              localField: 'userId',
              foreignField: '_id',
              as: 'user'
            }
          },
          {
            $lookup: {
              from: 'courses',
              localField: 'courseId',
              foreignField: '_id',
              as: 'course'
            }
          },
          {
            $match: {
              ...filter,
              $or: [
                { 'user.googleProfile.name': { $regex: search, $options: 'i' } },
                { 'user.googleProfile.email': { $regex: search, $options: 'i' } },
                { 'user.email': { $regex: search, $options: 'i' } },
                { 'course.title': { $regex: search, $options: 'i' } },
                { 'razorpayPaymentId': { $regex: search, $options: 'i' } }
              ]
            }
          },
          { $sort: { createdAt: -1 } },
          {
            $facet: {
              payments: [
                { $skip: skip },
                { $limit: limit },
                {
                  $project: {
                    _id: 1,
                    userId: { $arrayElemAt: ['$user', 0] },
                    courseId: { $arrayElemAt: ['$course', 0] },
                    razorpayOrderId: 1,
                    razorpayPaymentId: 1,
                    amount: 1,
                    status: 1,
                    createdAt: 1,
                    paidAt: 1
                  }
                }
              ],
              totalCount: [{ $count: 'count' }]
            }
          }
        ];

        const result = await Payment.aggregate(pipeline);
        payments = result[0].payments;
        totalPayments = result[0].totalCount[0]?.count || 0;
      } else {
        // Regular query without search
        payments = await Payment.find(filter)
          .populate('userId', 'googleProfile.name googleProfile.email email')
          .populate('courseId', 'title price')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit);

        totalPayments = await Payment.countDocuments(filter);
      }

      const totalPages = Math.ceil(totalPayments / limit);

      res.json({
        status: 'success',
        data: {
          payments,
          pagination: {
            currentPage: page,
            totalPages,
            totalPayments,
            limit
          }
        }
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new PaymentController();