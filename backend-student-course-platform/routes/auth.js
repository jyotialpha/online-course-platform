const express = require('express');
const crypto = require('crypto');
const axios = require('axios');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const loginLimiter = require('../middleware/rateLimit');
const { authenticateToken, restrictTo } = require('../middleware/auth');
const router = express.Router();

const safeSecretEquals = (provided, expected) => {
  if (typeof provided !== 'string' || typeof expected !== 'string' || !expected) {
    return false;
  }
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
};

// Admin Register - restricted to authenticated admins, or one-time bootstrap
// when no admin exists and ADMIN_SETUP_SECRET matches.
const authorizeAdminRegistration = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const bearer = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
    const token = bearer || req.cookies?.jwt;

    if (token) {
      return authenticateToken(req, res, () => restrictTo('admin')(req, res, next));
    }

    const hasAdmin = await User.exists({ role: 'admin' });
    if (
      !hasAdmin &&
      process.env.ADMIN_SETUP_SECRET &&
      safeSecretEquals(req.body?.setupSecret, process.env.ADMIN_SETUP_SECRET)
    ) {
      return next();
    }

    return res.status(403).json({ message: 'Admin authorization required' });
  } catch (error) {
    return res.status(500).json({ message: 'Server error' });
  }
};

// Admin Register
router.post('/admin/register', loginLimiter, authorizeAdminRegistration, async (req, res) => {
  try {
    const { username, password } = req.body;
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
      return res.status(400).json({ message: 'Username and password required' });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters long' });
    }
    const normalizedUsername = username.trim();
    const existingUser = await User.findOne({ username: normalizedUsername }).select('_id').lean();
    if (existingUser) {
      return res.status(400).json({ message: 'Username already exists' });
    }
    const hashedPassword = await bcrypt.hash(password, 12);
    const user = new User({
      username: normalizedUsername,
      password: hashedPassword,
      role: 'admin'
    });
    await user.save();
    res.status(201).json({ message: 'Admin registered' });
  } catch (error) {
    console.error('Admin register error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin Login
router.post('/admin/login', loginLimiter, async (req, res) => {
  try {
    const { username, password } = req.body;
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
      return res.status(400).json({ message: 'Username and password required' });
    }
    const user = await User.findOne({ username: username.trim() })
      .select('_id username role +password')
      .lean();
    if (!user || user.role !== 'admin' || !user.password) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    const token = jwt.sign(
      { id: user._id, username: user.username, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '5h' }
    );
    res.json({
      token,
      user: {
        id: user._id,
        username: user.username,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Google Sign-In for Students (verifies Google OAuth accessToken or idToken server-side)
router.post('/google-signin', loginLimiter, async (req, res) => {
  try {
    const { accessToken, idToken } = req.body;
    const expectedClientId = process.env.GOOGLE_CLIENT_ID;

    if (!expectedClientId) {
      console.error('GOOGLE_CLIENT_ID is not configured on the server');
      return res.status(500).json({ message: 'Google authentication is not configured' });
    }

    if ((!accessToken || typeof accessToken !== 'string') && (!idToken || typeof idToken !== 'string')) {
      return res.status(400).json({ message: 'Valid Google token is required' });
    }

    let verifiedProfile;
    try {
      if (idToken) {
        const tokenInfoRes = await axios.get('https://oauth2.googleapis.com/tokeninfo', {
          params: { id_token: idToken },
          timeout: 8000
        });
        const info = tokenInfoRes.data;
        if (info.aud !== expectedClientId || info.email_verified !== 'true' || !info.sub || !info.email) {
          return res.status(401).json({ message: 'Invalid Google ID token' });
        }
        verifiedProfile = {
          googleId: info.sub,
          email: info.email,
          name: info.name || info.email.split('@')[0],
          photoUrl: info.picture || ''
        };
      } else {
        // Verify tokeninfo and fetch userinfo in parallel (cuts Google login latency in half!)
        const [tokenInfoRes, profileRes] = await Promise.all([
          axios.get('https://oauth2.googleapis.com/tokeninfo', {
            params: { access_token: accessToken },
            timeout: 8000
          }),
          axios.get('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: { Authorization: `Bearer ${accessToken}` },
            timeout: 8000
          })
        ]);
        const info = tokenInfoRes.data;
        if ((info.aud !== expectedClientId && info.azp !== expectedClientId) || !info.sub) {
          return res.status(401).json({ message: 'Invalid Google access token' });
        }
        const profile = profileRes.data;
        if (profile.sub !== info.sub || profile.email_verified !== true || !profile.email) {
          return res.status(401).json({ message: 'Unable to verify Google profile' });
        }
        verifiedProfile = {
          googleId: profile.sub,
          email: profile.email,
          name: profile.name || profile.email.split('@')[0],
          photoUrl: profile.picture || ''
        };
      }
    } catch (verifyError) {
      console.error('Google token verification failed:', verifyError.response?.status || verifyError.message);
      return res.status(401).json({ message: 'Invalid or expired Google token' });
    }

    // Find existing student by verified Google ID (slim projection — excludes courses/tests)
    let user = await User.findOne({ googleId: verifiedProfile.googleId })
      .select('_id role email username profile googleProfile');

    if (!user) {
      user = new User({
        googleId: verifiedProfile.googleId,
        email: verifiedProfile.email,
        googleProfile: {
          name: verifiedProfile.name,
          photoUrl: verifiedProfile.photoUrl,
          email: verifiedProfile.email
        },
        role: 'student'
      });
      await user.save();
    } else {
      let dirty = false;
      if (!user.email && verifiedProfile.email) {
        user.email = verifiedProfile.email;
        dirty = true;
      }
      if (user.googleProfile?.name !== verifiedProfile.name || user.googleProfile?.photoUrl !== verifiedProfile.photoUrl) {
        user.googleProfile = {
          name: verifiedProfile.name,
          photoUrl: verifiedProfile.photoUrl,
          email: verifiedProfile.email
        };
        dirty = true;
      }
      if (dirty) await user.save();
    }

    if (user.role !== 'student') {
      return res.status(403).json({ message: 'Google sign-in is only allowed for student accounts' });
    }

    const token = jwt.sign(
      { id: user._id, email: user.googleProfile.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '5h' }
    );

    res.json({
      token,
      user: {
        id: user._id,
        role: user.role,
        name: user.profile?.name || user.googleProfile?.name || '',
        studentClass: user.profile?.studentClass || '',
        profile: {
          name: user.profile?.name || '',
          studentClass: user.profile?.studentClass || ''
        },
        googleProfile: {
          name: user.googleProfile.name,
          photoUrl: user.googleProfile.photoUrl,
          email: user.googleProfile.email
        }
      }
    });
  } catch (error) {
    console.error('Google sign-in error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Logout
router.post('/logout', (req, res) => {
  res.json({ message: 'Logout successful' });
});

// Also support GET logout for frontend compatibility
router.get('/logout', (req, res) => {
  res.json({ message: 'Logout successful' });
});

module.exports = router;