import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowRight, CheckCircle2, MapPin } from 'lucide-react';

function Footer() {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleNewsletterSubmit = (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail('');
  };

  return (
    <footer className="bg-slate-950 text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-16">
        <div className="grid grid-cols-2 lg:grid-cols-12 gap-8">
          {/* Brand */}
          <div className="col-span-2 lg:col-span-4 space-y-4">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <img
                src="/mockved.png"
                alt="MockVed"
                className="h-9 w-9 object-contain rounded-lg bg-white/10 p-1"
              />
              <span className="font-display text-xl font-extrabold tracking-tight text-white">
                MockVed
              </span>
            </Link>
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              Structured online courses, study PDFs, and exam-grade mock tests with instant analytics built to help students succeed with confidence.
            </p>
            <div className="space-y-2 pt-1 text-sm text-slate-400">
              <a
                href="mailto:team@mockved.com"
                className="inline-flex items-center gap-2 hover:text-white transition-colors"
              >
                <Mail className="w-4 h-4 text-indigo-400" />
                team@mockved.com
              </a>
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-indigo-400" />
                Odisha, India
              </div>
            </div>
          </div>

          {/* Platform */}
          <div className="col-span-1 lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">
              Platform
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/" className="text-slate-400 hover:text-white transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/about" className="text-slate-400 hover:text-white transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/contact-us" className="text-slate-400 hover:text-white transition-colors">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link to="/login" className="text-slate-400 hover:text-white transition-colors">
                  Student Login
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal */}
          <div className="col-span-1 lg:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">
              Policies &amp; Legal
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/privacy" className="text-slate-400 hover:text-white transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms-conditions" className="text-slate-400 hover:text-white transition-colors">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link to="/cancellation-refund" className="text-slate-400 hover:text-white transition-colors">
                  Cancellation &amp; Refund
                </Link>
              </li>
              <li>
                <Link to="/shipping" className="text-slate-400 hover:text-white transition-colors">
                  Shipping &amp; Delivery
                </Link>
              </li>
            </ul>
          </div>

          {/* Updates */}
          <div className="col-span-2 lg:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">
              Exam Updates
            </h3>
            <p className="text-sm text-slate-400 mb-4 leading-relaxed">
              Get notified when new courses and mock test series launch.
            </p>
            {subscribed ? (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                Thanks for subscribing!
              </div>
            ) : (
              <form onSubmit={handleNewsletterSubmit} className="flex gap-2">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  aria-label="Email address"
                  className="min-w-0 flex-1 min-h-[44px] px-3.5 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
                />
                <button
                  type="submit"
                  aria-label="Subscribe"
                  className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] px-3.5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition-colors flex-shrink-0"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-12 pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>&copy; {new Date().getFullYear()} MockVed. All rights reserved.</p>
          <p>Built for focused learning &amp; exam excellence.</p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
