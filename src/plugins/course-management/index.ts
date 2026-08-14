import { Router } from 'express';
import { PluginDefinition } from '../../core/pluginManager';
import { authenticate, hasPermission } from '../../core/auth';

const courseManagementPlugin: PluginDefinition = {
  id: 'course-management',
  name: 'Course Management Extension',
  version: '1.0.0',
  description: 'Extended course management tools, overriding/adding to lms-core',
  roles: [
    { name: 'ContentCreator', description: 'Can create and edit all course content across the platform', permissions: ['course.create', 'course.edit', 'course.delete', 'lesson.manage'] }
  ],
  permissions: [
    { name: 'course.create', description: 'Create a new course' },
    { name: 'course.edit', description: 'Edit an existing course' },
    { name: 'course.delete', description: 'Delete a course' },
    { name: 'lesson.manage', description: 'Manage lessons within a course' }
  ],
  setupRoutes: (router: Router) => {
    // Requires course.create permission
    router.post('/courses', authenticate, hasPermission('course.create'), (req, res) => {
      res.json({ message: 'Course created successfully via Course Management Plugin' });
    });

    // Requires course.delete permission
    router.delete('/courses/:id', authenticate, hasPermission('course.delete'), (req, res) => {
      res.json({ message: `Course ${req.params.id} deleted successfully` });
    });

    // Requires lesson.manage permission
    router.post('/courses/:id/lessons', authenticate, hasPermission('lesson.manage'), (req, res) => {
      res.json({ message: `Lesson added to course ${req.params.id}` });
    });
  }
};

export default courseManagementPlugin;
