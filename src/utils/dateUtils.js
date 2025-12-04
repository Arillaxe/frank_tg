export function formatDateTime(date) {
  const d = new Date(date);
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  return `${day}.${month}.${year} ${hours}:${minutes}`;
}

export function formatDate(date) {
  const d = new Date(date);
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}.${month}.${year}`;
}

export function getDateRangeForTimeFrame(timeFrame) {
  const now = new Date();
  let start, end;

  switch (timeFrame) {
    case "today":
      start = new Date(now);
      start.setUTCHours(0, 0, 0, 0);
      end = new Date(now);
      end.setUTCHours(23, 59, 59, 999);
      break;
    case "yesterday":
      start = new Date(now);
      start.setUTCDate(start.getUTCDate() - 1);
      start.setUTCHours(0, 0, 0, 0);
      end = new Date(start);
      end.setUTCHours(23, 59, 59, 999);
      break;
    case "thisWeek":
      start = new Date(now);
      const dayOfWeek = start.getUTCDay();
      start.setUTCDate(start.getUTCDate() - dayOfWeek);
      start.setUTCHours(0, 0, 0, 0);
      end = new Date(now);
      end.setUTCHours(23, 59, 59, 999);
      break;
    case "thisMonth":
      start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      end = new Date(now);
      end.setUTCHours(23, 59, 59, 999);
      break;
    case "lastMonth":
      start = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)
      );
      end = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0, 23, 59, 59, 999)
      );
      break;
    case "thisYear":
      start = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
      end = new Date(now);
      end.setUTCHours(23, 59, 59, 999);
      break;
    default:
      return null;
  }

  return { start, end };
}

export function parseDateRange(startDate, endDate) {
  if (!startDate || !endDate) return null;
  const start = new Date(startDate);
  start.setUTCHours(0, 0, 0, 0);
  const end = new Date(endDate);
  end.setUTCHours(23, 59, 59, 999);
  return { start, end };
}
