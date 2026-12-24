import { Navigate } from 'react-router';

import { useResponsive } from '@myfinances/components/hooks/useResponsive';

import { useSidebarMenu } from '#hooks/useSidebarMenu';

export function StartPageRedirect() {
  const { isNarrowWidth } = useResponsive();
  const { startPath } = useSidebarMenu();

  return <Navigate to={isNarrowWidth ? '/home' : startPath} replace />;
}
