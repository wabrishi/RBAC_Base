import { Application, Router } from 'express';
import { prisma } from '../db';
import * as fs from 'fs';
import * as path from 'path';

export interface PluginDefinition {
  id: string;
  name: string;
  version: string;
  description?: string;
  roles?: { name: string; description?: string, permissions?: string[] }[];
  permissions?: { name: string; description?: string }[];
  setupRoutes?: (router: Router) => void;
}

export class PluginManager {
  private app: Application;
  private pluginsPath: string;
  private loadedPlugins: Map<string, PluginDefinition> = new Map();

  constructor(app: Application) {
    this.app = app;
    this.pluginsPath = path.join(__dirname, '../plugins');
  }

  async initialize() {
    // Sync core roles first just in case
    await this.ensureCoreSuperAdmin();

    // Load available plugins from filesystem
    const pluginFolders = fs.readdirSync(this.pluginsPath);
    for (const folder of pluginFolders) {
      const pluginDir = path.join(this.pluginsPath, folder);
      if (fs.statSync(pluginDir).isDirectory()) {
        try {
          const pluginModule = require(pluginDir);
          const pluginDef: PluginDefinition = pluginModule.default;
          if (pluginDef && pluginDef.id) {
            this.loadedPlugins.set(pluginDef.id, pluginDef);
            await this.syncPluginMetadata(pluginDef);
          }
        } catch (error) {
          console.error(`Failed to load plugin from ${folder}:`, error);
        }
      }
    }

    // Now, configure routes for enabled plugins
    const enabledPlugins = await prisma.plugin.findMany({ where: { enabled: true } });
    for (const dbPlugin of enabledPlugins) {
      const pluginDef = this.loadedPlugins.get(dbPlugin.id);
      if (pluginDef && pluginDef.setupRoutes) {
        const pluginRouter = Router();
        pluginDef.setupRoutes(pluginRouter);
        this.app.use(`/api/plugins/${pluginDef.id}`, pluginRouter);
        console.log(`Mounted routes for plugin: ${pluginDef.name}`);
      }
    }
  }

  private async ensureCoreSuperAdmin() {
    const role = await prisma.role.findUnique({ where: { name: 'SuperAdmin' } });
    if (!role) {
      await prisma.role.create({
        data: {
          name: 'SuperAdmin',
          description: 'Global Administrator with all access',
          pluginId: null
        }
      });
    }
  }

  private async syncPluginMetadata(pluginDef: PluginDefinition) {
    // Ensure plugin exists in DB
    let dbPlugin = await prisma.plugin.findUnique({ where: { id: pluginDef.id } });
    if (!dbPlugin) {
      dbPlugin = await prisma.plugin.create({
        data: {
          id: pluginDef.id,
          name: pluginDef.name,
          version: pluginDef.version,
          description: pluginDef.description,
          enabled: false // disabled by default
        }
      });
    } else {
      await prisma.plugin.update({
        where: { id: pluginDef.id },
        data: { version: pluginDef.version, name: pluginDef.name }
      });
    }

    // Sync Permissions
    if (pluginDef.permissions) {
      for (const p of pluginDef.permissions) {
        const existing = await prisma.permission.findUnique({ where: { name: p.name } });
        if (!existing) {
          await prisma.permission.create({
            data: {
              name: p.name,
              description: p.description,
              pluginId: pluginDef.id
            }
          });
        }
      }
    }

    // Sync Roles
    if (pluginDef.roles) {
      for (const r of pluginDef.roles) {
        let role = await prisma.role.findUnique({ where: { name: r.name } });
        if (!role) {
          role = await prisma.role.create({
            data: {
              name: r.name,
              description: r.description,
              pluginId: pluginDef.id
            }
          });
        }

        // Link permissions to the role if specified
        if (r.permissions) {
          for (const permName of r.permissions) {
            const permission = await prisma.permission.findUnique({ where: { name: permName } });
            if (permission) {
              const linkExists = await prisma.rolePermission.findUnique({
                where: {
                  roleId_permissionId: {
                    roleId: role.id,
                    permissionId: permission.id
                  }
                }
              });
              if (!linkExists) {
                await prisma.rolePermission.create({
                  data: {
                    roleId: role.id,
                    permissionId: permission.id
                  }
                });
              }
            }
          }
        }
      }
    }
  }

  async enablePlugin(id: string) {
    await prisma.plugin.update({ where: { id }, data: { enabled: true } });
    console.log(`Plugin ${id} enabled. A restart might be required to mount routes if loaded dynamically.`);
    // In a real app, you might dynamically mount here, but middleware restart is safer.
  }

  async disablePlugin(id: string) {
    await prisma.plugin.update({ where: { id }, data: { enabled: false } });
    console.log(`Plugin ${id} disabled.`);
  }
}
