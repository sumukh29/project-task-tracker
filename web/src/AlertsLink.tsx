import { useEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router';
import { CHANGED_EVENT } from './api';
import { Icon } from './ui/Icon';
import { useLoad } from './useLoad';

/** The menu link with the number of overdue alerts. Refreshes after any change or page move. */
export function AlertsLink() {
  const { data, reload } = useLoad<{ count: number }>('/alerts/count');
  const { pathname } = useLocation();

  const latestReload = useRef(reload);
  latestReload.current = reload;

  useEffect(() => {
    const refresh = () => void latestReload.current();
    window.addEventListener(CHANGED_EVENT, refresh);
    return () => window.removeEventListener(CHANGED_EVENT, refresh);
  }, []);

  useEffect(() => void latestReload.current(), [pathname]);

  return (
    <NavLink to="/alerts">
      <Icon name="alerts" />Alerts
      {data && data.count > 0 && <span className="badge">{data.count}</span>}
    </NavLink>
  );
}
