const { Project } = require('../models');

// For task routes: resolve the project's team and store it on req for checkTeamRole.
const resolveTeamId = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    if (!projectId) return next();

    const project = await Project.findOne({ where: { id: projectId, is_active: true } });
    if (!project) {
      return res.status(404).json({ success: false, error: 'Project not found' });
    }

    req.teamId = project.team_id;
    req.project = project;
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = resolveTeamId;
