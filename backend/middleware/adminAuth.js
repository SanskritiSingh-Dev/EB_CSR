const jwt = require('jsonwebtoken');

const adminAuth = (req, res, next) => {
  try {
    // 1. Validate URL Prefix Key
    const urlKey = req.headers['x-admin-url-key'] || req.query.adminKey;
    console.log('--- ADMIN AUTH DEBUG ---');
    console.log('Received urlKey from header:', req.headers['x-admin-url-key']);
    console.log('Received urlKey from query:', req.query.adminKey);
    console.log('Final urlKey:', urlKey);
    console.log('Expected ADMIN_URL_KEY in process.env:', process.env.ADMIN_URL_KEY);
    console.log('------------------------');
    if (urlKey !== process.env.ADMIN_URL_KEY) {
      return res.status(403).json({ message: 'Forbidden: Invalid Admin URL Key' });
    }

    // 2. Validate JWT Token
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Unauthorized: No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Attach admin email to request for logging purposes
    req.adminEmail = decoded.email;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Unauthorized: Invalid or expired token' });
  }
};

module.exports = adminAuth;
