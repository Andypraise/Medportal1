import React, { useState } from 'react';
import { Bell, CheckCheck, Sparkles, X } from 'lucide-react';
import { useMedPortal } from '../context/MedPortalContext';
import { NotificationCategory } from '../types/portal';

export const NotificationBellPopover: React.FC = () => {
  const {
    notifications,
    phiMasked,
    markNotificationRead,
    markAllNotificationsRead,
    setActiveSection,
    openTelehealthVisit,
    setSelectedRecordId,
    triggerLiveNotification,
  } = useMedPortal();

  const [isOpen, setIsOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | NotificationCategory>('all');

  const unreadCount = notifications.filter((n) => !n.read).length;
  const visibleNotifications =
    filter === 'all' ? notifications : notifications.filter((n) => n.category === filter);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={isOpen}
        className="relative inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 transition-colors"
      >
        <Bell className="w-4 h-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-teal-700 text-white text-[10px] font-mono tabular-nums font-semibold flex items-center justify-center">
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-30"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute right-0 mt-2 w-[calc(100vw-2rem)] sm:w-96 bg-white border border-slate-200 rounded-xl shadow-lg z-40 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Clinical Alerts</h3>
                <p className="text-[11px] text-slate-500">
                  Real-time hospital & telehealth notifications
                </p>
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
                  >
                    <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Read all</span>
                  </button>
                )}
              </div>
            </div>

            <div className="px-4 py-2 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 overflow-x-auto">
                {(['all', 'telehealth', 'labs', 'appointments'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilter(cat)}
                    className={`px-2 py-1 text-[11px] font-medium rounded-md capitalize whitespace-nowrap ${
                      filter === cat
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => triggerLiveNotification()}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
                title="Trigger a simulated real-time hospital alert"
              >
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                <span>Test Alert</span>
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-slate-200">
              {visibleNotifications.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No notifications in this category.
                </div>
              ) : (
                visibleNotifications.map((notif) => (
                  <div
                    key={notif.id}
                    className={`p-4 flex flex-col gap-1 ${!notif.read ? 'bg-teal-50/40' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">{notif.title}</span>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400 whitespace-nowrap">
                        {notif.timestamp}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {phiMasked
                        ? 'Alert details masked while Privacy Shield is active.'
                        : notif.message}
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      {notif.actionSection ? (
                        <button
                          type="button"
                          onClick={() => {
                            markNotificationRead(notif.id);
                            setIsOpen(false);
                            if (notif.appointmentId) {
                              openTelehealthVisit(notif.appointmentId);
                            } else {
                              if (notif.recordId) setSelectedRecordId(notif.recordId);
                              setActiveSection(notif.actionSection!);
                            }
                          }}
                          className="text-xs font-medium text-teal-700 hover:text-teal-800"
                        >
                          {notif.actionLabel ?? 'View'}
                        </button>
                      ) : (
                        <span />
                      )}
                      {!notif.read && (
                        <button
                          type="button"
                          onClick={() => markNotificationRead(notif.id)}
                          className="text-[11px] text-slate-500 hover:text-slate-700"
                        >
                          Dismiss
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export const LiveNotificationToasts: React.FC = () => {
  const {
    toasts,
    phiMasked,
    dismissToast,
    markNotificationRead,
    openTelehealthVisit,
    setSelectedRecordId,
    setActiveSection,
  } = useMedPortal();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 w-[calc(100vw-2rem)] sm:w-96"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="bg-slate-900 text-white border border-slate-700 rounded-xl p-4 shadow-lg flex items-start justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-teal-300">Live Notification</p>
            <p className="text-sm font-medium text-white mt-0.5">{toast.title}</p>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              {phiMasked ? 'Details protected by Privacy Shield.' : toast.message}
            </p>
            {toast.actionSection && (
              <button
                type="button"
                onClick={() => {
                  markNotificationRead(toast.id);
                  dismissToast(toast.id);
                  if (toast.appointmentId) {
                    openTelehealthVisit(toast.appointmentId);
                  } else {
                    if (toast.recordId) setSelectedRecordId(toast.recordId);
                    setActiveSection(toast.actionSection!);
                  }
                }}
                className="mt-2 text-xs font-semibold text-teal-300 hover:text-teal-200"
              >
                {toast.actionLabel ?? 'Open'}
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="p-1 text-slate-400 hover:text-white rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
};
