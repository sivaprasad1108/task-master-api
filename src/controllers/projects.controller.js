const { Project, Team } = require('../models');

exports.createProject = async (req, res, next) => {
  try {
    const { name, description } = req.body;
    const { teamId } = req.params;

    const project = await Project.create({ team_id: teamId, name, description });
    res.status(201).json({ success: true, data: project });
  } catch (err) {
    next(err);
  }
};

exports.getProjects = async (req, res, next) => {
  try {
    const projects = await Project.findAll({
      where: { team_id: req.params.teamId, is_active: true },
      order: [['created_at', 'DESC']],
    });
    res.json({ success: true, data: projects });
  } catch (err) {
    next(err);
  }
};

exports.getProject = async (req, res, next) => {
  try {
    const project = await Project.findOne({
      where: { id: req.params.projectId, team_id: req.params.teamId, is_active: true },
    });
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });
    res.json({ success: true, data: project });
  } catch (err) {
    next(err);
  }
};

exports.updateProject = async (req, res, next) => {
  try {
    const project = await Project.findOne({
      where: { id: req.params.projectId, team_id: req.params.teamId, is_active: true },
    });
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

    const { name, description } = req.body;
    await project.update({ name, description });
    res.json({ success: true, data: project });
  } catch (err) {
    next(err);
  }
};

exports.deleteProject = async (req, res, next) => {
  try {
    const project = await Project.findOne({
      where: { id: req.params.projectId, team_id: req.params.teamId, is_active: true },
    });
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

    await project.update({ is_active: false });
    res.json({ success: true, data: { message: 'Project deleted' } });
  } catch (err) {
    next(err);
  }
};
