const jwt = require('jsonwebtoken');

function makeToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username, name: user.name, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '8h' }
  );
}

module.exports = { makeToken };