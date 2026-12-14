import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  // Derived from `name` via slugify() at signup - not user-editable, always
  // re-checked for uniqueness server-side. Doubles as a login identifier.
  username: { type: String, required: true, unique: true, trim: true, lowercase: true },
  email: { type: String, trim: true, lowercase: true }, // no default: see the index below
  passwordHash: { type: String, required: true },
  passwordVersion: { type: Number, default: 0 }, // bumped to drop other sessions
  // Pending password reset: only the hash of the token is stored.
  reset: {
    tokenHash: String,
    expiresAt: Date,
    sentAt: Date,
  },
  createdAt: { type: Date, default: Date.now },
  // Google Calendar link (see calendarController). `url` is a secret: never send it back or log it.
  gcal: {
    url: { type: String, default: null },
    lastSyncAt: { type: Date, default: null },
    lastError: { type: String, default: null },
    dismissed: { type: [String], default: [] }, // externalIds deleted in Trilho (any calendar)
  },
  // Published Outlook calendar, same rules: `url` is a secret.
  outlook: {
    url: { type: String, default: null },
    lastSyncAt: { type: Date, default: null },
    lastError: { type: String, default: null },
  },
});

// Accounts created before e-mail existed have none, and must not collide.
userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: 'string' } } });

export default mongoose.model('User', userSchema);
