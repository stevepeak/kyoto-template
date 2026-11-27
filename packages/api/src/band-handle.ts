import { z } from 'zod'

/**
 * Subdomains a band can't take — ours, or ones people would mistake for ours.
 * TODO: add any product subdomains you plan to use.
 */
export const RESERVED_HANDLES: ReadonlySet<string> = new Set([
  'about',
  'account',
  'admin',
  'api',
  'app',
  'assets',
  'auth',
  'billing',
  'blog',
  'cdn',
  'dashboard',
  'dev',
  'docs',
  'email',
  'help',
  'login',
  'mail',
  'mcp',
  'preview',
  'root',
  'settings',
  'signup',
  'staging',
  'static',
  'status',
  'support',
  'www',
])

/**
 * A band's handle — also its subdomain (`<handle>.<ROOT_DOMAIN>`). One DNS
 * label: lowercase letters, digits and single hyphens, 3–30 characters, no
 * leading or trailing hyphen. No dots, so the `*.<ROOT_DOMAIN>` certificate
 * covers every band.
 */
export const bandHandleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'At least 3 characters')
  .max(30, 'At most 30 characters')
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'Letters, numbers and single hyphens; no hyphen at the start or end',
  )
  .refine((handle) => !RESERVED_HANDLES.has(handle), 'That handle is reserved')
