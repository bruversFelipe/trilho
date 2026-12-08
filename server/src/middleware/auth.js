import jwt from 'jsonwebtoken';
import User from '../models/User.js';

/** Requires a valid "Authorization: Bearer <token>" header, and attaches
 * req.userId so every route/controller downstream can scope data to it. The
 * token's password version must still be the account's: changing or resetting
 * the password drops every other session. */
export function createRequireAuth(findVersion) {
  return async function requireAuth(req, res, next) {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;

    if (!token) {
      return res.status(401).json({ error: 'Nao autenticado' });
    }

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      return res.status(401).json({ error: 'Token invalido' });
    }

    let version;
    try {
      version = await findVersion(payload.sub);
    } catch (err) {
      return next(err); // a database hiccup must not log people out
    }
    // Tokens issued before versions existed count as version 0.
    if (version === null || version !== (payload.v || 0)) {
      return res.status(401).json({ error: 'Token invalido' });
    }

    req.userId = payload.sub;
    next();
  };
}

export const requireAuth = createRequireAuth(async (userId) => {
  const user = await User.findById(userId).select('passwordVersion').lean();
  return user ? user.passwordVersion || 0 : null;
});
