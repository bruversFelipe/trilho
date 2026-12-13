import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { createExampleData } from '../utils/exampleData.js';
import { slugify } from '../utils/slug.js';
import { isValidNewPassword, loginFilter, normalizeEmail } from '../utils/account.js';
import { sendResetEmail } from '../utils/mailer.js';

const EMAIL_TAKEN = 'Esse e-mail ja esta em uso';
const SHORT_PASSWORD = 'A senha precisa de pelo menos 6 caracteres';

function signToken(user) {
  // No expiresIn on purpose - the frontend keeps this in localStorage indefinitely.
  const payload = { sub: String(user._id), username: user.username, v: user.passwordVersion || 0 };
  return jwt.sign(payload, process.env.JWT_SECRET);
}

function publicUser(user) {
  return { id: String(user._id), username: user.username, name: user.name, email: user.email || null };
}

// Lets the signup form check, as someone types their name, what username they'd
// get and whether it's free - before they ever submit.
export async function checkSlug(req, res) {
  const slug = slugify(req.query.name);
  if (!slug) {
    return res.json({ slug: '', available: false });
  }

  const existing = await User.findOne({ username: slug });
  res.json({ slug, available: !existing });
}

export async function register(req, res) {
  const { name, password } = req.body;
  if (!name?.trim() || !password) {
    return res.status(400).json({ error: 'nome e password sao obrigatorios' });
  }

  const slug = slugify(name);
  if (!slug) {
    return res.status(400).json({ error: 'nome invalido' });
  }

  const email = normalizeEmail(req.body.email);
  if (!email) {
    return res.status(400).json({ error: 'E-mail invalido' });
  }
  if (!isValidNewPassword(password)) {
    return res.status(400).json({ error: SHORT_PASSWORD });
  }

  // Re-check server-side regardless of what the live availability check said -
  // the username is derived, never taken as-is from the client.
  const existing = await User.findOne({ username: slug });
  if (existing) {
    return res.status(409).json({ error: 'Esse nome de usuario ja existe' });
  }

  if (await User.findOne({ email })) {
    return res.status(409).json({ error: EMAIL_TAKEN });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  let user;
  try {
    user = await User.create({ name: name.trim(), username: slug, email, passwordHash });
  } catch (err) {
    // Two signups at once: the unique index is what really decides.
    if (err.code !== 11000) throw err;
    return res.status(409).json({ error: 'Usuario ou e-mail ja em uso' });
  }

  await createExampleData(user._id);

  res.status(201).json({ token: signToken(user), user: publicUser(user) });
}

export async function login(req, res) {
  const { username, password } = req.body;
  if (!username?.trim() || !password) {
    return res.status(400).json({ error: 'username e password sao obrigatorios' });
  }

  const user = await User.findOne(loginFilter(username));
  if (!user) {
    return res.status(401).json({ error: 'Usuario ou senha invalidos' });
  }

  const passwordOk = await bcrypt.compare(password, user.passwordHash);
  if (!passwordOk) {
    return res.status(401).json({ error: 'Usuario ou senha invalidos' });
  }

  res.json({ token: signToken(user), user: publicUser(user) });
}

export async function getMe(req, res) {
  const user = await User.findById(req.userId);
  res.json(publicUser(user));
}

const passwordMatches = (user, password) =>
  typeof password === 'string' && bcrypt.compare(password, user.passwordHash);

// Wrong current password is 400, never 401: the client logs out on 401.
const WRONG_PASSWORD = 'Senha atual incorreta';

export async function updateMe(req, res) {
  const { name, email, currentPassword } = req.body;
  const user = await User.findById(req.userId);

  if (name !== undefined) {
    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'nome invalido' });
    }
    user.name = name.trim(); // the username stays as it was
  }

  if (email !== undefined) {
    const next = normalizeEmail(email);
    if (!next) {
      return res.status(400).json({ error: 'E-mail invalido' });
    }
    if (next !== user.email) {
      // The first e-mail is free; replacing it could hand the account to someone else.
      if (user.email && !(await passwordMatches(user, currentPassword))) {
        return res.status(400).json({ error: WRONG_PASSWORD });
      }
      if (await User.findOne({ email: next })) {
        return res.status(409).json({ error: EMAIL_TAKEN });
      }
      user.email = next;
      user.reset = undefined; // a link sent to the old address stops working
    }
  }

  try {
    await user.save();
  } catch (err) {
    if (err.code !== 11000) throw err;
    return res.status(409).json({ error: EMAIL_TAKEN });
  }
  res.json(publicUser(user));
}

export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.userId);

  if (!(await passwordMatches(user, currentPassword))) {
    return res.status(400).json({ error: WRONG_PASSWORD });
  }
  if (!isValidNewPassword(newPassword)) {
    return res.status(400).json({ error: SHORT_PASSWORD });
  }

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  user.passwordVersion = (user.passwordVersion || 0) + 1;
  user.reset = undefined;
  await user.save();
  res.json({ token: signToken(user) });
}

const RESET_TTL_MS = 60 * 60 * 1000;
const RESEND_WAIT_MS = 60 * 1000;
const hashToken = (token) => createHash('sha256').update(token).digest('hex');

// Always answers the same, so nobody can find out who has an account.
export async function forgotPassword(req, res) {
  const { identifier } = req.body;
  if (typeof identifier === 'string' && identifier.trim()) {
    const token = randomBytes(32).toString('hex');
    const now = Date.now();
    // One atomic step claims the send, so two requests can't both go through.
    const user = await User.findOneAndUpdate(
      {
        email: { $type: 'string' },
        ...loginFilter(identifier),
        $or: [{ 'reset.sentAt': null }, { 'reset.sentAt': { $lt: new Date(now - RESEND_WAIT_MS) } }],
      },
      { reset: { tokenHash: hashToken(token), expiresAt: new Date(now + RESET_TTL_MS), sentAt: new Date(now) } },
      { new: true }
    );
    if (user) {
      const link = `${process.env.APP_URL || 'https://app.trilho.me'}/?reset=${token}`;
      try {
        // Awaited: Lambda freezes as soon as the response is sent.
        await sendResetEmail({ to: user.email, name: user.name, link });
      } catch (err) {
        console.error(err.message);
        await User.updateOne({ _id: user._id }, { $unset: { reset: 1 } });
      }
    }
  }
  res.json({ ok: true });
}

export async function resetPassword(req, res) {
  const { token, password } = req.body;
  if (!isValidNewPassword(password)) {
    return res.status(400).json({ error: SHORT_PASSWORD });
  }

  // Filter and removal in one step: the link works once.
  const user =
    typeof token === 'string' &&
    (await User.findOneAndUpdate(
      { 'reset.tokenHash': hashToken(token), 'reset.expiresAt': { $gt: new Date() } },
      {
        $set: { passwordHash: await bcrypt.hash(password, 10) },
        $inc: { passwordVersion: 1 },
        $unset: { reset: 1 },
      },
      { new: true }
    ));
  if (!user) {
    return res.status(400).json({ error: 'Link invalido ou expirado' });
  }

  res.json({ token: signToken(user), user: publicUser(user) });
}
