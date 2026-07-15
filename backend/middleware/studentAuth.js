const jwt = require('jsonwebtoken');

/**
 * studentAuth middleware
 * Validates a student JWT issued at login.
 * Attaches req.studentId and req.studentEmail to the request.
 */
const studentAuth = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Unauthorized: No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.role !== 'student') {
      return res.status(403).json({ message: 'Forbidden: Not a student token' });
    }

    req.studentId    = decoded.studentId;
    req.studentEmail = decoded.email;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Unauthorized: Invalid or expired token' });
  }
};

module.exports = studentAuth;
