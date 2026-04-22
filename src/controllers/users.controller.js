const bcrypt = require('bcryptjs');
const { User } = require('../models');

exports.getMe = (req, res) => {
  res.json({ success: true, data: req.user });
};

exports.updateMe = async (req, res, next) => {
  try {
    const allowed = ['full_name', 'avatar_url'];
    const updates = {};
    allowed.forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    await req.user.update(updates);
    res.json({ success: true, data: req.user });
  } catch (err) {
    next(err);
  }
};

exports.changePassword = async (req, res, next) => {
  try {
    const { current_password, new_password } = req.body;

    // Reload user with password field
    const user = await User.findByPk(req.user.id);
    const valid = await bcrypt.compare(current_password, user.password);
    if (!valid) {
      return res.status(400).json({ success: false, error: 'Current password is incorrect' });
    }

    const hashed = await bcrypt.hash(new_password, 10);
    await user.update({ password: hashed });
    res.json({ success: true, data: { message: 'Password updated successfully' } });
  } catch (err) {
    next(err);
  }
};

exports.getUser = async (req, res, next) => {
  try {
    const user = await User.findOne({
      where: { id: req.params.userId, is_active: true },
      attributes: ['id', 'username', 'full_name', 'avatar_url', 'created_at'],
    });
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });
    res.json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
};
