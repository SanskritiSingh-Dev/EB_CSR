/**
 * Production data reset.
 *
 * Wipes all collections EXCEPT `College` (which was seeded manually via the
 * admin seed endpoint / `npm run seed`). Stats on the dashboard are derived
 * from these collections, so they reset to zero automatically.
 *
 * Run:  node scripts/resetData.js
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');

const College    = require('../models/College');
const Course     = require('../models/Course');
const Question   = require('../models/Question');
const Test       = require('../models/Test');
const StudentPortal = require('../models/StudentPortal');
const Result     = require('../models/Result');
const ActivityLog = require('../models/ActivityLog');
const AdminLog   = require('../models/AdminLog');

// Order: clear dependents first, then reference data.
const TO_CLEAR = [
  ['ActivityLog',  ActivityLog],
  ['AdminLog',     AdminLog],
  ['Result',       Result],
  ['StudentPortal',StudentPortal],
  ['Question',     Question],
  ['Test',         Test],
  ['Course',       Course],
];

async function resetData() {
  try {
    const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/echobrains_csr';
    await mongoose.connect(uri);
    console.log('✅ Connected to MongoDB\n');

    const collegeCount = await College.countDocuments();
    console.log(`🏫 Keeping ${collegeCount} colleges (manually seeded)\n`);

    for (const [name, model] of TO_CLEAR) {
      const result = await model.deleteMany({});
      console.log(`🗑  ${name}: removed ${result.deletedCount} document(s)`);
    }

    console.log('\n🎉 Reset complete — all data cleared except colleges.');
  } catch (err) {
    console.error('❌ Reset failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
    console.log('🔌 Disconnected from MongoDB');
  }
}

resetData();
