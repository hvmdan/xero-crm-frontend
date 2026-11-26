import { lazy, Suspense, type ComponentType } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AppShell } from '@/components/layout/AppShell';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { allNavItems } from '@/config/navigation';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';
import { VerifyEmailPage } from '@/pages/VerifyEmailPage';
import { ComingSoonPage, ForbiddenPage, NotFoundPage } from '@/pages/StatusPages';
import { useTheme } from '@/providers/ThemeProvider';

const page = <T,>(loader: () => Promise<T>, name: keyof T) =>
  lazy(() => loader().then((module) => ({ default: module[name] as ComponentType })));

const DashboardPage = page(() => import('@/pages/DashboardPage'), 'DashboardPage');
const CustomersPage = page(() => import('@/pages/customers/CustomersPage'), 'CustomersPage');
const CustomerDetailsPage = page(() => import('@/pages/customers/CustomerDetailsPage'), 'CustomerDetailsPage');
const ContactsPage = page(() => import('@/pages/contacts/ContactsPage'), 'ContactsPage');
const ContactDetailsPage = page(() => import('@/pages/contacts/ContactDetailsPage'), 'ContactDetailsPage');
const LeadsPage = page(() => import('@/pages/leads/LeadsPage'), 'LeadsPage');
const LeadDetailsPage = page(() => import('@/pages/leads/LeadDetailsPage'), 'LeadDetailsPage');
const PipelinesPage = page(() => import('@/pages/pipelines/PipelinesPage'), 'PipelinesPage');
const PipelineDetailsPage = page(() => import('@/pages/pipelines/PipelineDetailsPage'), 'PipelineDetailsPage');
const DealsPage = page(() => import('@/pages/deals/DealsPage'), 'DealsPage');
const DealDetailsPage = page(() => import('@/pages/deals/DealDetailsPage'), 'DealDetailsPage');
const TasksPage = page(() => import('@/pages/tasks/TasksPage'), 'TasksPage');
const TaskDetailsPage = page(() => import('@/pages/tasks/TaskDetailsPage'), 'TaskDetailsPage');
const ActivitiesPage = page(() => import('@/pages/activities/ActivitiesPage'), 'ActivitiesPage');
const CalendarPage = page(() => import('@/pages/calendar/CalendarPage'), 'CalendarPage');
const EmployeesPage = page(() => import('@/pages/organization/EmployeesPage'), 'EmployeesPage');
const EmployeeDetailsPage = page(() => import('@/pages/organization/EmployeeDetailsPage'), 'EmployeeDetailsPage');
const TeamsPage = page(() => import('@/pages/organization/TeamsPage'), 'TeamsPage');
const TeamDetailsPage = page(() => import('@/pages/organization/TeamDetailsPage'), 'TeamDetailsPage');
const DepartmentsPage = page(() => import('@/pages/organization/DepartmentsPage'), 'DepartmentsPage');
const DepartmentDetailsPage = page(() => import('@/pages/organization/DepartmentDetailsPage'), 'DepartmentDetailsPage');
const RolesPage = page(() => import('@/pages/organization/RolesPage'), 'RolesPage');
const RoleDetailsPage = page(() => import('@/pages/organization/RoleDetailsPage'), 'RoleDetailsPage');
const ProfilePage = page(() => import('@/pages/organization/ProfilePage'), 'ProfilePage');
const SecurityPage = page(() => import('@/pages/organization/SecurityPage'), 'SecurityPage');
const NotificationsPage = page(() => import('@/pages/communications/NotificationsPage'), 'NotificationsPage');
const EmailPage = page(() => import('@/pages/communications/EmailPage'), 'EmailPage');
const WhatsAppPage = page(() => import('@/pages/communications/WhatsAppPage'), 'WhatsAppPage');
const AnalyticsPage = page(() => import('@/pages/reporting/AnalyticsPage'), 'AnalyticsPage');
const ReportsPage = page(() => import('@/pages/reporting/ReportsPage'), 'ReportsPage');
const FilesPage = page(() => import('@/pages/system/FilesPage'), 'FilesPage');
const IntegrationsPage = page(() => import('@/pages/system/IntegrationsPage'), 'IntegrationsPage');
const ApiKeysPage = page(() => import('@/pages/system/ApiKeysPage'), 'ApiKeysPage');
const WebhooksPage = page(() => import('@/pages/system/WebhooksPage'), 'WebhooksPage');
const OrganizationSettingsPage = page(() => import('@/pages/system/OrganizationSettingsPage'), 'OrganizationSettingsPage');
const WorkflowsPage = page(() => import('@/pages/administration/WorkflowsPage'), 'WorkflowsPage');
const AuditLogsPage = page(() => import('@/pages/administration/AuditLogsPage'), 'AuditLogsPage');
const CustomFieldsPage = page(() => import('@/pages/administration/CustomFieldsPage'), 'CustomFieldsPage');
const TagsPage = page(() => import('@/pages/administration/TagsPage'), 'TagsPage');

export default function App() {
  const { theme } = useTheme();

  return (
    <TooltipProvider delayDuration={300}>
      <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Loading module…</div>}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/forbidden" element={<ForbiddenPage />} />

        <Route
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          {allNavItems.map((item) => (
            <Route
              key={item.path}
              path={item.path}
              element={
                <ProtectedRoute permission={item.permission}>
                  {item.path === '/dashboard' ? (
                    <DashboardPage />
                  ) : item.path === '/customers' ? (
                    <CustomersPage />
                  ) : item.path === '/contacts' ? (
                    <ContactsPage />
                  ) : item.path === '/leads' ? (
                    <LeadsPage />
                  ) : item.path === '/pipelines' ? (
                    <PipelinesPage />
                  ) : item.path === '/deals' ? (
                    <DealsPage />
                  ) : item.path === '/tasks' ? (
                    <TasksPage />
                  ) : item.path === '/activities' ? (
                    <ActivitiesPage />
                  ) : item.path === '/calendar' ? (
                    <CalendarPage />
                  ) : item.path === '/employees' ? (
                    <EmployeesPage />
                  ) : item.path === '/teams' ? (
                    <TeamsPage />
                  ) : item.path === '/departments' ? (
                    <DepartmentsPage />
                  ) : item.path === '/roles' ? (
                    <RolesPage />
                  ) : item.path === '/profile' ? (
                    <ProfilePage />
                  ) : item.path === '/security' ? (
                    <SecurityPage />
                  ) : item.path === '/notifications' ? (
                    <NotificationsPage />
                  ) : item.path === '/email' ? (
                    <EmailPage />
                  ) : item.path === '/whatsapp' ? (
                    <WhatsAppPage />
                  ) : item.path === '/analytics' ? (
                    <AnalyticsPage />
                  ) : item.path === '/reports' ? (
                    <ReportsPage />
                  ) : item.path === '/files' ? (
                    <FilesPage />
                  ) : item.path === '/integrations' ? (
                    <IntegrationsPage />
                  ) : item.path === '/api-keys' ? (
                    <ApiKeysPage />
                  ) : item.path === '/webhooks' ? (
                    <WebhooksPage />
                  ) : item.path === '/settings' ? (
                    <OrganizationSettingsPage />
                  ) : item.path === '/workflows' ? (
                    <WorkflowsPage />
                  ) : item.path === '/audit-logs' ? (
                    <AuditLogsPage />
                  ) : item.path === '/custom-fields' ? (
                    <CustomFieldsPage />
                  ) : item.path === '/tags' ? (
                    <TagsPage />
                  ) : (
                    <ComingSoonPage
                      title={item.label}
                      description={`${item.label} will use live data from the NestJS API.`}
                    />
                  )}
                </ProtectedRoute>
              }
            />
          ))}
          <Route
            path="customers/:id"
            element={
              <ProtectedRoute permission="customers:read">
                <CustomerDetailsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="contacts/:id"
            element={
              <ProtectedRoute permission="contacts:read">
                <ContactDetailsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="leads/:id"
            element={
              <ProtectedRoute permission="leads:read">
                <LeadDetailsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="pipelines/:id"
            element={
              <ProtectedRoute permission="pipelines:read">
                <PipelineDetailsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="deals/:id"
            element={
              <ProtectedRoute permission="deals:read">
                <DealDetailsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="tasks/:id"
            element={
              <ProtectedRoute permission="tasks:read">
                <TaskDetailsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="employees/:id"
            element={
              <ProtectedRoute permission="users:read">
                <EmployeeDetailsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="teams/:id"
            element={
              <ProtectedRoute permission="teams:read">
                <TeamDetailsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="departments/:id"
            element={
              <ProtectedRoute permission="departments:read">
                <DepartmentDetailsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="roles/:id"
            element={
              <ProtectedRoute permission="roles:read">
                <RoleDetailsPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
      </Suspense>
      <Toaster position="top-right" theme={theme} richColors closeButton />
    </TooltipProvider>
  );
}
