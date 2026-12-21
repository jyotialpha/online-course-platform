const Razorpay = require('razorpay');
const crypto = require('crypto');
const Payment = require('../models/Payment');
const User = require('../models/User');
const Course = require('../models/Course');
const PDFGenerator = require('../utils/pdfGenerator');
const { escapeRegex } = require('../utils/courseSanitizer');

let razorpayInstance = null;
const getRazorpayClient = () => {
  if (!razorpayInstance) {
    if (!process.env.key_id || !process.env.key_secret) {
      throw new Error('Razorpay credentials (key_id / key_secret) are not configured');
    }
    razorpayInstance = new Razorpay({
      key_id: process.env.key_id,
      key_secret: process.env.key_secret,
    });
  }
  return razorpayInstance;
};

const safeSignatureEquals = (expected, actual) => {
  if (typeof expected !== 'string' || typeof actual !== 'string') return false;
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(actual, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
};

class PaymentController {
  async createOrder(req, res, next) {
    try {
      const { courseId } = req.body;
      const userId = req.user.id;

      // Run Course and User lookups in parallel with lean slim projections
      const [course, user] = await Promise.all([
        Course.findById(courseId)
          .select('title price isFree status isDeleted expiresAt')
          .lean(),
        User.findById(userId)
          .select('email googleProfile.name googleProfile.email enrolledCourses.courseId')
          .lean()
      ]);

      if (!course || course.isDeleted || course.status === 'deleted') {
        return res.status(404).json({
          status: 'error',
          message: 'Course not found'
        });
      }

      if (course.status === 'expired' || (course.expiresAt && course.expiresAt <= new Date())) {
        return res.status(410).json({
          status: 'error',
          message: 'This course has expired and is no longer available for purchase'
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

      if (!user) {
        return res.status(404).json({
          status: 'error',
          message: 'User not found'
        });
      }
      const existingEnrollment = (user.enrolledCourses || []).find(
        enrollment => enrollment.courseId.toString() === courseId
      );

      if (existingEnrollment) {
        return res.status(400).json({
          status: 'error',
          message: 'Already enrolled in this course'
        });
      }

      // Create Razorpay order (rounded to integer paise)
      const amount = Math.round(course.price * 100);
      const receiptId = `rcpt_${Date.now().toString().slice(-8)}_${crypto.randomBytes(3).toString('hex')}`;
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

      const order = await getRazorpayClient().orders.create(options);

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

      if (
        !razorpay_order_id || typeof razorpay_order_id !== 'string' ||
        !razorpay_payment_id || typeof razorpay_payment_id !== 'string' ||
        !razorpay_signature || typeof razorpay_signature !== 'string'
      ) {
        return res.status(400).json({
          status: 'error',
          message: 'Invalid payment verification payload'
        });
      }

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

      // Idempotency: if already paid with this payment ID, return existing record
      if (payment.status === 'paid') {
        if (payment.razorpayPaymentId === razorpay_payment_id) {
          return res.json({
            status: 'success',
            message: 'Payment already verified',
            data: {
              paymentId: payment.razorpayPaymentId,
              courseId: payment.courseId,
              invoice: payment.invoice,
              paymentRecordId: payment._id
            }
          });
        }
        return res.status(409).json({
          status: 'error',
          message: 'Order has already been paid'
        });
      }

      // Verify signature using constant-time comparison
      const body = razorpay_order_id + "|" + razorpay_payment_id;
      const expectedSignature = crypto
        .createHmac('sha256', process.env.key_secret)
        .update(body.toString())
        .digest('hex');

      if (!safeSignatureEquals(expectedSignature, razorpay_signature)) {
        // Atomically mark as failed only if not already paid
        await Payment.updateOne(
          { _id: payment._id, status: { $ne: 'paid' } },
          { $set: { status: 'failed', failureReason: 'Invalid signature' } }
        );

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

      // Atomically transition payment to paid (prevents race-condition double enrollment)
      const updatedPayment = await Payment.findOneAndUpdate(
        { _id: payment._id, status: { $ne: 'paid' } },
        {
          $set: {
            razorpayPaymentId: razorpay_payment_id,
            razorpaySignature: razorpay_signature,
            status: 'paid',
            paidAt: new Date(),
            failureReason: undefined,
            invoice: {
              invoiceNumber,
              registrationFee,
              courseFee,
              totalAmount,
              generatedAt: new Date()
            }
          }
        },
        { new: true }
      );

      if (!updatedPayment) {
        const existing = await Payment.findById(payment._id);
        return res.json({
          status: 'success',
          message: 'Payment already verified',
          data: {
            paymentId: existing.razorpayPaymentId,
            courseId: existing.courseId,
            invoice: existing.invoice,
            paymentRecordId: existing._id
          }
        });
      }

      // Atomically enroll user if not already enrolled in this course
      await User.updateOne(
        { _id: userId, 'enrolledCourses.courseId': { $ne: updatedPayment.courseId } },
        {
          $push: {
            enrolledCourses: {
              courseId: updatedPayment.courseId,
              status: 'purchased',
              paymentId: razorpay_payment_id,
              amount: updatedPayment.amount / 100,
              enrolledAt: new Date()
            }
          }
        }
      );

      res.json({
        status: 'success',
        message: 'Payment verified and course enrolled successfully',
        data: {
          paymentId: razorpay_payment_id,
          courseId: updatedPayment.courseId,
          invoice: updatedPayment.invoice,
          paymentRecordId: updatedPayment._id
        }
      });
    } catch (error) {
      next(error);
    }
  }

  async getPaymentHistory(req, res, next) {
    try {
      const userId = req.user.id;
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
      const skip = (page - 1) * limit;

      const [payments, totalPayments] = await Promise.all([
        Payment.find({ userId })
          .select('courseId razorpayOrderId razorpayPaymentId amount currency status paymentMethod createdAt paidAt invoice')
          .populate('courseId', 'title description price')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        Payment.countDocuments({ userId })
      ]);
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
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
      const skip = (page - 1) * limit;
      const invoiceFilter = {
        userId,
        status: 'paid',
        invoice: { $exists: true }
      };

      const [payments, totalInvoices] = await Promise.all([
        Payment.find(invoiceFilter)
          .select('courseId userId razorpayPaymentId paidAt invoice')
          .populate('courseId', 'title description price')
          .populate('userId', 'googleProfile.name googleProfile.email email')
          .sort({ paidAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        Payment.countDocuments(invoiceFilter)
      ]);

      const invoices = payments.map(payment => ({
        _id: payment._id,
        invoiceNumber: payment.invoice.invoiceNumber,
        courseTitle: payment.courseId?.title || 'Course',
        courseDescription: payment.courseId?.description || '',
        registrationFee: payment.invoice.registrationFee,
        courseFee: payment.invoice.courseFee,
        totalAmount: payment.invoice.totalAmount,
        paymentId: payment.razorpayPaymentId,
        paymentDate: payment.paidAt,
        invoiceDate: payment.invoice.generatedAt,
        studentName: payment.userId?.googleProfile?.name || 'Student',
        studentEmail: payment.userId?.googleProfile?.email || payment.userId?.email || ''
      }));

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
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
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
        const safeSearch = escapeRegex(search);
        // Search with aggregation pipeline: filter status/date BEFORE $lookup
        const pipeline = [
          ...(Object.keys(filter).length > 0 ? [{ $match: filter }] : []),
          {
            $lookup: {
              from: 'users',
              localField: 'userId',
              foreignField: '_id',
              as: 'user',
              pipeline: [
                {
                  $project: {
                    _id: 1,
                    username: 1,
                    email: 1,
                    googleProfile: { name: 1, email: 1 }
                  }
                }
              ]
            }
          },
          {
            $lookup: {
              from: 'courses',
              localField: 'courseId',
              foreignField: '_id',
              as: 'course',
              pipeline: [
                {
                  $project: { _id: 1, title: 1, price: 1 }
                }
              ]
            }
          },
          {
            $match: {
              $or: [
                { 'user.googleProfile.name': { $regex: safeSearch, $options: 'i' } },
                { 'user.googleProfile.email': { $regex: safeSearch, $options: 'i' } },
                { 'user.email': { $regex: safeSearch, $options: 'i' } },
                { 'course.title': { $regex: safeSearch, $options: 'i' } },
                { 'razorpayPaymentId': { $regex: safeSearch, $options: 'i' } }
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
        // Regular query without search: run in parallel with lean & slim projection
        const [rows, count] = await Promise.all([
          Payment.find(filter)
            .select('userId courseId razorpayOrderId razorpayPaymentId amount status createdAt paidAt')
            .populate('userId', 'googleProfile.name googleProfile.email email')
            .populate('courseId', 'title price')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
          Payment.countDocuments(filter)
        ]);
        payments = rows;
        totalPayments = count;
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
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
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

      // Move $lookup inside courseWiseRevenue AFTER grouping/pagination with title-only projection
      const pipeline = [
        {
          $match: {
            status: 'paid',
            paidAt: { $gte: startDate }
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
                  revenue: { $sum: '$amount' },
                  enrollments: { $sum: 1 }
                }
              },
              { $sort: { revenue: -1 } },
              { $skip: skip },
              { $limit: limit },
              {
                $lookup: {
                  from: 'courses',
                  localField: '_id',
                  foreignField: '_id',
                  as: 'course',
                  pipeline: [{ $project: { title: 1 } }]
                }
              },
              {
                $project: {
                  _id: 1,
                  courseTitle: { $ifNull: [{ $arrayElemAt: ['$course.title', 0] }, 'Deleted Course'] },
                  revenue: 1,
                  enrollments: 1
                }
              }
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