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
import { DashboardPage } from '@/pages/DashboardPage';
import { CustomersPage } from '@/pages/customers/CustomersPage';
import { CustomerDetailsPage } from '@/pages/customers/CustomerDetailsPage';
import { ContactsPage } from '@/pages/contacts/ContactsPage';
import { ContactDetailsPage } from '@/pages/contacts/ContactDetailsPage';
import { LeadsPage } from '@/pages/leads/LeadsPage';
import { LeadDetailsPage } from '@/pages/leads/LeadDetailsPage';
import { PipelinesPage } from '@/pages/pipelines/PipelinesPage';
import { PipelineDetailsPage } from '@/pages/pipelines/PipelineDetailsPage';
import { DealsPage } from '@/pages/deals/DealsPage';
import { DealDetailsPage } from '@/pages/deals/DealDetailsPage';
import { TasksPage } from '@/pages/tasks/TasksPage';
import { TaskDetailsPage } from '@/pages/tasks/TaskDetailsPage';
import { ActivitiesPage } from '@/pages/activities/ActivitiesPage';
import { CalendarPage } from '@/pages/calendar/CalendarPage';
import { EmployeesPage } from '@/pages/organization/EmployeesPage';
import { EmployeeDetailsPage } from '@/pages/organization/EmployeeDetailsPage';
import { TeamsPage } from '@/pages/organization/TeamsPage';
import { TeamDetailsPage } from '@/pages/organization/TeamDetailsPage';
import { DepartmentsPage } from '@/pages/organization/DepartmentsPage';
import { DepartmentDetailsPage } from '@/pages/organization/DepartmentDetailsPage';
import { RolesPage } from '@/pages/organization/RolesPage';
import { RoleDetailsPage } from '@/pages/organization/RoleDetailsPage';
import { ProfilePage } from '@/pages/organization/ProfilePage';
import { SecurityPage } from '@/pages/organization/SecurityPage';
import { NotificationsPage } from '@/pages/communications/NotificationsPage';
import { EmailPage } from '@/pages/communications/EmailPage';
import { WhatsAppPage } from '@/pages/communications/WhatsAppPage';
import { AnalyticsPage } from '@/pages/reporting/AnalyticsPage';
import { ReportsPage } from '@/pages/reporting/ReportsPage';
import { FilesPage } from '@/pages/system/FilesPage';
import { IntegrationsPage } from '@/pages/system/IntegrationsPage';
import { ApiKeysPage } from '@/pages/system/ApiKeysPage';
import { WebhooksPage } from '@/pages/system/WebhooksPage';
import { OrganizationSettingsPage } from '@/pages/system/OrganizationSettingsPage';
import { WorkflowsPage } from '@/pages/administration/WorkflowsPage';
import { AuditLogsPage } from '@/pages/administration/AuditLogsPage';
import { CustomFieldsPage } from '@/pages/administration/CustomFieldsPage';
import { TagsPage } from '@/pages/administration/TagsPage';
import { useTheme } from '@/providers/ThemeProvider';

export default function App() {
  const { theme } = useTheme();

  return (
    <TooltipProvider delayDuration={300}>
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
      <Toaster position="top-right" theme={theme} richColors closeButton />
    </TooltipProvider>
  );
}
