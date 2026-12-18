import * as dotenv from 'dotenv';
import * as path from 'path';

// Select environment
const env = process.env.TEST_ENV || 'qa';

// Load environment variables
dotenv.config({
  path: path.resolve(__dirname, `.env.${env}`),
});

// Export application configuration
export const config = {
  environment: env,

  // Moodle URLs
  baseUrl: process.env.BASE_URL!,
  apiUrl: process.env.API_URL!,
  tokenUrl: process.env.TOKEN_URL!,
  adminToken: process.env.ADMIN_TOKEN!,

  // Moodle test users
  users: {
    admin: process.env.ADMIN_USERNAME!,
    manager: process.env.MANAGER_USERNAME!,
    teacher: process.env.TEACHER_USERNAME!,
    student: process.env.STUDENT_USERNAME!,
  },

  // Common password
  password: process.env.MOODLE_PASSWORD!,

  
};