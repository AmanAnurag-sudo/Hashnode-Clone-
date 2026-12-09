const mongoose = require('mongoose');
const Notification = require('../models/Notification');

const getNotifications = async (req, res) => {
  try {
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ recipient: req.user._id })
        .populate('actor', 'name username profileImage')
        .populate('post', 'title slug')
        .sort({ createdAt: -1, _id: -1 })
        .limit(30),
      Notification.countDocuments({ recipient: req.user._id, readAt: null })
    ]);

    return res.status(200).json({
      success: true,
      notifications,
      unreadCount
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

const markNotificationAsRead = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.notificationId)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid notification ID'
    });
  }

  try {
    const notification = await Notification.findOne({
      _id: req.params.notificationId,
      recipient: req.user._id
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    if (!notification.readAt) {
      notification.readAt = new Date();
      await notification.save();
    }

    return res.status(200).json({
      success: true,
      notification
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  getNotifications,
  markNotificationAsRead
};
