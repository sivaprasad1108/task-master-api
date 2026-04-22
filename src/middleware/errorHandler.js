const { ValidationError, UniqueConstraintError, ForeignKeyConstraintError } = require('sequelize');
const multer = require('multer');

const errorHandler = (err, req, res, next) => {
  console.error(err);

  // Multer errors (file size exceeded, unexpected field, etc.)
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE'
      ? `File too large. Maximum size is ${process.env.MAX_FILE_SIZE_MB || 10} MB`
      : err.message;
    return res.status(400).json({ success: false, error: msg });
  }

  // Multer fileFilter rejection (unsupported mime type)
  if (err.message && err.message.startsWith('File type not allowed')) {
    return res.status(415).json({ success: false, error: err.message });
  }

  // Sequelize unique constraint (e.g. duplicate email/username)
  if (err instanceof UniqueConstraintError) {
    const field = err.errors[0]?.path || 'field';
    return res.status(409).json({ success: false, error: `${field} already exists` });
  }

  // Sequelize validation error
  if (err instanceof ValidationError) {
    return res.status(400).json({
      success: false,
      error: 'Validation error',
      details: err.errors.map((e) => ({ field: e.path, message: e.message })),
    });
  }

  // Sequelize foreign key error
  if (err instanceof ForeignKeyConstraintError) {
    return res.status(400).json({ success: false, error: 'Referenced record does not exist' });
  }

  // Known operational errors thrown manually
  if (err.statusCode) {
    return res.status(err.statusCode).json({ success: false, error: err.message });
  }

  // Unexpected errors
  return res.status(500).json({ success: false, error: 'Internal server error' });
};

module.exports = errorHandler;
