import {
  Activity,
  AlertTriangle,
  BarChart3,
  BookOpen,
  Briefcase,
  CheckSquare,
  Clock,
  CreditCard,
  Database,
  FileSearch,
  FileText,
  FlaskConical,
  GitBranch,
  Globe,
  KeyRound,
  LayoutDashboard,
  Layers,
  Lock,
  Network,
  Plug,
  Radio,
  Radar,
  ScrollText,
  Search,
  Server,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Target,
  Users,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import { PERMISSIONS, type Permission } from '@cybershield/permissions';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  permission?: Permission;
}

export interface NavSection {
  id: string;
  label: string;
  items: readonly NavItem[];
}

/**
 * Exact 7 sections & 42 navigation items extracted from Figma Sidebar (node 2:3596).
 * Frontend permission checks are usability-only; backend independently enforces RBAC.
 */
export const NAV_SECTIONS: readonly NavSection[] = [
  {
    id: 'workspace',
    label: 'WORKSPACE',
    items: [
      { label: 'Overview', href: '/overview', icon: LayoutDashboard },
      {
        label: 'Executive Dashboard',
        href: '/executive',
        icon: BarChart3,
        permission: PERMISSIONS.REPORTS_GENERATE,
      },
      { label: 'SOC Workspace', href: '/workspace', icon: Activity },
      { label: 'My Tasks', href: '/tasks', icon: CheckSquare },
    ],
  },
  {
    id: 'monitor',
    label: 'MONITOR',
    items: [
      {
        label: 'Log Explorer',
        href: '/monitor/events',
        icon: ScrollText,
        permission: PERMISSIONS.LOGS_READ,
      },
      {
        label: 'Live Events',
        href: '/monitor/live',
        icon: Radio,
        permission: PERMISSIONS.LOGS_READ,
      },
      {
        label: 'Data Sources',
        href: '/monitor/sources',
        icon: Server,
        permission: PERMISSIONS.SOURCES_CREATE,
      },
      { label: 'Assets', href: '/monitor/assets', icon: Layers },
      { label: 'Identities', href: '/monitor/identities', icon: Users },
      {
        label: 'Network Activity',
        href: '/monitor/network',
        icon: Network,
        permission: PERMISSIONS.LOGS_READ,
      },
      { label: 'System Health', href: '/monitor/health', icon: Activity },
    ],
  },
  {
    id: 'detect',
    label: 'DETECT',
    items: [
      {
        label: 'Security Alerts',
        href: '/detect/alerts',
        icon: AlertTriangle,
        permission: PERMISSIONS.ALERTS_READ,
      },
      {
        label: 'Detection Rules',
        href: '/detect/rules',
        icon: Target,
        permission: PERMISSIONS.RULES_CREATE,
      },
      {
        label: 'Correlation Engine',
        href: '/detect/correlation',
        icon: GitBranch,
        permission: PERMISSIONS.RULES_CREATE,
      },
      {
        label: 'Anomaly Detection',
        href: '/detect/anomalies',
        icon: Activity,
        permission: PERMISSIONS.ALERTS_READ,
      },
      {
        label: 'Detection Replay Lab',
        href: '/detect/replay-lab',
        icon: FlaskConical,
        permission: PERMISSIONS.RULES_CREATE,
      },
      { label: 'Security Coverage', href: '/detect/coverage', icon: Shield },
      {
        label: 'Detection Debt Radar',
        href: '/detect/debt-radar',
        icon: Radar,
        permission: PERMISSIONS.RULES_CREATE,
      },
    ],
  },
  {
    id: 'respond',
    label: 'RESPOND',
    items: [
      {
        label: 'Incidents',
        href: '/respond/incidents',
        icon: Briefcase,
        permission: PERMISSIONS.ALERTS_READ,
      },
      {
        label: 'Investigation Workspace',
        href: '/respond/investigations',
        icon: FileSearch,
        permission: PERMISSIONS.INCIDENTS_MANAGE,
      },
      {
        label: 'Evidence Vault',
        href: '/respond/evidence',
        icon: Lock,
        permission: PERMISSIONS.EVIDENCE_READ,
      },
      {
        label: 'Playbooks',
        href: '/respond/playbooks',
        icon: Workflow,
        permission: PERMISSIONS.AUTOMATION_EXECUTE,
      },
      {
        label: 'Automation Runs',
        href: '/respond/runs',
        icon: Activity,
        permission: PERMISSIONS.AUTOMATION_EXECUTE,
      },
      {
        label: 'Approval Center',
        href: '/respond/approvals',
        icon: ShieldCheck,
        permission: PERMISSIONS.AUTOMATION_APPROVE,
      },
      {
        label: 'Incident Time Machine',
        href: '/respond/time-machine',
        icon: Clock,
        permission: PERMISSIONS.EVIDENCE_READ,
      },
    ],
  },
  {
    id: 'intelligence',
    label: 'INTELLIGENCE',
    items: [
      {
        label: 'Threat Intelligence',
        href: '/intelligence',
        icon: Target,
        permission: PERMISSIONS.ALERTS_READ,
      },
      {
        label: 'IOC Management',
        href: '/intelligence/iocs',
        icon: Search,
        permission: PERMISSIONS.ALERTS_READ,
      },
      {
        label: 'IP Intelligence',
        href: '/intelligence/ip',
        icon: Globe,
        permission: PERMISSIONS.ALERTS_READ,
      },
      { label: 'Vulnerabilities', href: '/intelligence/vulnerabilities', icon: ShieldAlert },
      { label: 'Exposure Management', href: '/intelligence/exposure', icon: Shield },
      {
        label: 'Entity Relationship Graph',
        href: '/intelligence/graph',
        icon: GitBranch,
        permission: PERMISSIONS.ALERTS_READ,
      },
    ],
  },
  {
    id: 'governance',
    label: 'GOVERNANCE',
    items: [
      {
        label: 'Compliance',
        href: '/governance/compliance',
        icon: ShieldCheck,
        permission: PERMISSIONS.AUDIT_READ,
      },
      {
        label: 'Security Controls',
        href: '/governance/controls',
        icon: BookOpen,
        permission: PERMISSIONS.AUDIT_READ,
      },
      {
        label: 'Reports',
        href: '/governance/reports',
        icon: FileText,
        permission: PERMISSIONS.REPORTS_GENERATE,
      },
      {
        label: 'Audit Logs',
        href: '/governance/audit',
        icon: ScrollText,
        permission: PERMISSIONS.AUDIT_READ,
      },
      {
        label: 'Data Governance',
        href: '/governance/data',
        icon: Database,
        permission: PERMISSIONS.ORGANIZATION_UPDATE,
      },
    ],
  },
  {
    id: 'administration',
    label: 'ADMINISTRATION',
    items: [
      {
        label: 'Team Management',
        href: '/admin/team',
        icon: Users,
        permission: PERMISSIONS.MEMBERS_MANAGE,
      },
      {
        label: 'Roles and Permissions',
        href: '/admin/roles',
        icon: Shield,
        permission: PERMISSIONS.MEMBERS_MANAGE,
      },
      {
        label: 'Integrations',
        href: '/admin/integrations',
        icon: Plug,
        permission: PERMISSIONS.ORGANIZATION_UPDATE,
      },
      {
        label: 'API Keys',
        href: '/admin/api-keys',
        icon: KeyRound,
        permission: PERMISSIONS.API_KEYS_MANAGE,
      },
      {
        label: 'Billing and Usage',
        href: '/admin/billing',
        icon: CreditCard,
        permission: PERMISSIONS.BILLING_MANAGE,
      },
      {
        label: 'Organization Settings',
        href: '/admin/settings',
        icon: Settings,
        permission: PERMISSIONS.ORGANIZATION_UPDATE,
      },
    ],
  },
];

export function findNavItemByPath(pathname: string): { section: NavSection; item: NavItem } | null {
  for (const section of NAV_SECTIONS) {
    for (const item of section.items) {
      if (pathname === item.href || pathname.startsWith(`${item.href}/`)) {
        return { section, item };
      }
    }
  }
  return null;
}
