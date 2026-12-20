const pdf = require('html-pdf');

const escapeHtml = (value) => {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/`/g, '&#96;');
};

const formatDateSafe = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : escapeHtml(date.toLocaleDateString('en-IN'));
};

class PDFGenerator {
  static generateReceiptHTML(invoiceData) {
    const safeInvoiceNumber = escapeHtml(invoiceData.invoiceNumber);
    const safePaymentId = escapeHtml(invoiceData.paymentId);
    const safePaymentDate = formatDateSafe(invoiceData.paymentDate);
    const safeStudentName = escapeHtml(invoiceData.studentName);
    const safeStudentEmail = escapeHtml(invoiceData.studentEmail);
    const safeInvoiceDate = formatDateSafe(invoiceData.invoiceDate);
    const safeCourseTitle = escapeHtml(invoiceData.courseTitle);
    const safeCourseDescription = escapeHtml(invoiceData.courseDescription || '');
    const safeRegistrationFee = escapeHtml(Number(invoiceData.registrationFee) || 0);
    const safeCourseFee = escapeHtml(Number(invoiceData.courseFee) || 0);
    const safeTotalAmount = escapeHtml(Number(invoiceData.totalAmount) || 0);

    return `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline';">
        <title>Payment Receipt</title>
        <style>
            body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }
            .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 20px; margin-bottom: 30px; }
            .company-name { font-size: 24px; font-weight: bold; color: #333; }
            .receipt-title { font-size: 18px; color: #666; margin-top: 10px; }
            .invoice-info { display: flex; justify-content: space-between; margin-bottom: 30px; }
            .invoice-details, .student-details { width: 48%; }
            .label { font-weight: bold; color: #333; }
            .value { margin-bottom: 10px; }
            .course-section { background: #f8f9fa; padding: 20px; border-radius: 5px; margin: 20px 0; }
            .fee-breakdown { border: 1px solid #ddd; border-radius: 5px; overflow: hidden; margin: 20px 0; }
            .fee-row { display: flex; justify-content: space-between; padding: 12px 20px; border-bottom: 1px solid #eee; }
            .fee-row:last-child { border-bottom: none; background: #f8f9fa; font-weight: bold; }
            .footer { text-align: center; margin-top: 40px; padding-top: 20px; border-top: 1px solid #ddd; color: #666; }
        </style>
    </head>
    <body>
        <div class="header">
            <div class="company-name">MockVed</div>
            <div class="receipt-title">Payment Receipt</div>
        </div>

        <div class="invoice-info">
            <div class="invoice-details">
                <div class="label">Invoice Number:</div>
                <div class="value">${safeInvoiceNumber}</div>
                
                <div class="label">Payment ID:</div>
                <div class="value">${safePaymentId}</div>
                
                <div class="label">Payment Date:</div>
                <div class="value">${safePaymentDate}</div>
            </div>
            
            <div class="student-details">
                <div class="label">Student Name:</div>
                <div class="value">${safeStudentName}</div>
                
                <div class="label">Email:</div>
                <div class="value">${safeStudentEmail}</div>
                
                <div class="label">Invoice Date:</div>
                <div class="value">${safeInvoiceDate}</div>
            </div>
        </div>

        <div class="course-section">
            <div class="label">Course Details:</div>
            <div style="font-size: 16px; font-weight: bold; margin: 10px 0;">${safeCourseTitle}</div>
            <div style="color: #666;">${safeCourseDescription}</div>
        </div>

        <div class="fee-breakdown">
            <div class="fee-row">
                <span>Registration Fee</span>
                <span>₹${safeRegistrationFee}</span>
            </div>
            <div class="fee-row">
                <span>Course Fee</span>
                <span>₹${safeCourseFee}</span>
            </div>
            <div class="fee-row">
                <span>Total Amount</span>
                <span>₹${safeTotalAmount}</span>
            </div>
        </div>

        <div class="footer">
            <p>Thank you for your payment!</p>
            <p>This is a computer-generated receipt.</p>
        </div>
    </body>
    </html>
    `;
  }

  static async generatePDF(invoiceData) {
    return new Promise((resolve, reject) => {
      const html = this.generateReceiptHTML(invoiceData);
      const options = {
        format: 'A4',
        localUrlAccess: false,
        border: {
          top: '0.5in',
          right: '0.5in',
          bottom: '0.5in',
          left: '0.5in'
        }
      };

      pdf.create(html, options).toBuffer((err, buffer) => {
        if (err) {
          reject(err);
        } else {
          resolve(buffer);
        }
      });
    });
  }
}

module.exports = PDFGenerator;