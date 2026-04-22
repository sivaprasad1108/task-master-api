require('dotenv').config();
const app = require('./src/app');
const sequelize = require('./src/config/database');

// Import models so Sequelize registers them before sync
require('./src/models');

const PORT = process.env.PORT || 3000;

const start = async () => {
  try {
    await sequelize.authenticate();
    console.log('Database connection established.');

    // alter:true updates existing tables without dropping data
    await sequelize.sync({ alter: true });
    console.log('Database synced.');

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
};

start();
