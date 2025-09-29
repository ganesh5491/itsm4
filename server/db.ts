import dotenv from 'dotenv';
dotenv.config();
import mysql from 'mysql2/promise';
import { drizzle } from 'drizzle-orm/mysql2';
import * as schema from "@shared/schema";

// MySQL cPanel database configuration
const mysqlConfig = {
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  charset: 'utf8mb4',
  connectionLimit: 10,
};

// Validate required environment variables
if (!mysqlConfig.host || !mysqlConfig.database || !mysqlConfig.user || !mysqlConfig.password) {
  throw new Error('Missing required database environment variables: DB_HOST, DB_NAME, DB_USER, DB_PASS');
}

console.log('🔗 Connecting to MySQL cPanel database...');
export const connection = mysql.createPool(mysqlConfig);
export const db = drizzle(connection, { schema, mode: 'default' });