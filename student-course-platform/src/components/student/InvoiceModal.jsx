import { useState } from 'react';
import { X, Download, Share, FileText, Calendar, User, Mail } from 'lucide-react';

const InvoiceModal = ({ isOpen, onClose, invoiceData }) => {
  if (!isOpen || !invoiceData) return null;

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const escapeHtml = (value) =>
    String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const handleDownload = () => {
    const printEl = document.getElementById('invoice-content');
    if (!printEl) return;

    const printWindow = window.open('', '_blank', 'noopener,noreferrer');
    if (!printWindow) {
      alert('Please allow pop-ups to print or download your invoice.');
      return;
    }

    const doc = printWindow.document;
    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Invoice - ${escapeHtml(invoiceData.invoiceNumber)}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            .invoice-header { text-align: center; margin-bottom: 30px; }
            .invoice-details { margin-bottom: 20px; }
            .invoice-table { width: 100%; border-collapse: collapse; margin: 20px 0; }
            .invoice-table th, .invoice-table td { border: 1px solid #ddd; padding: 12px; text-align: left; }
            .invoice-table th { background-color: #f5f5f5; }
            .total-row { font-weight: bold; background-color: #f9f9f9; }
          </style>
        </head>
        <body></body>
      </html>
    `);
    doc.close();
    doc.body.appendChild(doc.importNode(printEl, true));
    printWindow.print();
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Invoice - ${invoiceData.invoiceNumber}`,
          text: `Course Purchase Invoice for ${invoiceData.courseTitle}`,
          url: window.location.href
        });
      } catch (error) {
        console.log('Error sharing:', error);
      }
    } else {
      // Fallback: copy to clipboard
      const invoiceText = `
Invoice: ${invoiceData.invoiceNumber}
Course: ${invoiceData.courseTitle}
Student: ${invoiceData.studentName}
Registration Fee: ₹${invoiceData.registrationFee}
Course Fee: ₹${invoiceData.courseFee}
Total: ₹${invoiceData.totalAmount}
Payment Date: ${formatDate(invoiceData.paymentDate)}
      `;
      navigator.clipboard.writeText(invoiceText);
      alert('Invoice details copied to clipboard!');
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-2 sm:p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-4 py-3 sm:p-4 flex justify-between items-center gap-2">
          <h2 className="text-base sm:text-xl font-bold text-gray-900 truncate">Course Purchase Invoice</h2>
          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              onClick={handleDownload}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-blue-600 hover:bg-blue-50 rounded-lg"
              title="Download Invoice"
              aria-label="Download Invoice"
            >
              <Download className="h-5 w-5" />
            </button>
            <button
              onClick={handleShare}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-green-600 hover:bg-green-50 rounded-lg"
              title="Share Invoice"
              aria-label="Share Invoice"
            >
              <Share className="h-5 w-5" />
            </button>
            <button
              onClick={onClose}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-gray-400 hover:text-gray-600 rounded-lg"
              aria-label="Close invoice"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div id="invoice-content" className="p-4 sm:p-6">
          {/* Invoice Header */}
          <div className="text-center mb-8">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">MockVed</h1>
            <p className="text-gray-600">Online Course Platform</p>
            <div className="mt-4 p-3 bg-blue-50 rounded-lg inline-block">
              <p className="text-sm font-medium text-blue-800">Invoice #{invoiceData.invoiceNumber}</p>
            </div>
          </div>

          {/* Student & Course Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            <div className="bg-gray-50 p-4 rounded-lg">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center">
                <User className="h-4 w-4 mr-2" />
                Student Details
              </h3>
              <p className="text-sm text-gray-700 mb-1">
                <strong>Name:</strong> {invoiceData.studentName}
              </p>
              <p className="text-sm text-gray-700 flex items-center">
                <Mail className="h-3 w-3 mr-1" />
                {invoiceData.studentEmail}
              </p>
            </div>

            <div className="bg-gray-50 p-4 rounded-lg">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center">
                <FileText className="h-4 w-4 mr-2" />
                Course Details
              </h3>
              <p className="text-sm text-gray-700 mb-1">
                <strong>Course:</strong> {invoiceData.courseTitle}
              </p>
              <p className="text-sm text-gray-700 flex items-center">
                <Calendar className="h-3 w-3 mr-1" />
                Purchased: {formatDate(invoiceData.paymentDate)}
              </p>
            </div>
          </div>

          {/* Fee Breakdown Table */}
          <div className="mb-6 sm:mb-8 overflow-x-auto">
            <h3 className="font-semibold text-gray-900 mb-4">Fee Breakdown</h3>
            <table className="w-full border border-gray-200 rounded-lg overflow-hidden">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Description</th>
                  <th className="px-4 py-3 text-right text-sm font-medium text-gray-700">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                <tr>
                  <td className="px-4 py-3 text-sm text-gray-900">Registration Fee</td>
                  <td className="px-4 py-3 text-sm text-gray-900 text-right">₹{invoiceData.registrationFee}</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 text-sm text-gray-900">Course Fee</td>
                  <td className="px-4 py-3 text-sm text-gray-900 text-right">₹{invoiceData.courseFee}</td>
                </tr>
                <tr className="bg-blue-50">
                  <td className="px-4 py-3 text-sm font-semibold text-gray-900">Total Amount</td>
                  <td className="px-4 py-3 text-sm font-semibold text-gray-900 text-right">₹{invoiceData.totalAmount}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Payment Details */}
          <div className="bg-green-50 p-4 rounded-lg mb-6">
            <h3 className="font-semibold text-green-800 mb-2">Payment Confirmed</h3>
            <p className="text-sm text-green-700">
              <strong>Payment ID:</strong> {invoiceData.paymentId}
            </p>
            <p className="text-sm text-green-700">
              <strong>Payment Date:</strong> {formatDate(invoiceData.paymentDate)}
            </p>
          </div>

          {/* Footer */}
          <div className="text-center text-xs text-gray-500 border-t border-gray-200 pt-4">
            <p>This is a computer-generated invoice. No signature required.</p>
            <p className="mt-1">For support, contact us at support@mockved.com</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default InvoiceModal;