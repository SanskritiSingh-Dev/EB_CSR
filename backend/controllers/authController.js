const jwt = require('jsonwebtoken');
const AdminLog = require('../models/AdminLog');

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (email === process.env.ADMIN_EMAIL && password === process.env.ADMIN_PASSWORD) {
      const token = jwt.sign({ email }, process.env.JWT_SECRET, { expiresIn: '1d' });
      
      // Log action
      await AdminLog.create({
        adminEmail: email,
        action: 'LOGIN',
        ipAddress: req.ip
      });

      return res.status(200).json({ token, message: 'Login successful' });
    }

    return res.status(401).json({ message: 'Invalid credentials' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Internal server error' });
  }
};
