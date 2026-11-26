import {
  Activity,
  BarChart3,
  Bell,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Contact,
  FileBarChart,
  FolderOpen,
  KeyRound,
  LayoutDashboard,
  ListTodo,
  LockKeyhole,
  Mail,
  MessageCircle,
  Network,
  Plug,
  ScrollText,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Tags,
  Target,
  User,
  UserCog,
  Users,
  Webhook,
  Zap,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  permission?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const navigation: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, permission: 'analytics:read' }],
  },
  {
    label: 'Sales',
    items: [
      { label: 'Leads', path: '/leads', icon: Target, permission: 'leads:read' },
      { label: 'Customers', path: '/customers', icon: Building2, permission: 'customers:read' },
      { label: 'Contacts', path: '/contacts', icon: Contact, permission: 'contacts:read' },
      { label: 'Sales Pipelines', path: '/pipelines', icon: Network, permission: 'pipelines:read' },
      { label: 'Deals', path: '/deals', icon: BriefcaseBusiness, permission: 'deals:read' },
    ],
  },
  {
    label: 'Productivity',
    items: [
      { label: 'Tasks', path: '/tasks', icon: ListTodo, permission: 'tasks:read' },
      { label: 'Calendar', path: '/calendar', icon: CalendarDays, permission: 'tasks:read' },
      { label: 'Activities', path: '/activities', icon: Activity, permission: 'activities:read' },
    ],
  },
  {
    label: 'Organization',
    items: [
      { label: 'Teams', path: '/teams', icon: Users, permission: 'teams:read' },
      { label: 'Departments', path: '/departments', icon: Network, permission: 'departments:read' },
      { label: 'Employees', path: '/employees', icon: UserCog, permission: 'users:read' },
      { label: 'Roles & Permissions', path: '/roles', icon: ShieldCheck, permission: 'roles:read' },
    ],
  },
  {
    label: 'Automation',
    items: [
      { label: 'Workflows', path: '/workflows', icon: Zap, permission: 'workflows:read' },
      { label: 'Notifications', path: '/notifications', icon: Bell },
      { label: 'Email', path: '/email', icon: Mail, permission: 'email:read' },
      { label: 'WhatsApp', path: '/whatsapp', icon: MessageCircle, permission: 'whatsapp:read' },
    ],
  },
  {
    label: 'Insights',
    items: [
      { label: 'Reports', path: '/reports', icon: FileBarChart, permission: 'reports:read' },
      { label: 'Analytics', path: '/analytics', icon: BarChart3, permission: 'analytics:read' },
    ],
  },
  {
    label: 'Workspace',
    items: [{ label: 'Files', path: '/files', icon: FolderOpen, permission: 'files:read' }],
  },
  {
    label: 'Administration',
    items: [
      { label: 'Integrations', path: '/integrations', icon: Plug, permission: 'integrations:read' },
      { label: 'API Keys', path: '/api-keys', icon: KeyRound, permission: 'api-keys:read' },
      { label: 'Webhooks', path: '/webhooks', icon: Webhook, permission: 'webhooks:read' },
      { label: 'Audit Logs', path: '/audit-logs', icon: ScrollText, permission: 'audit:read' },
      { label: 'Custom Fields', path: '/custom-fields', icon: SlidersHorizontal, permission: 'settings:read' },
      { label: 'Tags', path: '/tags', icon: Tags, permission: 'settings:read' },
      { label: 'Organization Settings', path: '/settings', icon: Settings, permission: 'settings:read' },
    ],
  },
  {
    label: 'Account',
    items: [
      { label: 'User Profile', path: '/profile', icon: User },
      { label: 'Security Settings', path: '/security', icon: LockKeyhole },
    ],
  },
];

export const allNavItems: NavItem[] = navigation.flatMap((group) => group.items);
