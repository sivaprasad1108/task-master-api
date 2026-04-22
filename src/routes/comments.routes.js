const router = require('express').Router({ mergeParams: true });
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/auth');
const checkTeamRole = require('../middleware/checkTeamRole');
const ctrl = require('../controllers/comments.controller');

// Resolve teamId from the task's project, then verify membership
const resolveTeamFromTask = require('../middleware/resolveTeamFromTask');

router.use(authenticate, resolveTeamFromTask, checkTeamRole());

router.post(
  '/',
  [body('body').trim().notEmpty().withMessage('Comment body is required')],
  validate,
  ctrl.addComment
);

router.get('/', ctrl.getComments);

router.patch(
  '/:commentId',
  [body('body').trim().notEmpty().withMessage('Comment body is required')],
  validate,
  ctrl.updateComment
);

router.delete('/:commentId', ctrl.deleteComment);

module.exports = router;
