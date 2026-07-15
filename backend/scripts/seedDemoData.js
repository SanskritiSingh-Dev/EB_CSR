require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const College = require('../models/College');
const Course = require('../models/Course');
const Test = require('../models/Test');
const StudentPortal = require('../models/StudentPortal');
const Result = require('../models/Result');

// New 41 Colleges from the provided list
const COLLEGES = [
  {
    "name": "Bheemanna Khandre Institute of Technology",
    "location": "Bhalki",
    "code": "E044",
    "state": "Karnataka"
  },
  {
    "name": "S.L.N. College of Engineering",
    "location": "Raichur",
    "code": "E046",
    "state": "Karnataka"
  },
  {
    "name": "Hirasugar Institute of Technology",
    "location": "Nidasoshi",
    "code": "E040",
    "state": "Karnataka"
  },
  {
    "name": "Jain College of Engineering",
    "location": "Belagavi",
    "code": "E241",
    "state": "Karnataka"
  },
  {
    "name": "S.G. Balekundri Institute of Technology",
    "location": "Belagavi",
    "code": "E239",
    "state": "Karnataka"
  },
  {
    "name": "Basaveshwar Engineering College",
    "location": "Bagalkot",
    "code": "E049",
    "state": "Karnataka"
  },
  {
    "name": "KVG College of Engineering",
    "location": "Sullia",
    "code": "E054",
    "state": "Karnataka"
  },
  {
    "name": "S.J.M. Institute of Technology",
    "location": "Chitradurga",
    "code": "E063",
    "state": "Karnataka"
  },
  {
    "name": "Moodlakatte Institute of Technology",
    "location": "Kundapura",
    "code": "E244",
    "state": "Karnataka"
  },
  {
    "name": "Guru Nanak Dev Engineering College",
    "location": "Bidar",
    "code": "E043",
    "state": "Karnataka"
  },
  {
    "name": "P.D.A. College of Engineering",
    "location": "Kalaburagi",
    "code": "E038",
    "state": "Karnataka"
  },
  {
    "name": "Maratha Mandal Engineering College",
    "location": "Belagavi",
    "code": "E029",
    "state": "Karnataka"
  },
  {
    "name": "Rajeev Institute of Technology",
    "location": "Hassan",
    "code": "E133",
    "state": "Karnataka"
  },
  {
    "name": "KLE College of Engineering & Technology",
    "location": "Chikodi",
    "code": "E241_2",
    "state": "Karnataka"
  },
  {
    "name": "V.S.M.'s Institute of Technology",
    "location": "Nipani",
    "code": "E255",
    "state": "Karnataka"
  },
  {
    "name": "SDM Institute of Technology",
    "location": "Ujire",
    "code": "E185",
    "state": "Karnataka"
  },
  {
    "name": "Veerappa Nisty Engineering College",
    "location": "Shorapur",
    "code": "E289",
    "state": "Karnataka"
  },
  {
    "name": "Yenepoya Institute of Technology",
    "location": "Moodbidri",
    "code": "E295",
    "state": "Karnataka"
  },
  {
    "name": "S.T.J. Institute of Technology",
    "location": "Ranebennur",
    "code": "E033",
    "state": "Karnataka"
  },
  {
    "name": "Tontadarya College of Engineering",
    "location": "Gadag",
    "code": "E038_2",
    "state": "Karnataka"
  },
  {
    "name": "Angadi Institute of Technology & Management",
    "location": "Belagavi",
    "code": "E185_2",
    "state": "Karnataka"
  },
  {
    "name": "Biluru Gurubasava Mahaswamiji Institute of Technology",
    "location": "Mudhol",
    "code": "E221",
    "state": "Karnataka"
  },
  {
    "name": "Bapuji Institute of Engineering and Technology",
    "location": "Davanagere",
    "code": "E024",
    "state": "Karnataka"
  },
  {
    "name": "G.M. Institute of Technology",
    "location": "Davanagere",
    "code": "E125",
    "state": "Karnataka"
  },
  {
    "name": "Vidyavardhaka College of Engineering",
    "location": "Mysuru",
    "code": "E058",
    "state": "Karnataka"
  },
  {
    "name": "Maharaja Institute of Technology",
    "location": "Mysuru",
    "code": "E258",
    "state": "Karnataka"
  },
  {
    "name": "Mysore Royal Institute of Technology",
    "location": "Mandya",
    "code": "E238",
    "state": "Karnataka"
  },
  {
    "name": "Vidya Vikas Institute of Engineering & Technology",
    "location": "Mysuru",
    "code": "E171",
    "state": "Karnataka"
  },
  {
    "name": "ATME College of Engineering",
    "location": "Mysuru",
    "code": "E170",
    "state": "Karnataka"
  },
  {
    "name": "Mysore College of Engineering and Management",
    "location": "Mysuru",
    "code": "E252",
    "state": "Karnataka"
  },
  {
    "name": "Cauvery Institute of Technology",
    "location": "Mandya",
    "code": "E164",
    "state": "Karnataka"
  },
  {
    "name": "Kalpataru Institute of Technology",
    "location": "Tiptur",
    "code": "E140",
    "state": "Karnataka"
  },
  {
    "name": "PES College of Engineering",
    "location": "Mandya",
    "code": "E132",
    "state": "Karnataka"
  },
  {
    "name": "Channabasaveshwara Institute of Technology",
    "location": "Gubbi",
    "code": "E118",
    "state": "Karnataka"
  },
  {
    "name": "Jain College of Engineering, Campus 2",
    "location": "Belagavi",
    "code": "E241A",
    "state": "Karnataka"
  },
  {
    "name": "CMR Institute of Technology",
    "location": "Bengaluru",
    "code": "E126",
    "state": "Karnataka"
  },
  {
    "name": "HKBK College of Engineering",
    "location": "Bengaluru",
    "code": "E176",
    "state": "Karnataka"
  },
  {
    "name": "PES Institute of Technology (PES University)",
    "location": "Bengaluru",
    "code": "E052",
    "state": "Karnataka"
  },
  {
    "name": "Adichunchanagiri Institute of Technology",
    "location": "Chikkamagaluru",
    "code": "E072",
    "state": "Karnataka"
  },
  {
    "name": "St. Joseph Engineering College",
    "location": "Mangaluru",
    "code": "E177",
    "state": "Karnataka"
  },
  {
    "name": "Lingaraj Appa Engineering College",
    "location": "Bidar",
    "code": "E159",
    "state": "Karnataka"
  }
];

const seed = async () => {
  try {
    const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/echobrains_csr';
    await mongoose.connect(uri);
    console.log('\n🔌 Connected to MongoDB for seeding...\n');
    console.log('═══════════════════════════════════════════════');
    console.log('   EchoBrains CSR — Master Institution Seeder   ');
    console.log('═══════════════════════════════════════════════\n');
    console.log(`📋 Preparing to seed ${COLLEGES.length} colleges from master dataset...`);

    console.log('🗑  Clearing existing colleges and related student data...');
    await Test.deleteMany({});
    await StudentPortal.deleteMany({});
    await Result.deleteMany({});
    await College.deleteMany({});

    // Ensure default courses exist
    let courses = await Course.find();
    if (courses.length === 0) {
      await Course.create([
        { name: "Python Data Science", isActive: true },
        { name: "Java FullStack", isActive: true },
        { name: "Embedded C", isActive: true }
      ]);
      console.log('📚 Created default courses');
    }

    const collegesToInsert = COLLEGES.map((c, i) => ({
      name: c.name,
      code: c.code,
      location: c.location,
      state: c.state,
      isActive: true,
    }));

    const inserted = await College.insertMany(collegesToInsert);
    console.log(`\n✅ Successfully seeded ${inserted.length} colleges from master institution dataset.`);
    console.log(`📍 Locations covered: ${[...new Set(COLLEGES.map(c => c.location))].length} unique districts\n`);

    process.exit(0);
  } catch (err) {
    console.error('Error seeding database:', err);
    process.exit(1);
  }
};

seed();
