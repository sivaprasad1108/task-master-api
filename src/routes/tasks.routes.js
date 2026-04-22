const router = require('express').Router({ mergeParams: true });
const { body, query } = require('express-validator');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/auth');
const checkTeamRole = require('../middleware/checkTeamRole');
const ctrl = require('../controllers/tasks.controller');

// Helper: resolve teamId from projectId for nested routes
const resolveTeamId = require('../middleware/resolveTeamId');

// All routes require auth + team membership (resolved from projectId)
router.use(authenticate, resolveTeamId, checkTeamRole());

router.post(
  '/',
  [
    body('title').trim().notEmpty().withMessage('Title is required'),
    body('due_date').optional().isDate().withMessage('due_date must be a valid date (YYYY-MM-DD)'),
    body('status').optional().isIn(['todo', 'in_progress', 'in_review', 'done']),
    body('priority').optional().isIn(['low', 'medium', 'high']),
    body('assignee_id').optional().isUUID(),
  ],
  validate,
  ctrl.createTask
);

router.get('/', ctrl.getTasks);

router.get('/:taskId', ctrl.getTask);

router.patch(
  '/:taskId',
  [
    body('title').optional().trim().notEmpty(),
    body('due_date').optional().isDate(),
    body('status').optional().isIn(['todo', 'in_progress', 'in_review', 'done']),
    body('priority').optional().isIn(['low', 'medium', 'high']),
    body('assignee_id').optional({ nullable: true }).isUUID(),
  ],
  validate,
  ctrl.updateTask
);

router.delete('/:taskId', ctrl.deleteTask);

module.exports = router;
