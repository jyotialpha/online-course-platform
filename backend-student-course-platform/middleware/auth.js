const jwt = require('jsonwebtoken');

const authenticateToken = (req, res, next) => {
  // console.log('Auth middleware: Checking authentication...');
  // console.log('JWT_SECRET exists:', !!process.env.JWT_SECRET);
  
  // Check for Bearer token in Authorization header first, then cookie
  const authHeader = req.headers.authorization;
  const bearer = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
  const token = bearer || req.cookies?.jwt;
  
  // console.log('Auth middleware: Token found:', !!token);
  // console.log('Auth middleware: Headers:', req.headers);
  
  if (!token) {
    // console.log('Auth middleware: No token provided');
    return res.status(401).json({ message: 'No token provided' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(401).json({ message: err.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid token' });
    }
    req.user = user;
    next();
  });
};

const restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }
    next();
  };
};

module.exports = { authenticateToken, restrictTo };