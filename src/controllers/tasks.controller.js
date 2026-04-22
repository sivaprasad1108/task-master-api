const { Op } = require('sequelize');
const { Task, Project, User, TeamMember } = require('../models');

const VALID_STATUSES = ['todo', 'in_progress', 'in_review', 'done'];

const findActiveProject = async (projectId) =>
  Project.findOne({ where: { id: projectId, is_active: true } });

const validateAssignee = async (assigneeId, teamId) => {
  if (!assigneeId) return true;
  const member = await TeamMember.findOne({ where: { team_id: teamId, user_id: assigneeId } });
  return !!member;
};

exports.createTask = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    const { title, description, due_date, status, priority, assignee_id } = req.body;

    const project = await findActiveProject(projectId);
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

    if (assignee_id) {
      const valid = await validateAssignee(assignee_id, project.team_id);
      if (!valid) return res.status(400).json({ success: false, error: 'Assignee must be a team member' });
    }

    const task = await Task.create({
      project_id: projectId,
      creator_id: req.user.id,
      assignee_id,
      title,
      description,
      due_date,
      status,
      priority,
    });

    res.status(201).json({ success: true, data: task });
  } catch (err) {
    next(err);
  }
};

exports.getTasks = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    const {
      status, priority, assignee_id, search,
      sortBy = 'created_at', sortOrder = 'DESC',
      page = 1, limit = 20,
    } = req.query;

    const where = { project_id: projectId, is_active: true };

    if (status) where.status = { [Op.in]: status.split(',') };
    if (priority) where.priority = priority;
    if (assignee_id) where.assignee_id = assignee_id;

    if (search) {
      where[Op.or] = [
        { title: { [Op.iLike]: `%${search}%` } },
        { description: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const validSortBy = ['created_at', 'due_date', 'priority', 'title'].includes(sortBy)
      ? sortBy : 'created_at';
    const validOrder = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
    const offset = (pageNum - 1) * limitNum;

    const { count, rows } = await Task.findAndCountAll({
      where,
      include: [
        { model: User, as: 'creator', attributes: ['id', 'username', 'full_name', 'avatar_url'] },
        { model: User, as: 'assignee', attributes: ['id', 'username', 'full_name', 'avatar_url'] },
      ],
      order: [[validSortBy, validOrder]],
      limit: limitNum,
      offset,
    });

    res.json({
      success: true,
      data: rows,
      meta: { total: count, page: pageNum, limit: limitNum, pages: Math.ceil(count / limitNum) },
    });
  } catch (err) {
    next(err);
  }
};

exports.getTask = async (req, res, next) => {
  try {
    const task = await Task.findOne({
      where: { id: req.params.taskId, project_id: req.params.projectId, is_active: true },
      include: [
        { model: User, as: 'creator', attributes: ['id', 'username', 'full_name', 'avatar_url'] },
        { model: User, as: 'assignee', attributes: ['id', 'username', 'full_name', 'avatar_url'] },
        { model: Project, as: 'project', attributes: ['id', 'name'] },
      ],
    });
    if (!task) return res.status(404).json({ success: false, error: 'Task not found' });
    res.json({ success: true, data: task });
  } catch (err) {
    next(err);
  }
};

exports.updateTask = async (req, res, next) => {
  try {
    const task = await Task.findOne({
      where: { id: req.params.taskId, project_id: req.params.projectId, is_active: true },
      include: [{ model: Project, as: 'project' }],
    });
    if (!task) return res.status(404).json({ success: false, error: 'Task not found' });

    const { title, description, due_date, status, priority, assignee_id } = req.body;

    if (assignee_id !== undefined && assignee_id !== null) {
      const valid = await validateAssignee(assignee_id, task.project.team_id);
      if (!valid) return res.status(400).json({ success: false, error: 'Assignee must be a team member' });
    }

    await task.update({ title, description, due_date, status, priority, assignee_id });
    res.json({ success: true, data: task });
  } catch (err) {
    next(err);
  }
};

exports.deleteTask = async (req, res, next) => {
  try {
    const task = await Task.findOne({
      where: { id: req.params.taskId, project_id: req.params.projectId, is_active: true },
    });
    if (!task) return res.status(404).json({ success: false, error: 'Task not found' });

    // Only creator or admin/owner can delete
    const membership = req.membership; // set by checkTeamRole in route
    if (task.creator_id !== req.user.id && !['owner', 'admin'].includes(membership?.role)) {
      return res.status(403).json({ success: false, error: 'Not allowed to delete this task' });
    }

    await task.update({ is_active: false });
    res.json({ success: true, data: { message: 'Task deleted' } });
  } catch (err) {
    next(err);
  }
};

exports.getMyTasks = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const where = { assignee_id: req.user.id, is_active: true };

    if (status) {
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          error: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}`,
        });
      }
      where.status = status;
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

    const { count, rows } = await Task.findAndCountAll({
      where,
      include: [
        { model: Project, as: 'project', attributes: ['id', 'name'] },
        { model: User, as: 'creator', attributes: ['id', 'username', 'full_name'] },
      ],
      order: [['due_date', 'ASC'], ['created_at', 'DESC']],
      limit: limitNum,
      offset: (pageNum - 1) * limitNum,
    });

    res.json({
      success: true,
      data: rows,
      meta: { total: count, page: pageNum, limit: limitNum, pages: Math.ceil(count / limitNum) },
    });
  } catch (err) {
    next(err);
  }
};
