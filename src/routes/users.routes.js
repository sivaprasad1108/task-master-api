const router = require('express').Router();
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/auth');
const ctrl = require('../controllers/users.controller');

router.get('/me', authenticate, ctrl.getMe);

router.patch(
  '/me',
  authenticate,
  [
    body('full_name').optional().trim().isLength({ max: 100 }),
    body('avatar_url').optional().isURL().withMessage('Must be a valid URL'),
  ],
  validate,
  ctrl.updateMe
);

router.patch(
  '/me/password',
  authenticate,
  [
    body('current_password').notEmpty().withMessage('Current password is required'),
    body('new_password').isLength({ min: 6 }).withMessage('New password must be at least 6 characters'),
  ],
  validate,
  ctrl.changePassword
);

router.get('/:userId', authenticate, ctrl.getUser);

module.exports = router;
