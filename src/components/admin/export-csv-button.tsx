type ExportCsvButtonProps = {
  businessId: string;
  className?: string;
  children?: React.ReactNode;
};

/** Same-origin POST form — avoids CSRF-exfiltrable GET downloads (ACT-01). */
export function ExportCsvButton({
  businessId,
  className,
  children = "Export CSV",
}: ExportCsvButtonProps) {
  return (
    <form method="post" action="/admin/bookings/export">
      <input type="hidden" name="businessId" value={businessId} />
      <button type="submit" className={className}>
        {children}
      </button>
    </form>
  );
}
