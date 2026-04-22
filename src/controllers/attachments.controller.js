const fs = require('fs');
const path = require('path');
const { Attachment, Task, User } = require('../models');

const findTask = async (taskId) => Task.findOne({ where: { id: taskId, is_active: true } });

exports.uploadAttachment = async (req, res, next) => {
  try {
    const task = await findTask(req.params.taskId);
    if (!task) {
      // Clean up uploaded file if task not found
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(404).json({ success: false, error: 'Task not found' });
    }

    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No file uploaded' });
    }

    const attachment = await Attachment.create({
      task_id: req.params.taskId,
      uploader_id: req.user.id,
      filename: req.file.originalname,
      storage_path: req.file.path,
      mime_type: req.file.mimetype,
      size_bytes: req.file.size,
    });

    res.status(201).json({ success: true, data: attachment });
  } catch (err) {
    if (req.file) fs.unlinkSync(req.file.path);
    next(err);
  }
};

exports.getAttachments = async (req, res, next) => {
  try {
    const task = await findTask(req.params.taskId);
    if (!task) return res.status(404).json({ success: false, error: 'Task not found' });

    const attachments = await Attachment.findAll({
      where: { task_id: req.params.taskId },
      include: [{ model: User, as: 'uploader', attributes: ['id', 'username', 'full_name'] }],
      order: [['created_at', 'DESC']],
    });

    res.json({ success: true, data: attachments });
  } catch (err) {
    next(err);
  }
};

exports.downloadAttachment = async (req, res, next) => {
  try {
    const attachment = await Attachment.findOne({
      where: { id: req.params.attachmentId, task_id: req.params.taskId },
    });
    if (!attachment) return res.status(404).json({ success: false, error: 'Attachment not found' });

    const absPath = path.resolve(attachment.storage_path);
    if (!fs.existsSync(absPath)) {
      return res.status(404).json({ success: false, error: 'File not found on disk' });
    }

    res.download(absPath, attachment.filename);
  } catch (err) {
    next(err);
  }
};

exports.deleteAttachment = async (req, res, next) => {
  try {
    const attachment = await Attachment.findOne({
      where: { id: req.params.attachmentId, task_id: req.params.taskId },
    });
    if (!attachment) return res.status(404).json({ success: false, error: 'Attachment not found' });

    const isUploader = attachment.uploader_id === req.user.id;
    const isPrivileged = ['owner', 'admin'].includes(req.membership?.role);

    if (!isUploader && !isPrivileged) {
      return res.status(403).json({ success: false, error: 'Not allowed to delete this attachment' });
    }

    // Remove file from disk
    const absPath = path.resolve(attachment.storage_path);
    if (fs.existsSync(absPath)) fs.unlinkSync(absPath);

    await attachment.destroy();
    res.json({ success: true, data: { message: 'Attachment deleted' } });
  } catch (err) {
    next(err);
  }
};
