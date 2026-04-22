const router = require('express').Router();
const { body, param } = require('express-validator');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/auth');
const checkTeamRole = require('../middleware/checkTeamRole');
const ctrl = require('../controllers/teams.controller');

// Team CRUD
router.post(
  '/',
  authenticate,
  [body('name').trim().notEmpty().withMessage('Team name is required')],
  validate,
  ctrl.createTeam
);

router.get('/', authenticate, ctrl.getMyTeams);

router.get('/:id', authenticate, checkTeamRole(), ctrl.getTeam);

router.patch(
  '/:id',
  authenticate,
  checkTeamRole('owner', 'admin'),
  [body('name').optional().trim().notEmpty()],
  validate,
  ctrl.updateTeam
);

router.delete('/:id', authenticate, checkTeamRole('owner'), ctrl.deleteTeam);

// Members
router.get('/:id/members', authenticate, checkTeamRole(), ctrl.getMembers);

router.post(
  '/:id/members',
  authenticate,
  checkTeamRole('owner', 'admin'),
  [
    body('user_id').isUUID().withMessage('Valid user_id required'),
    body('role').optional().isIn(['admin', 'member']).withMessage('Role must be admin or member'),
  ],
  validate,
  ctrl.addMember
);

router.delete(
  '/:id/members/:userId',
  authenticate,
  checkTeamRole('owner', 'admin'),
  ctrl.removeMember
);

router.patch(
  '/:id/members/:userId/role',
  authenticate,
  checkTeamRole('owner'),
  [body('role').isIn(['admin', 'member']).withMessage('Role must be admin or member')],
  validate,
  ctrl.updateMemberRole
);

module.exports = router;
