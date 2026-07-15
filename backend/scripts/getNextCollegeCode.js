/**
 * Utility function to get the next college code for new college additions
 * Current format: K001, K002, ..., K044
 * Next additions will be: K045, K046, etc.
 */

require('dotenv').config();
const mongoose = require('mongoose');
const College = require('../models/College');

async function getNextCollegeCode() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    
    // Find the highest existing college code
    const lastCollege = await College.findOne({}, {}, { sort: { code: -1 } });
    
    if (!lastCollege || !lastCollege.code.startsWith('K')) {
      console.log('Next college code: K001');
      return 'K001';
    }
    
    // Extract the number from the last code (e.g., K044 -> 44)
    const lastNumber = parseInt(lastCollege.code.substring(1));
    const nextNumber = lastNumber + 1;
    const nextCode = `K${String(nextNumber).padStart(3, '0')}`;
    
    console.log(`Current highest code: ${lastCollege.code}`);
    console.log(`Next college code: ${nextCode}`);
    
    return nextCode;
    
  } catch (error) {
    console.error('Error getting next college code:', error);
  } finally {
    await mongoose.disconnect();
  }
}

// Run if called directly
if (require.main === module) {
  getNextCollegeCode();
}

module.exports = getNextCollegeCode;