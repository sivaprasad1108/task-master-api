const { Comment, Task, User } = require('../models');

const findTask = (taskId) => Task.findOne({ where: { id: taskId, is_active: true } });

exports.addComment = async (req, res, next) => {
  try {
    const task = await findTask(req.params.taskId);
    if (!task) return res.status(404).json({ success: false, error: 'Task not found' });

    const comment = await Comment.create({
      task_id: req.params.taskId,
      author_id: req.user.id,
      body: req.body.body,
    });

    const result = await Comment.findByPk(comment.id, {
      include: [{ model: User, as: 'author', attributes: ['id', 'username', 'full_name', 'avatar_url'] }],
    });

    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

exports.getComments = async (req, res, next) => {
  try {
    const task = await findTask(req.params.taskId);
    if (!task) return res.status(404).json({ success: false, error: 'Task not found' });

    const page = Math.max(1, parseInt(req.query.page || 1, 10));
    const limit = Math.min(50, parseInt(req.query.limit || 20, 10));

    const { count, rows } = await Comment.findAndCountAll({
      where: { task_id: req.params.taskId },
      include: [{ model: User, as: 'author', attributes: ['id', 'username', 'full_name', 'avatar_url'] }],
      order: [['created_at', 'ASC']],
      limit,
      offset: (page - 1) * limit,
    });

    res.json({ success: true, data: rows, meta: { total: count, page, limit } });
  } catch (err) {
    next(err);
  }
};

exports.updateComment = async (req, res, next) => {
  try {
    const comment = await Comment.findOne({
      where: { id: req.params.commentId, task_id: req.params.taskId },
    });
    if (!comment) return res.status(404).json({ success: false, error: 'Comment not found' });

    if (comment.author_id !== req.user.id) {
      return res.status(403).json({ success: false, error: 'You can only edit your own comments' });
    }

    await comment.update({ body: req.body.body });
    res.json({ success: true, data: comment });
  } catch (err) {
    next(err);
  }
};

exports.deleteComment = async (req, res, next) => {
  try {
    const comment = await Comment.findOne({
      where: { id: req.params.commentId, task_id: req.params.taskId },
    });
    if (!comment) return res.status(404).json({ success: false, error: 'Comment not found' });

    const isAuthor = comment.author_id === req.user.id;
    const isPrivileged = ['owner', 'admin'].includes(req.membership?.role);

    if (!isAuthor && !isPrivileged) {
      return res.status(403).json({ success: false, error: 'Not allowed to delete this comment' });
    }

    await comment.destroy();
    res.json({ success: true, data: { message: 'Comment deleted' } });
  } catch (err) {
    next(err);
  }
};
