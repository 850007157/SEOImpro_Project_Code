const mysql = require('mysql2/promise');
require('dotenv').config();

const schema = `
CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME || 'seoimpro'}\`;
USE \`${process.env.DB_NAME || 'seoimpro'}\`;

CREATE TABLE IF NOT EXISTS users (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  plan ENUM('free', 'pro', 'enterprise') DEFAULT 'free',
  analyses_today INT DEFAULT 0,
  last_analysis_date DATE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS analyses (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT,
  url VARCHAR(2048) NOT NULL,
  domain VARCHAR(255),
  overall_score INT DEFAULT 0,
  meta_score INT DEFAULT 0,
  content_score INT DEFAULT 0,
  technical_score INT DEFAULT 0,
  social_score INT DEFAULT 0,
  title VARCHAR(512),
  description TEXT,
  word_count INT DEFAULT 0,
  h1_count INT DEFAULT 0,
  images_total INT DEFAULT 0,
  images_no_alt INT DEFAULT 0,
  internal_links INT DEFAULT 0,
  external_links INT DEFAULT 0,
  has_schema BOOLEAN DEFAULT FALSE,
  has_canonical BOOLEAN DEFAULT FALSE,
  has_og_tags BOOLEAN DEFAULT FALSE,
  has_twitter_card BOOLEAN DEFAULT FALSE,
  has_viewport BOOLEAN DEFAULT FALSE,
  has_robots_txt BOOLEAN DEFAULT FALSE,
  has_sitemap BOOLEAN DEFAULT FALSE,
  is_https BOOLEAN DEFAULT FALSE,
  page_size_kb FLOAT DEFAULT 0,
  load_time_ms INT DEFAULT 0,
  issues JSON,
  keywords JSON,
  recommendations JSON,
  backlinks_data JSON,
  ai_summary TEXT,
  raw_data JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_user_id (user_id),
  INDEX idx_domain (domain),
  INDEX idx_created_at (created_at)
);

CREATE TABLE IF NOT EXISTS saved_analyses (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  analysis_id INT NOT NULL,
  label VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (analysis_id) REFERENCES analyses(id) ON DELETE CASCADE,
  UNIQUE KEY unique_save (user_id, analysis_id)
);

CREATE TABLE IF NOT EXISTS competitor_groups (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  urls JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
`;

async function migrate() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'Softinc@123',
    multipleStatements: true,
  });

  try {
    console.log('🔄 Running migrations...');
    await conn.query(schema);
    console.log('✅ Database migrated successfully!');
  } catch (err) {
    console.error('❌ Migration failed:', err.message);
    process.exit(1);
  } finally {
    await conn.end();
  }
}

migrate();
