import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { supabase } from '../supabaseClient.js';

const AUTH_CACHE_TTL_MS = 45_000;
const AUTH_CACHE_MAX_ENTRIES = 500;
const authCache = new Map();
const inFlightAuth = new Map();

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function getJwtExpiryMs(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    return typeof payload?.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

function getCachedAuth(tokenHash) {
  const entry = authCache.get(tokenHash);
  if (!entry) return null;
  if (Date.now() >= entry.expiresAt) {
    authCache.delete(tokenHash);
    return null;
  }
  return entry;
}

function setCachedAuth(tokenHash, token, resolved) {
  const now = Date.now();
  const jwtExpMs = getJwtExpiryMs(token);
  const maxAllowedExp = jwtExpMs ? jwtExpMs - 1000 : now + AUTH_CACHE_TTL_MS;
  const expiresAt = Math.min(now + AUTH_CACHE_TTL_MS, maxAllowedExp);
  if (expiresAt <= now) return;

  if (authCache.size >= AUTH_CACHE_MAX_ENTRIES) {
    for (const [k, v] of authCache) {
      if (now >= v.expiresAt) authCache.delete(k);
    }
    if (authCache.size >= AUTH_CACHE_MAX_ENTRIES) {
      const oldestKey = authCache.keys().next().value;
      if (oldestKey) authCache.delete(oldestKey);
    }
  }

  authCache.set(tokenHash, { ...resolved, expiresAt });
}

export function invalidateAuthCacheForUser(userId) {
  if (!userId) return;
  for (const [key, entry] of authCache) {
    if (entry?.user?.id === userId) {
      authCache.delete(key);
    }
  }
}

function getDisplayName(user) {
  return (
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    (user.email ? user.email.split('@')[0] : null) ||
    'Staff'
  );
}

export async function verifyAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Access denied. No active session token provided.' });
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return res.status(401).json({ error: 'Access denied. No active session token provided.' });
    }

    const tokenHash = hashToken(token);
    const cached = getCachedAuth(tokenHash);
    if (cached) {
      req.user = cached.user;
      req.userRole = cached.userRole;
      req.isAdmin = cached.isAdmin;
      req.userName = cached.userName;
      req.userEmail = cached.userEmail;
      return next();
    }

    // Coalesce concurrent auth verifications for the same token (e.g. parallel dashboard loads)
    let authPromise = inFlightAuth.get(tokenHash);
    if (!authPromise) {
      authPromise = supabase.auth.getUser(token).finally(() => {
        inFlightAuth.delete(tokenHash);
      });
      inFlightAuth.set(tokenHash, authPromise);
    }

    const { data: { user }, error } = await authPromise;
    if (error || !user) {
      authCache.delete(tokenHash);
      return res.status(401).json({ error: 'Access denied. Session has expired or is invalid.' });
    }

    if (user.user_metadata?.is_archived === true) {
      authCache.delete(tokenHash);
      return res.status(403).json({ error: 'Access denied. This account has been archived.' });
    }

    const rawRole = String(user.app_metadata?.role || user.user_metadata?.role || 'Staff').toLowerCase();
    const isAdmin = rawRole === 'admin';
    const resolved = {
      user,
      userRole: isAdmin ? 'admin' : 'staff',
      isAdmin,
      userName: getDisplayName(user),
      userEmail: user.email || 'staff@swinesync.ag',
    };

    setCachedAuth(tokenHash, token, resolved);

    req.user = resolved.user;
    req.userRole = resolved.userRole;
    req.isAdmin = resolved.isAdmin;
    req.userName = resolved.userName;
    req.userEmail = resolved.userEmail;

    next();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

export async function verifyAdmin(req, res, next) {
  return verifyAuth(req, res, () => {
    if (!req.isAdmin) {
      return res.status(403).json({ error: 'Access denied. Administrative privileges are required.' });
    }
    return next();
  });
}
