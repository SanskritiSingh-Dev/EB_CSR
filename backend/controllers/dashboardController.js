const mongoose = require('mongoose');
const College      = require('../models/College');
const Course       = require('../models/Course');
const StudentPortal = require('../models/StudentPortal');
const Test         = require('../models/Test');

/* ─────────────────────────────────────────────────────────────────────────
   OVERVIEW STATS  —  GET /api/admin/dashboard/overview
───────────────────────────────────────────────────────────────────────── */
exports.getOverviewStats = async (req, res) => {
  try {
    const [
      totalColleges,
      totalRegistered,
      totalExamsAttempted,
    ] = await Promise.all([
      College.countDocuments(),
      StudentPortal.countDocuments(),
      StudentPortal.countDocuments({ 'examState.isSubmitted': true }),
    ]);

    res.status(200).json({
      message: 'Overview stats fetched successfully',
      data: {
        totalColleges,
        totalStudents:       totalRegistered,
        totalTestsConducted: totalExamsAttempted,
        totalRegistered,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

/* ─────────────────────────────────────────────────────────────────────────
   LOCATIONS  —  GET /api/admin/dashboard/locations
───────────────────────────────────────────────────────────────────────── */
exports.getLocations = async (req, res) => {
  try {
    const locations = await College.distinct('location');
    res.status(200).json({ locations: locations.sort() });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

/* ─────────────────────────────────────────────────────────────────────────
   COLLEGES LIST  —  GET /api/admin/dashboard/colleges
───────────────────────────────────────────────────────────────────────── */
exports.getCollegesList = async (req, res) => {
  try {
    const page  = parseInt(req.query.page,  10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip  = (page - 1) * limit;
    const { search, examDate, location, state } = req.query;

    const filter = {};

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [{ name: regex }, { location: regex }, { code: regex }, { state: regex }];
    }

    if (location && location.trim() && location !== 'All') {
      filter.location = new RegExp(`^${location.trim()}$`, 'i');
    }

    if (state && state.trim() && state !== 'All') {
      filter.state = new RegExp(`^${state.trim()}$`, 'i');
    }

    if (examDate) {
      const dayStart = new Date(examDate); dayStart.setHours(0,  0,  0,   0);
      const dayEnd   = new Date(examDate); dayEnd.setHours(23, 59, 59, 999);
      const testsOnDate = await Test.find({ date: { $gte: dayStart, $lte: dayEnd } })
                                    .distinct('collegeId');
      if (testsOnDate.length === 0) {
        return res.status(200).json({ colleges: [], totalPages: 0, currentPage: 1, totalColleges: 0, locations: [], states: [] });
      }
      filter._id = { $in: testsOnDate };
    }

    const locations    = await College.distinct('location');
    const states       = await College.distinct('state');
    const totalColleges = await College.countDocuments(filter);
    const colleges     = await College.find(filter)
      .select('name code location state isActive')
      .skip(skip)
      .limit(limit)
      .lean();

    // Mark colleges where at least one student has submitted
    const collegeList = await Promise.all(colleges.map(async (college) => {
      const examDone = await StudentPortal.exists({
        collegeId: college._id,
        'examState.isSubmitted': true,
      });
      return { ...college, examDone: !!examDone };
    }));

    res.status(200).json({
      colleges: collegeList,
      totalPages:    Math.ceil(totalColleges / limit),
      currentPage:   page,
      totalColleges,
      locations:     locations.sort(),
      states:        states.sort(),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

/* ─────────────────────────────────────────────────────────────────────────
   COLLEGE STUDENT STATS  —  GET /api/admin/dashboard/colleges/:collegeId/students
   Reads from StudentPortal (the live source of truth).
   Returns all registered students, sorted: branch A→Z, aggregate ↓, score ↓.
   Highlights the highest CSR scorer per branch.
───────────────────────────────────────────────────────────────────────── */
exports.getCollegeStudentStats = async (req, res) => {
  try {
    const { collegeId } = req.params;
    const page     = parseInt(req.query.page,     10) || 1;
    const limit    = parseInt(req.query.limit,    10) || 500; // large default — course tabs do client-side slicing
    const courseId = req.query.courseId || null;              // optional course filter
    const skip     = (page - 1) * limit;

    if (!mongoose.Types.ObjectId.isValid(collegeId)) {
      return res.status(400).json({ message: 'Invalid College ID' });
    }

    const college = await College.findById(collegeId);
    if (!college) return res.status(404).json({ message: 'College not found' });

    const collegeObjId = new mongoose.Types.ObjectId(collegeId);

    const filter = { collegeId: collegeObjId };
    if (courseId && mongoose.Types.ObjectId.isValid(courseId)) {
      filter.courseId = new mongoose.Types.ObjectId(courseId);
    }

    // Highest CSR scorer overall (for TOP badge)
    const topAgg = await StudentPortal.aggregate([
      { $match: { collegeId: collegeObjId, 'examState.isSubmitted': true } },
      { $sort:  { 'scores.csrTotalScore': -1, aggregateMarks: -1 } },
      { $group: { _id: '$branch', topStudentId: { $first: '$_id' } } },
    ]);
    const topIds = new Set(topAgg.map(t => t.topStudentId.toString()));

    const totalStudents = await StudentPortal.countDocuments(filter);

    // Primary sort: CSR score desc; tie-breaker: aggregate marks desc
    const students = await StudentPortal.find(filter)
      .populate('courseId', 'name')
      .sort({ 'scores.csrTotalScore': -1, aggregateMarks: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const formatted = students.map(s => ({
      _id:             s._id,
      name:            s.fullName,
      email:           s.email,
      phone:           s.phoneNumber,
      branch:          s.branch,
      qualification:   s.highestQualification,
      aggregate:       s.aggregateMarks,
      yearOfPassing:   s.yearOfPassing,
      courseName:      s.courseId?.name ?? null,
      courseId:        s.courseId?._id  ?? null,
      attempted:       s.examState?.isSubmitted ?? false,
      score:           s.scores?.csrTotalScore ?? null,
      aptitudeScore:   s.scores?.aptitudeScore  ?? null,
      logicalScore:    s.scores?.logicalScore   ?? null,
      technicalScore:  s.scores?.technicalScore ?? null,
      frontendScore:   s.scores?.frontendScore  ?? null,
      registrationDate: s.registrationDate,
      isHighestScorer: topIds.has(s._id.toString()),
    }));

    res.status(200).json({
      collegeName:  college.name,
      students:     formatted,
      totalPages:   Math.ceil(totalStudents / limit),
      currentPage:  page,
      totalStudents,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

/* ─────────────────────────────────────────────────────────────────────────
   EXPORT CSV  —  GET /api/admin/dashboard/colleges/:collegeId/export
───────────────────────────────────────────────────────────────────────── */
exports.exportCollegeStudentsCSV = async (req, res) => {
  try {
    const { collegeId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(collegeId)) {
      return res.status(400).json({ message: 'Invalid College ID' });
    }

    const college = await College.findById(collegeId);
    if (!college) return res.status(404).json({ message: 'College not found' });

    const collegeObjId = new mongoose.Types.ObjectId(collegeId);

    // Fetch all students, sorted: CSR score desc → aggregate marks desc
    const students = await StudentPortal.find({ collegeId: collegeObjId })
      .sort({ 'scores.csrTotalScore': -1, aggregateMarks: -1 })
      .lean();

    // Most recent exam conduct date for this college
    const lastTest = await Test.findOne({ collegeId: collegeObjId })
      .sort({ date: -1 })
      .lean();
    const examConductDate = lastTest
      ? new Date(lastTest.date).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' })
      : 'N/A';

    const esc = (val) => {
      if (val == null) return '';
      const s = String(val);
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    // Exact 9-column spec
    const headers = [
      'S.No.',
      '2. Name',
      '3. Ph.No.',
      '4. Email Id',
      '5. Selected in any other campus drive',
      '6. Branch',
      '7. Qualification',
      '8. Aggregate %',
      '9. CSR Score',
    ];

    const rows = students.map((s, i) => [
      i + 1,
      s.fullName,
      s.phoneNumber,
      s.email,
      s.selectedInCampusDrive || '',   // real value from student registration
      s.branch,
      s.highestQualification,
      s.aggregateMarks,
      s.examState?.isSubmitted ? (s.scores?.csrTotalScore ?? '-') : '-',
    ]);

    // Top-header meta block (Rows 1–3)
    const metaBlock = [
      [`Clg Name: ${college.name}`, `Clg Code: ${college.code}`, `Location: ${college.location}`],
      [`Total Student: ${students.length}`, `Date of Exam (conduct): ${examConductDate}`],
      [],   // blank separator row
    ];

    const csvContent = [
      ...metaBlock,
      headers,
      ...rows,
    ].map(row => row.map(esc).join(',')).join('\r\n');

    const filename = `${college.name.replace(/[^a-zA-Z0-9]/g, '_')}_Students.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send('\uFEFF' + csvContent);   // BOM so Excel opens UTF-8 correctly
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

/* ─────────────────────────────────────────────────────────────────────────
   SEED  —  POST /api/admin/dashboard/seed
   Re-seeds colleges only (no student data).
───────────────────────────────────────────────────────────────────────── */
exports.seedData = async (req, res) => {
  try {
    await College.deleteMany({});

    let courses = await Course.find();
    if (courses.length === 0) {
      courses = await Course.create([
        { name: 'Python Data Science', isActive: true },
        { name: 'Java FullStack',       isActive: true },
        { name: 'Embedded C',           isActive: true },
      ]);
    }

    const COLLEGES = [
      { name: 'Cambridge College of Engineering',                  location: 'Bangalore' },
      { name: 'Bhemanna Khandre Institute Of Technology',          location: 'Bhalki' },
      { name: 'SLN College Of Engineering',                        location: 'Raichur' },
      { name: 'Hirasugar Institute of Technology',                 location: 'Belagavi' },
      { name: 'Jain College Of Engineering',                       location: 'Belagavi' },
      { name: 'S G Balekundri Institute of Technology',            location: 'Belagavi' },
      { name: 'Basaveshwar Engineering College',                   location: 'Bagalkot' },
      { name: 'K V G College Of Engineering',                      location: 'Sulia' },
      { name: 'S.J.M Institute of Technology',                     location: 'Chitradurga' },
      { name: 'Moodalkatte Institute Of Technology',               location: 'Kundapura' },
      { name: 'Guru Nanak Dev Engineering',                        location: 'Bidar' },
      { name: 'P D A College Of Engineering',                      location: 'Kalaburagi' },
      { name: 'VTU Main Campus',                                   location: 'Kalaburagi' },
      { name: 'AGM Rural College of Engineering and Technology',   location: 'Hubli' },
      { name: 'Maratha Mandal College of Engineering',             location: 'Belagavi' },
      { name: 'Rajeev College of Engineering',                     location: 'Hassan' },
      { name: "KLE's College Of Engineering & Technology",         location: 'Chikodi - Belgaum' },
      { name: 'V S Ms Institute Of Technology',                    location: 'Nipani - Belgaum' },
      { name: 'SDM Institute Of Technology, Ujire',                location: 'Ujire' },
      { name: 'Veerappa Nisty Engineering College',                location: 'Yadgiri' },
      { name: 'Yenepoya Institute Of Technology',                  location: 'Moodbidre' },
      { name: 'S T J Institute Of Technology',                     location: 'Ranebennur' },
      { name: 'Tontadarya College Of Engineering',                 location: 'Gadag' },
      { name: 'Angadi Institute Of Technology & Mgmt',             location: 'Belagavi' },
      { name: 'Biluru Gurubasava Mahaswamiji Institute of Tech',   location: 'Mudhol - Bagalkot' },
      { name: 'Bapuji Institute of Engineering and Technology',    location: 'Davangere' },
      { name: 'GM Institute of Technology',                        location: 'Davangere' },
      { name: 'Vidyavardhaka College of Engineering',              location: 'Mysuru' },
      { name: 'Maharaja Institute of Technology',                  location: 'Mysuru - Belavadi' },
      { name: 'Maharaja Institute of Technology',                  location: 'Mysuru - Thandavapura' },
      { name: 'Mysuru Royal Institue of Technology',               location: 'Mysuru - Palahalli' },
      { name: 'Vidya Vikas Institute of Engineering & Technology', location: 'Mysuru' },
      { name: 'ATME College of Engineering',                       location: 'Mysuru' },
      { name: 'Mysore College of Engineering and Management',      location: 'Mysuru' },
      { name: 'Cauvery Institute Of Technology (CIT)',             location: 'Mandya' },
      { name: 'Kalpathur College',                                 location: 'Tiptur' },
      { name: 'PES College of Engineering - PESCE',                location: 'Mandya' },
      { name: 'Channabasaveshwara Institute Of Technology',        location: 'Tumkur- Gubbi' },
      { name: 'Jain college, campus 2 Belagavi',                   location: 'Belagavi' },
      { name: 'CMRIT',                                             location: 'Bangalore' },
      { name: 'HKBK',                                             location: 'Bangalore' },
      { name: 'JNNCE',                                            location: 'Shimoga' },
      { name: 'PESIT',                                            location: 'Shimoga' },
      { name: 'Adichunchanagiri Institute of Technology',          location: 'Chikmagalur' },
    ];

    const toInsert = COLLEGES.map((c, i) => ({
      name:     c.name,
      code:     `K${String(i + 1).padStart(3, '0')}`,
      location: c.location,
      isActive: true,
    }));

    await College.insertMany(toInsert);

    res.status(200).json({
      message: `Database seeded with ${toInsert.length} colleges.`,
      totalColleges: toInsert.length,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error seeding data', error: error.message });
  }
};
