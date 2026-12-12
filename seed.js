// Optional: fills the database with a demo student so the garden looks alive.
//   npm run seed      ->  login: demo@bloom.app / demo1234
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Task = require('./models/Task');

const day = (n, hour = 23) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(hour, 59, 0, 0);
  return d;
};

(async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/bloom');
  await User.deleteOne({ email: 'demo@bloom.app' });
  const user = await User.create({ name: 'Demo Student', email: 'demo@bloom.app', passwordHash: await bcrypt.hash('demo1234', 12) });
  await Task.deleteMany({ user: user._id });

  const done = (n) => day(-n, 12);
  await Task.insertMany([
    { title: 'Revise DBMS normalization', category: 'Study', priority: 'High', status: 'In Progress', dueDate: day(1), focusMinutes: 50, description: '1NF to BCNF with worked examples.' },
    { title: 'Web Dev minor project report', category: 'Project', priority: 'High', status: 'Pending', dueDate: day(4), description: 'Add screenshots and ER diagram.' },
    { title: 'Operating Systems assignment 3', category: 'Assignment', priority: 'Medium', status: 'Pending', dueDate: day(-1) },
    { title: 'Mid-term: Computer Networks', category: 'Exam', priority: 'High', status: 'Pending', dueDate: day(6) },
    { title: 'Morning run', category: 'Health', priority: 'Low', status: 'Completed', dueDate: day(0), completedAt: done(0), focusMinutes: 30 },
    { title: 'Submit scholarship form', category: 'Personal', priority: 'Medium', status: 'Completed', dueDate: day(-1), completedAt: done(1), focusMinutes: 20 },
    { title: 'Data Structures lab record', category: 'Assignment', priority: 'Medium', status: 'Completed', dueDate: day(-2), completedAt: done(2), focusMinutes: 75 },
    { title: 'Read chapter on REST APIs', category: 'Study', priority: 'Low', status: 'Completed', dueDate: day(-3), completedAt: done(3), focusMinutes: 45 },
    { title: 'Plan group project demo', category: 'Project', priority: 'Medium', status: 'In Progress', dueDate: day(3), focusMinutes: 25 },
    { title: 'Call home', category: 'Personal', priority: 'Low', status: 'Pending', dueDate: day(2) },
  ].map((t) => ({ ...t, user: user._id })));

  console.log('Seeded. Log in with demo@bloom.app / demo1234');
  await mongoose.disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
