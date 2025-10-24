const Razorpay = require('razorpay');
const crypto = require('crypto');
const Payment = require('../models/Payment');
const User = require('../models/User');
const Course = require('../models/Course');
const PDFGenerator = require('../utils/pdfGenerator');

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

      // Ensure course price is at least registration fee
      if (course.price < 49) {
        return res.status(400).json({
          status: 'error',
          message: 'Course price must be at least ₹49 (registration fee)'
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

      // Generate invoice data
      const totalAmount = payment.amount / 100; // Convert to rupees
      const registrationFee = 49;
      const courseFee = totalAmount - registrationFee;
      const invoiceNumber = `INV-${Date.now()}-${payment._id.toString().slice(-6).toUpperCase()}`;

      // Update payment record
      payment.razorpayPaymentId = razorpay_payment_id;
      payment.razorpaySignature = razorpay_signature;
      payment.status = 'paid';
      payment.paidAt = new Date();
      payment.invoice = {
        invoiceNumber,
        registrationFee,
        courseFee,
        totalAmount,
        generatedAt: new Date()
      };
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
          courseId: payment.courseId,
          invoice: payment.invoice,
          paymentRecordId: payment._id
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

  async getMyInvoices(req, res, next) {
    try {
      const userId = req.user.id;
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const skip = (page - 1) * limit;

      const payments = await Payment.find({ 
        userId, 
        status: 'paid',
        invoice: { $exists: true }
      })
      .populate('courseId', 'title description price')
      .populate('userId', 'googleProfile.name googleProfile.email email')
      .sort({ paidAt: -1 })
      .skip(skip)
      .limit(limit);

      const invoices = payments.map(payment => ({
        _id: payment._id,
        invoiceNumber: payment.invoice.invoiceNumber,
        courseTitle: payment.courseId.title,
        courseDescription: payment.courseId.description,
        registrationFee: payment.invoice.registrationFee,
        courseFee: payment.invoice.courseFee,
        totalAmount: payment.invoice.totalAmount,
        paymentId: payment.razorpayPaymentId,
        paymentDate: payment.paidAt,
        invoiceDate: payment.invoice.generatedAt,
        studentName: payment.userId.googleProfile?.name || 'Student',
        studentEmail: payment.userId.googleProfile?.email || payment.userId.email
      }));

      const totalInvoices = await Payment.countDocuments({ 
        userId, 
        status: 'paid',
        invoice: { $exists: true }
      });
      const totalPages = Math.ceil(totalInvoices / limit);

      res.json({
        status: 'success',
        data: {
          invoices,
          pagination: {
            currentPage: page,
            totalPages,
            totalInvoices,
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

  async generateInvoice(req, res, next) {
    try {
      const { paymentId } = req.params;
      const userId = req.user.id;

      const payment = await Payment.findOne({ 
        _id: paymentId, 
        userId, 
        status: 'paid' 
      })
      .populate('userId', 'googleProfile.name googleProfile.email email')
      .populate('courseId', 'title description');

      if (!payment) {
        return res.status(404).json({
          status: 'error',
          message: 'Payment not found or not completed'
        });
      }

      const invoiceData = {
        invoiceNumber: payment.invoice.invoiceNumber,
        studentName: payment.userId.googleProfile?.name || 'Student',
        studentEmail: payment.userId.googleProfile?.email || payment.userId.email,
        courseTitle: payment.courseId.title,
        courseDescription: payment.courseId.description,
        registrationFee: payment.invoice.registrationFee,
        courseFee: payment.invoice.courseFee,
        totalAmount: payment.invoice.totalAmount,
        paymentId: payment.razorpayPaymentId,
        paymentDate: payment.paidAt,
        invoiceDate: payment.invoice.generatedAt
      };

      res.json({
        status: 'success',
        data: { invoice: invoiceData }
      });
    } catch (error) {
      next(error);
    }
  }

  async downloadReceipt(req, res, next) {
    try {
      const { paymentId } = req.params;
      const userId = req.user.id;

      const payment = await Payment.findOne({ 
        _id: paymentId, 
        userId, 
        status: 'paid' 
      })
      .populate('userId', 'googleProfile.name googleProfile.email email')
      .populate('courseId', 'title description');

      if (!payment) {
        return res.status(404).json({
          status: 'error',
          message: 'Payment not found or not completed'
        });
      }

      const invoiceData = {
        invoiceNumber: payment.invoice.invoiceNumber,
        studentName: payment.userId.googleProfile?.name || 'Student',
        studentEmail: payment.userId.googleProfile?.email || payment.userId.email,
        courseTitle: payment.courseId.title,
        courseDescription: payment.courseId.description,
        registrationFee: payment.invoice.registrationFee,
        courseFee: payment.invoice.courseFee,
        totalAmount: payment.invoice.totalAmount,
        paymentId: payment.razorpayPaymentId,
        paymentDate: payment.paidAt,
        invoiceDate: payment.invoice.generatedAt
      };

      const pdfBuffer = await PDFGenerator.generatePDF(invoiceData);
      
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="receipt-${payment.invoice.invoiceNumber}.pdf"`);
      res.send(pdfBuffer);
    } catch (error) {
      next(error);
    }
  }

  async getPaymentAnalytics(req, res, next) {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 20;
      const period = req.query.period || 'month'; // day, week, month, year
      const skip = (page - 1) * limit;

      // Date range based on period
      const now = new Date();
      let startDate;
      switch (period) {
        case 'day':
          startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          break;
        case 'week':
          startDate = new Date(now.setDate(now.getDate() - 7));
          break;
        case 'year':
          startDate = new Date(now.getFullYear(), 0, 1);
          break;
        default: // month
          startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      }

      const pipeline = [
        {
          $match: {
            status: 'paid',
            paidAt: { $gte: startDate }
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
          $facet: {
            analytics: [
              {
                $group: {
                  _id: null,
                  totalRevenue: { $sum: '$amount' },
                  totalRegistrationFees: { $sum: '$invoice.registrationFee' },
                  totalCourseFees: { $sum: '$invoice.courseFee' },
                  totalPayments: { $sum: 1 },
                  avgPaymentAmount: { $avg: '$amount' }
                }
              }
            ],
            courseWiseRevenue: [
              {
                $group: {
                  _id: '$courseId',
                  courseTitle: { $first: { $arrayElemAt: ['$course.title', 0] } },
                  revenue: { $sum: '$amount' },
                  enrollments: { $sum: 1 }
                }
              },
              { $sort: { revenue: -1 } },
              { $skip: skip },
              { $limit: limit }
            ],
            dailyRevenue: [
              {
                $group: {
                  _id: {
                    year: { $year: '$paidAt' },
                    month: { $month: '$paidAt' },
                    day: { $dayOfMonth: '$paidAt' }
                  },
                  revenue: { $sum: '$amount' },
                  payments: { $sum: 1 }
                }
              },
              { $sort: { '_id.year': -1, '_id.month': -1, '_id.day': -1 } },
              { $limit: 30 }
            ]
          }
        }
      ];

      const result = await Payment.aggregate(pipeline);
      const analytics = result[0].analytics[0] || {
        totalRevenue: 0,
        totalRegistrationFees: 0,
        totalCourseFees: 0,
        totalPayments: 0,
        avgPaymentAmount: 0
      };

      // Convert amounts from paise to rupees
      analytics.totalRevenue = analytics.totalRevenue / 100;
      analytics.avgPaymentAmount = analytics.avgPaymentAmount / 100;

      const courseWiseRevenue = result[0].courseWiseRevenue.map(item => ({
        ...item,
        revenue: item.revenue / 100
      }));

      const dailyRevenue = result[0].dailyRevenue.map(item => ({
        date: `${item._id.year}-${String(item._id.month).padStart(2, '0')}-${String(item._id.day).padStart(2, '0')}`,
        revenue: item.revenue / 100,
        payments: item.payments
      }));

      // Get total count for pagination
      const totalCourses = await Payment.aggregate([
        { $match: { status: 'paid', paidAt: { $gte: startDate } } },
        { $group: { _id: '$courseId' } },
        { $count: 'total' }
      ]);
      const totalPages = Math.ceil((totalCourses[0]?.total || 0) / limit);

      res.json({
        status: 'success',
        data: {
          summary: analytics,
          courseWiseRevenue,
          dailyRevenue,
          pagination: {
            currentPage: page,
            totalPages,
            limit,
            period
          }
        }
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new PaymentController();