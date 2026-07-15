const College = require('../models/College');
const AdminLog = require('../models/AdminLog');

exports.getCollegesPublic = async (req, res) => {
  try {
    const colleges = await College.find({ isActive: true })
      .select('name code location state')
      .sort({ name: 1 })
      .lean();
    res.status(200).json({ colleges });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

exports.createCollege = async (req, res) => {
  try {
    const college = await College.create(req.body);
    
    await AdminLog.create({
      adminEmail: req.adminEmail,
      action: 'COLLEGE_ONBOARD',
      targetEntity: 'College',
      targetId: college._id,
      changes: { newState: college.toObject() },
      ipAddress: req.ip
    });

    res.status(201).json(college);
  } catch (error) {
    console.error(error);
    res.status(400).json({ message: 'Error creating college', error: error.message });
  }
};

exports.getColleges = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = req.query.all === 'true' ? 0 : 10;
    const skip = (page - 1) * limit;
    const { location, state, search, isActive } = req.query;

    const query = {};
    if (location && location !== 'All') {
      query.location = location;
    }
    if (state && state !== 'All') {
      query.state = state;
    }
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { code: { $regex: search, $options: 'i' } },
        { state: { $regex: search, $options: 'i' } }
      ];
    }
    if (isActive !== undefined) {
      query.isActive = isActive === 'true';
    }

    let colleges;
    if (limit === 0) {
      colleges = await College.find(query);
    } else {
      colleges = await College.find(query).skip(skip).limit(limit);
    }
    const total = await College.countDocuments(query);
    const locations = await College.distinct('location');
    const states = await College.distinct('state');

    res.status(200).json({
      colleges,
      currentPage: page,
      totalPages: limit === 0 ? 1 : Math.ceil(total / limit),
      totalColleges: total,
      locations,
      states
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

exports.updateCollege = async (req, res) => {
  try {
    const { id } = req.params;
    const oldCollege = await College.findById(id);
    if (!oldCollege) return res.status(404).json({ message: 'College not found' });

    const updatedCollege = await College.findByIdAndUpdate(id, req.body, { new: true, runValidators: true });

    await AdminLog.create({
      adminEmail: req.adminEmail,
      action: 'COLLEGE_EDIT',
      targetEntity: 'College',
      targetId: updatedCollege._id,
      changes: { previousState: oldCollege.toObject(), newState: updatedCollege.toObject() },
      ipAddress: req.ip
    });

    res.status(200).json(updatedCollege);
  } catch (error) {
    console.error(error);
    res.status(400).json({ message: 'Error updating college', error: error.message });
  }
};

exports.toggleActive = async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;
    
    const oldCollege = await College.findById(id);
    if (!oldCollege) return res.status(404).json({ message: 'College not found' });

    const updatedCollege = await College.findByIdAndUpdate(id, { isActive }, { new: true });

    await AdminLog.create({
      adminEmail: req.adminEmail,
      action: 'COLLEGE_TOGGLE_ACTIVE',
      targetEntity: 'College',
      targetId: updatedCollege._id,
      changes: { previousState: { isActive: oldCollege.isActive }, newState: { isActive: updatedCollege.isActive } },
      ipAddress: req.ip
    });

    res.status(200).json(updatedCollege);
  } catch (error) {
    console.error(error);
    res.status(400).json({ message: 'Error toggling college status', error: error.message });
  }
};
