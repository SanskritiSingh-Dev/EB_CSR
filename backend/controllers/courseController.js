const Course = require('../models/Course');
const AdminLog = require('../models/AdminLog');

exports.createCourse = async (req, res) => {
  try {
    const course = await Course.create(req.body);
    
    await AdminLog.create({
      adminEmail: req.adminEmail,
      action: 'COURSE_CREATE',
      targetEntity: 'Course',
      targetId: course._id,
      changes: { newState: course.toObject() },
      ipAddress: req.ip
    });

    res.status(201).json(course);
  } catch (error) {
    console.error(error);
    res.status(400).json({ message: 'Error creating course', error: error.message });
  }
};

exports.getCourses = async (req, res) => {
  try {
    const query = {};
    if (req.query.isActive !== undefined) {
      query.isActive = req.query.isActive === 'true';
    }
    const courses = await Course.find(query);
    res.status(200).json(courses);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

exports.updateCourse = async (req, res) => {
  try {
    const { id } = req.params;
    const oldCourse = await Course.findById(id);
    if (!oldCourse) return res.status(404).json({ message: 'Course not found' });

    const updatedCourse = await Course.findByIdAndUpdate(id, req.body, { new: true, runValidators: true });

    await AdminLog.create({
      adminEmail: req.adminEmail,
      action: 'COURSE_EDIT',
      targetEntity: 'Course',
      targetId: updatedCourse._id,
      changes: { previousState: oldCourse.toObject(), newState: updatedCourse.toObject() },
      ipAddress: req.ip
    });

    res.status(200).json(updatedCourse);
  } catch (error) {
    console.error(error);
    res.status(400).json({ message: 'Error updating course', error: error.message });
  }
};

exports.toggleActive = async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;
    
    const oldCourse = await Course.findById(id);
    if (!oldCourse) return res.status(404).json({ message: 'Course not found' });

    const updatedCourse = await Course.findByIdAndUpdate(id, { isActive }, { new: true });

    await AdminLog.create({
      adminEmail: req.adminEmail,
      action: 'COURSE_TOGGLE_ACTIVE',
      targetEntity: 'Course',
      targetId: updatedCourse._id,
      changes: { previousState: { isActive: oldCourse.isActive }, newState: { isActive: updatedCourse.isActive } },
      ipAddress: req.ip
    });

    res.status(200).json(updatedCourse);
  } catch (error) {
    console.error(error);
    res.status(400).json({ message: 'Error toggling course status', error: error.message });
  }
};
