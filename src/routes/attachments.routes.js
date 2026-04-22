const router = require('express').Router({ mergeParams: true });
const authenticate = require('../middleware/auth');
const resolveTeamFromTask = require('../middleware/resolveTeamFromTask');
const checkTeamRole = require('../middleware/checkTeamRole');
const upload = require('../config/multer');
const ctrl = require('../controllers/attachments.controller');

router.use(authenticate, resolveTeamFromTask, checkTeamRole());

router.post('/', upload.single('file'), ctrl.uploadAttachment);

router.get('/', ctrl.getAttachments);

router.get('/:attachmentId/download', ctrl.downloadAttachment);

router.delete('/:attachmentId', ctrl.deleteAttachment);

module.exports = router;
