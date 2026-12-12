const mongoose = require('mongoose');
const { CATEGORY_NAMES, PRIORITIES, STATUSES } = require('../utils/helpers');

const taskSchema = new mongoose.Schema(
  {
    // Every task belongs to exactly one student; all queries filter by this field.
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    category: { type: String, enum: CATEGORY_NAMES, default: 'Study' },
    dueDate: { type: Date, required: true },
    priority: { type: String, enum: PRIORITIES, default: 'Medium' },
    status: { type: String, enum: STATUSES, default: 'Pending' },
    completedAt: { type: Date },
    // Minutes spent in the focus timer ("watering" the plant).
    focusMinutes: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

taskSchema.index({ user: 1, status: 1, dueDate: 1 });

module.exports = mongoose.model('Task', taskSchema);
