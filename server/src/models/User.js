import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  // Derived from `name` via slugify() at signup - not user-editable, always
  // re-checked for uniqueness server-side. Doubles as the login identifier.
  username: { type: String, required: true, unique: true, trim: true, lowercase: true },
  passwordHash: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
  // Google Calendar link (see calendarController). `url` is a secret: never send it back or log it.
  gcal: {
    url: { type: String, default: null },
    lastSyncAt: { type: Date, default: null },
    lastError: { type: String, default: null },
    dismissed: { type: [String], default: [] }, // externalIds deleted in Trilho
  },
});

export default mongoose.model('User', userSchema);
