const multer = require('multer');
const path = require('path');

// Configure storage
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    // Ideally use os.tmpdir() or a dedicated uploads folder, using a generic one for now
    cb(null, '/tmp');
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});

// Configure upload middleware, expecting CSV
const upload = multer({ 
  storage: multer.memoryStorage(), // Use memory storage for quick CSV parsing without writing to disk
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.mimetype === 'application/vnd.ms-excel' || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'), false);
    }
  }
});

module.exports = upload;
