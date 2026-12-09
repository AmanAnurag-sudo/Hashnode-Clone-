const Notification = require('../models/Notification');

const createNotification = async (data, eventDescription) => {
  try {
    await Notification.create(data);
  } catch (error) {
    console.error(`Failed to save ${eventDescription} notification:`, error);
  }
};

module.exports = createNotification;
