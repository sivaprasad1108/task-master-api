const router = require('express').Router();
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/auth');
const ctrl = require('../controllers/ai.controller');

router.post(
  '/generate-description',
  authenticate,
  [
    body('title').trim().notEmpty().withMessage('title is required'),
    body('context').optional().trim(),
  ],
  validate,
  ctrl.generateDescription
);

router.post(
  '/summarize-task',
  authenticate,
  [
    body('title').trim().notEmpty().withMessage('title is required'),
    body('description').optional().trim(),
    body('comments').optional().isArray().withMessage('comments must be an array of strings'),
  ],
  validate,
  ctrl.summarizeTask
);

module.exports = router;
