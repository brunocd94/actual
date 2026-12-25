import { Route, Routes } from 'react-router';

import { ReportsDashboardRouter } from './ReportsDashboardRouter';

// The home screen is the only report left.
export function ReportRouter() {
  return (
    <Routes>
      <Route path="/" element={<ReportsDashboardRouter />} />
      <Route path="/:dashboardId" element={<ReportsDashboardRouter />} />
    </Routes>
  );
}
