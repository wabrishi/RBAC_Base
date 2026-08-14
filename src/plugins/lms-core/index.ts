import { Router } from 'express';
import { PluginDefinition } from '../../core/pluginManager';
import { authenticate, hasPermission } from '../../core/auth';

const lmsCorePlugin: PluginDefinition = {
  id: 'lms-core',
  name: 'LMS Core Plugin',
  version: '1.0.0',
  description: 'Core functionality for the Learning Management System',
  roles: [
    { name: 'Instructor', description: 'Can create and manage their own courses', permissions: ['course.view'] },
    { name: 'Student', description: 'Can enroll and view courses', permissions: ['course.view', 'course.enroll'] }
  ],
  permissions: [
    { name: 'course.view', description: 'View course contents' },
    { name: 'course.enroll', description: 'Enroll in a course' }
  ],
  setupRoutes: (router: Router) => {
    // Both Instructor and Student can view courses, requires course.view
    router.get('/courses', authenticate, hasPermission('course.view'), (req, res) => {
      res.json({ message: 'List of courses in LMS Core', user: req.user?.email });
    });

    // Only those with course.enroll can enroll (Student)
    router.post('/courses/:id/enroll', authenticate, hasPermission('course.enroll'), (req, res) => {
      res.json({ message: `Successfully enrolled in course ${req.params.id}` });
    });
  }
};

export default lmsCorePlugin;
