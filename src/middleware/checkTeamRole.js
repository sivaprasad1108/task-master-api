const { TeamMember } = require('../models');

// req.teamId comes from resolveTeamId/resolveTeamFromTask for nested routes.
// For direct team routes, fall back to the URL param (:teamId or :id).
const checkTeamRole = (...allowedRoles) => async (req, res, next) => {
  try {
    const teamId = req.teamId || req.params.teamId || req.params.id;

    const membership = await TeamMember.findOne({
      where: { team_id: teamId, user_id: req.user.id },
    });

    if (!membership) {
      return res.status(403).json({ success: false, error: 'You are not a member of this team' });
    }

    if (allowedRoles.length && !allowedRoles.includes(membership.role)) {
      return res.status(403).json({ success: false, error: 'Insufficient team role' });
    }

    req.membership = membership;
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = checkTeamRole;
