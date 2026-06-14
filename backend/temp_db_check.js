require('dotenv').config();
const mysql = require('mysql2/promise');
(async () => {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT, 10) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'seoimpro',
  });
  try {
    const [tables] = await conn.query("SHOW TABLES");
    console.log('tables:', tables.map(r => Object.values(r)[0]));
    const [users] = await conn.query('SELECT COUNT(*) AS count FROM users');
    const [analyses] = await conn.query('SELECT COUNT(*) AS count FROM analyses');
    const [saved] = await conn.query('SELECT COUNT(*) AS count FROM saved_analyses');
    const [groups] = await conn.query('SELECT COUNT(*) AS count FROM competitor_groups');
    console.log('counts:', {
      users: users[0].count,
      analyses: analyses[0].count,
      saved_analyses: saved[0].count,
      competitor_groups: groups[0].count,
    });
    const [recentUsers] = await conn.query('SELECT id, email, name, created_at FROM users ORDER BY id DESC LIMIT 3');
    console.log('recentUsers:', recentUsers);
  } catch (err) {
    console.error('DB query error:', err.message);
  } finally {
    await conn.end();
  }
})();
