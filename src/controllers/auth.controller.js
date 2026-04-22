const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User } = require('../models');

const signToken = (user) =>
  jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN,
  });

const safeUser = (user) => ({
  id: user.id,
  email: user.email,
  username: user.username,
  full_name: user.full_name,
  avatar_url: user.avatar_url,
  created_at: user.created_at,
});

exports.register = async (req, res, next) => {
  try {
    const { email, username, password, full_name } = req.body;

    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({ email, username, password: hashed, full_name });

    const token = signToken(user);
    res.status(201).json({ success: true, data: { token, user: safeUser(user) } });
  } catch (err) {
    next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ where: { email, is_active: true } });
    if (!user) {
      return res.status(401).json({ success: false, error: 'Invalid email or password' });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ success: false, error: 'Invalid email or password' });
    }

    const token = signToken(user);
    res.json({ success: true, data: { token, user: safeUser(user) } });
  } catch (err) {
    next(err);
  }
};

exports.logout = (req, res) => {
  // JWT is stateless — client discards the token
  res.json({ success: true, data: { message: 'Logged out successfully' } });
};
