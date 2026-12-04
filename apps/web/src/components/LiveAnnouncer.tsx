interface LiveAnnouncerProps {
  politeMessage: string;
  alertMessage: string;
}

export function LiveAnnouncer({ politeMessage, alertMessage }: LiveAnnouncerProps) {
  return (
    <div className="visually-hidden">
      <p role="status" aria-live="polite" aria-atomic="true">
        {politeMessage}
      </p>
      <p role="alert" aria-live="assertive" aria-atomic="true">
        {alertMessage}
      </p>
    </div>
  );
}
