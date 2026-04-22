const { Task, Project } = require('../models');

// For comment/attachment routes: resolve the task's team and store it on req for checkTeamRole.
const resolveTeamFromTask = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    if (!taskId) return next();

    const task = await Task.findOne({
      where: { id: taskId, is_active: true },
      include: [{ model: Project, as: 'project' }],
    });

    if (!task) {
      return res.status(404).json({ success: false, error: 'Task not found' });
    }

    req.teamId = task.project.team_id;
    req.task = task;
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = resolveTeamFromTask;
