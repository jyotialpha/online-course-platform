import { useState } from 'react';
import { X, CreditCard, Shield, Lock } from 'lucide-react';
import { API_BASE_URL } from '../../config/api';
import Swal from 'sweetalert2';
import InvoiceModal from './InvoiceModal';

const PaymentModal = ({ isOpen, onClose, course, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [invoiceModal, setInvoiceModal] = useState({ isOpen: false, data: null });

  if (!isOpen) return null;

  const handlePayment = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      
      const orderResponse = await fetch(`${API_BASE_URL}/api/payment/create-order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ courseId: course._id })
      });

      const orderData = await orderResponse.json();

      if (!orderResponse.ok) {
        throw new Error(orderData.message || 'Failed to create order');
      }

      const options = {
        key: orderData.data.key,
        amount: orderData.data.amount,
        currency: orderData.data.currency,
        name: 'MockVed',
        description: `Purchase: ${orderData.data.courseTitle}`,
        order_id: orderData.data.orderId,
        handler: async function (response) {
          try {
            const verifyResponse = await fetch(`${API_BASE_URL}/api/payment/verify`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
              },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature
              })
            });

            const verifyData = await verifyResponse.json();

            if (verifyResponse.ok) {
              // Fetch invoice data
              const invoiceResponse = await fetch(`${API_BASE_URL}/api/payment/invoice/${verifyData.data.paymentRecordId}`, {
                headers: {
                  'Authorization': `Bearer ${token}`
                }
              });
              
              if (invoiceResponse.ok) {
                const invoiceData = await invoiceResponse.json();
                setInvoiceModal({ isOpen: true, data: invoiceData.data.invoice });
              }
              
              Swal.fire({
                title: 'Payment Successful!',
                text: 'You have been enrolled in the course successfully. Your invoice is ready!',
                icon: 'success',
                confirmButtonText: 'View Invoice',
                confirmButtonColor: '#10b981'
              });
              onSuccess();
            } else {
              throw new Error(verifyData.message || 'Payment verification failed');
            }
          } catch (error) {
            Swal.fire({
              title: 'Payment Verification Failed',
              text: error.message,
              icon: 'error',
              confirmButtonText: 'OK',
              confirmButtonColor: '#ef4444'
            });
          }
        },
        prefill: {
          name: 'Student',
          email: 'student@example.com'
        },
        theme: {
          color: '#3b82f6'
        },
        modal: {
          ondismiss: function() {
            setLoading(false);
          }
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
      
    } catch (error) {
      Swal.fire({
        title: 'Payment Failed',
        text: error.message,
        icon: 'error',
        confirmButtonText: 'Try Again',
        confirmButtonColor: '#ef4444'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-3 sm:p-4">
      <div className="bg-white rounded-2xl max-w-md w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 relative">
        <button
          onClick={onClose}
          aria-label="Close payment modal"
          className="absolute top-3 right-3 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="text-center mb-5 sm:mb-6">
          <div className="w-14 h-14 sm:w-16 sm:h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3 sm:mb-4">
            <CreditCard className="h-7 w-7 sm:h-8 sm:w-8 text-blue-600" />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-1.5">Complete Purchase</h2>
          <p className="text-sm text-gray-600">Secure payment powered by Razorpay</p>
        </div>

        <div className="bg-gray-50 rounded-xl p-4 mb-5 sm:mb-6">
          <h3 className="font-semibold text-gray-900 mb-1.5 break-words">{course.title}</h3>
          <p className="text-sm text-gray-600 mb-3 line-clamp-3">{course.description}</p>
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-500">Course Price:</span>
            <span className="text-2xl font-bold text-green-600 tabular-nums">₹{course.price}</span>
          </div>
        </div>

        <div className="flex items-center justify-center mb-5 sm:mb-6 text-xs sm:text-sm text-gray-500">
          <Shield className="h-4 w-4 mr-2" />
          <span>Secured by Razorpay</span>
          <Lock className="h-4 w-4 ml-2" />
        </div>

        <button
          onClick={handlePayment}
          disabled={loading}
          className="w-full min-h-[48px] bg-gradient-to-r from-blue-600 to-purple-600 text-white py-3 px-6 rounded-xl font-semibold hover:from-blue-700 hover:to-purple-700 active:scale-[0.99] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? (
            <div className="flex items-center justify-center">
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2"></div>
              Processing...
            </div>
          ) : (
            `Pay ₹${course.price}`
          )}
        </button>

        <p className="text-xs text-gray-500 text-center mt-4">
          By proceeding, you agree to our terms and conditions. 
          This is a one-time payment for lifetime access.
        </p>
      </div>

      {/* Invoice Modal */}
      <InvoiceModal
        isOpen={invoiceModal.isOpen}
        onClose={() => setInvoiceModal({ isOpen: false, data: null })}
        invoiceData={invoiceModal.data}
      />
    </div>
  );
};

export default PaymentModal;