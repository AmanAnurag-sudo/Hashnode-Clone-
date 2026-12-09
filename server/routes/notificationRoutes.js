const express = require('express');
const router = express.Router();

const {
  getNotifications,
  markNotificationAsRead
} = require('../controllers/notificationController');
const authMiddleware = require('../middleware/authMiddleware');

router.get('/', authMiddleware, getNotifications);
router.patch('/:notificationId/read', authMiddleware, markNotificationAsRead);

module.exports = router;
