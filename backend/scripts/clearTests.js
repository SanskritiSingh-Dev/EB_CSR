/**
 * Clear Tests Collection
 * 
 * Removes all automatically scheduled test data while keeping:
 * - Colleges (K001-K044)
 * - Courses 
 * - Questions
 * - Any real student registrations
 * 
 * This allows admin to manually schedule exams through the admin panel.
 */

require('dotenv').config();
const mongoose = require('mongoose');
const Test = require('../models/Test');

async function clearTests() {
  try {
    console.log('🗑️  Clearing tests collection...');
    
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ Connected to MongoDB');

    // Count existing tests
    const testCount = await Test.countDocuments();
    console.log(`📊 Found ${testCount} existing test slots`);

    // Clear all tests
    const result = await Test.deleteMany({});
    console.log(`✅ Deleted ${result.deletedCount} test slots`);

    console.log('\n🎉 Tests collection cleared successfully!');
    console.log('📝 Admin can now manually schedule exams through the admin panel');
    console.log('🏫 All colleges (K001-K044) remain intact');
    console.log('📚 All courses and questions remain intact');
    
  } catch (error) {
    console.error('❌ Failed to clear tests:', error);
  } finally {
    await mongoose.disconnect();
    console.log('🔌 Disconnected from MongoDB');
  }
}

// Run the script
clearTests();