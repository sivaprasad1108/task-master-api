const router = require('express').Router({ mergeParams: true });
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/auth');
const checkTeamRole = require('../middleware/checkTeamRole');
const ctrl = require('../controllers/projects.controller');

// All project routes require team membership
router.use(authenticate, checkTeamRole());

router.post(
  '/',
  [body('name').trim().notEmpty().withMessage('Project name is required')],
  validate,
  ctrl.createProject
);

router.get('/', ctrl.getProjects);

router.get('/:projectId', ctrl.getProject);

router.patch(
  '/:projectId',
  checkTeamRole('owner', 'admin'),
  [body('name').optional().trim().notEmpty()],
  validate,
  ctrl.updateProject
);

router.delete('/:projectId', checkTeamRole('owner', 'admin'), ctrl.deleteProject);

module.exports = router;
