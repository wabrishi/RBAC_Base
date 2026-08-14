# Plugin Development Guide

Welcome to the Plugin Development Guide for our extensible Role-Based Access Control (RBAC) architecture. This document will show you how to structure, create, and register a new plugin.

## Table of Contents
1. [Core Architecture](#core-architecture)
2. [Anatomy of a Plugin](#anatomy-of-a-plugin)
3. [Step-by-Step Guide](#step-by-step-guide)
4. [Using Auth & Permissions](#using-auth--permissions)
5. [Enabling & Registering Plugins](#enabling--registering-plugins)

---

## 1. Core Architecture

The host application owns the **Core RBAC System**:
- `Users`
- `Roles`
- `Permissions`
- Authentication & Authorization

Plugins do **not** own authentication. Instead, a plugin **declares** what roles and permissions it introduces, and the host application registers them into the core database. The core application handles verifying whether a user has the appropriate combined permissions for a specific action.

## 2. Anatomy of a Plugin

Plugins are located under the `src/plugins/` directory. Each plugin must be enclosed in its own directory and expose an `index.ts` file with a default export implementing the `PluginDefinition` interface:

```typescript
export interface PluginDefinition {
  id: string;                 // A unique identifier (e.g., 'course-management')
  name: string;               // Display name
  version: string;            // Plugin version
  description?: string;       // Short description
  roles?: { name: string; description?: string }[];
  permissions?: { name: string; description?: string }[];
  setupRoutes?: (router: Router) => void;
}
```

## 3. Step-by-Step Guide

Let's build a sample plugin named **"Messaging"** which allows users to send messages to each other.

### Step 3.1: Create Plugin Directory

Create a folder in `src/plugins/` called `messaging`:
```bash
mkdir -p src/plugins/messaging
```

### Step 3.2: Create `index.ts`

Create the plugin definition file:
```bash
touch src/plugins/messaging/index.ts
```

### Step 3.3: Implement the Plugin Definition

Open the `index.ts` file and set up your roles, permissions, and routes.

```typescript
import { Router } from 'express';
import { PluginDefinition } from '../../core/pluginManager';
import { authenticate, hasPermission } from '../../core/auth';

const messagingPlugin: PluginDefinition = {
  id: 'messaging',
  name: 'Messaging Module',
  version: '1.0.0',
  description: 'Adds direct messaging between users.',

  // 1. Declare Roles (Optional)
  roles: [
    { name: 'Moderator', description: 'Can read all messages and delete them.' }
  ],

  // 2. Declare Permissions
  permissions: [
    { name: 'message.send', description: 'Can send a message.' },
    { name: 'message.read', description: 'Can read their own messages.' },
    { name: 'message.delete.any', description: 'Can delete any message.' }
  ],

  // 3. Set up API Routes
  setupRoutes: (router: Router) => {
    // A regular user needs 'message.send' to send a message.
    router.post('/send', authenticate, hasPermission('message.send'), (req, res) => {
      // Logic for sending a message
      res.json({ success: true, message: 'Message sent!' });
    });

    // A moderator requires 'message.delete.any'.
    router.delete('/:id', authenticate, hasPermission('message.delete.any'), (req, res) => {
      // Logic for deleting a message
      res.json({ success: true, message: `Message ${req.params.id} deleted.` });
    });
  }
};

export default messagingPlugin;
```

## 4. Using Auth & Permissions

When you attach routes inside `setupRoutes`, you should import the core middlewares:
- `authenticate`: Checks the Authorization header (JWT) and attaches `req.user`.
- `hasPermission('permission.name')`: Checks if the authenticated user has the necessary permission assigned via their roles (or if they are a `SuperAdmin`).

Do **not** perform checks based on role names (e.g., `if (user.role === 'Moderator')`). Always check for specific permissions.

## 5. Enabling & Registering Plugins

The `PluginManager` dynamically reads the `src/plugins/` directory on application startup.

When the application boots:
1. It reads your `index.ts`.
2. It registers any new `Roles` and `Permissions` into the Core Database and tags them with your `pluginId`.
3. The plugin remains **Disabled** by default.

To enable the plugin and mount its routes:
- A `SuperAdmin` (or system script) must flip the `enabled` boolean in the `Plugin` database table to `true`.
- Routes are mounted at `/api/plugins/{plugin.id}/`.
- For our messaging plugin, the "send message" endpoint will be available at:
  `POST /api/plugins/messaging/send`
